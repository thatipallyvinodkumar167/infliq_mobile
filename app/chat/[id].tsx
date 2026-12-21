import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  Pressable,
  SafeAreaView,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  Alert,
  DeviceEventEmitter,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  ChevronLeft,
  Send,
  Phone,
  Video,
  MoreVertical,
  Check,
  CheckCheck,
  Clock,
  Camera,
  Mic,
  Plus,
  Settings,
  Shield,
  Trash2,
  User,
  Play,
  Pause,
  PhoneMissed,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../../hooks/useAuth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Animated, { FadeIn, SlideInRight } from 'react-native-reanimated';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import ChatSettingsModal, { ChatSettingsModalRef } from '../../components/ChatSettingsModal';
import { ChatSecurityService, MessageWithDeletion, ChatSettings } from '../../services/chatSecurity';
import { chatAPI, toChatMessage } from '../../services/api';
import { messagingAPI, newClientMessageId, realtime, type RealtimeMessage, type ReportReason } from '../../services/realtimeClient';
import CallService from '../../services/callService';
import { Video as ChatVideo } from '../../components/media/ExpoVideo';
import * as ImagePicker from 'expo-image-picker';
import {
  createAudioPlayer,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  type AudioPlayer,
  type AudioStatus,
} from 'expo-audio';

// Interfaces
interface Message extends MessageWithDeletion {
  mediaUrl?: string | null;
  seq?: number;
  clientMessageId?: string;
  durationMs?: number;
  call?: RealtimeMessage['call'];
}

const REPORT_REASONS: Array<{ label: string; value: ReportReason }> = [
  { label: 'Spam', value: 'spam' },
  { label: 'Harassment', value: 'harassment' },
  { label: 'Scam or fraud', value: 'scam' },
  { label: 'Nudity', value: 'nudity' },
  { label: 'Something else', value: 'other' },
];

function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function callLabel(call: Message['call'], fromMe: boolean): { text: string; missed: boolean } {
  const kind = call?.media === 'video' ? 'Video call' : 'Voice call';
  switch (call?.endReason) {
    case 'completed':
    case 'timeout':
      return { text: call.durationS ? `${kind} · ${formatDuration(call.durationS)}` : kind, missed: false };
    case 'rejected':
      return { text: fromMe ? `${kind} declined` : `Declined ${kind.toLowerCase()}`, missed: false };
    case 'busy':
    case 'missed':
    case 'cancelled':
      return fromMe ? { text: `${kind} · No answer`, missed: false } : { text: `Missed ${kind.toLowerCase()}`, missed: true };
    case 'failed':
      return { text: `${kind} failed`, missed: false };
    default:
      return { text: kind, missed: false };
  }
}

interface ChatParticipant {
  id: string;
  name: string;
  avatar: string | null;
  isOnline: boolean;
  isVerified?: boolean;
  lastSeen?: string;
}

const ChatDetailScreen = () => {
  const { id: chatId } = useLocalSearchParams();
  const router = useRouter();
  const { user } = useAuth();

  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState('');
  const [participant, setParticipant] = useState<ChatParticipant | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [chatSettings, setChatSettings] = useState<ChatSettings>({
    focusMode: null,
    autoDeleteDuration: null,
  });

  const flatListRef = useRef<FlatList>(null);
  const messageListeners = useRef<any[]>([]);
  const chatSettingsRef = useRef<ChatSettingsModalRef>(null);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [recording, setRecording] = useState(false);
  const playerRef = useRef<AudioPlayer | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [mutedUntil, setMutedUntil] = useState<string | null>(null);
  const skipAutoScroll = useRef(false);
  const loadedOnce = useRef(false);
  const participantRef = useRef(participant);
  const userRef = useRef(user);
  participantRef.current = participant;
  userRef.current = user;

  // Load chat data and setup real-time listeners
  useEffect(() => {
    loadedOnce.current = false;
    loadChatData();
    setupRealTimeListeners();
    initializeChatSecurity();

    return () => {
      messageListeners.current.forEach(listener => {
        if (typeof listener === 'function') {
          listener();
        } else if (listener && typeof listener.remove === 'function') {
          listener.remove();
        }
      });
      releasePlayer(playerRef.current);
      playerRef.current = null;
    };
  }, [chatId]);

  // Initialize chat security features
  const initializeChatSecurity = async () => {
    try {
      // Load chat settings
      const focusMode = await ChatSecurityService.getFocusMode(chatId as string);
      const autoDeleteDuration = await ChatSecurityService.getAutoDeleteDuration(chatId as string);
      
      setChatSettings({
        focusMode,
        autoDeleteDuration,
      });

      // Start auto-deletion service
      ChatSecurityService.startAutoDeletionService();
    } catch (error) {
      console.error('Error initializing chat security:', error);
    }
  };

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messages.length > 0 && !skipAutoScroll.current) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages]);

  // Load chat data
  const withAvatar = (message: Message, peerAvatar: string | null | undefined): Message => ({
    ...message,
    senderAvatar: message.senderId === userRef.current?.id ? userRef.current?.avatar || '' : peerAvatar || '',
  });

  const mergeLatest = (page: Message[]) => {
    setMessages((prev) => {
      const confirmed = new Set(page.map((item) => item.clientMessageId).filter(Boolean));
      const firstSeq = page[0]?.seq;
      const older = firstSeq ? prev.filter((item) => item.seq && item.seq < firstSeq) : [];
      const pending = prev.filter((item) => item.deliveryStatus === 'sending' && !confirmed.has(item.id));
      return [...older, ...page, ...pending];
    });
  };

  const loadChatData = async () => {
    try {
      if (!loadedOnce.current) setIsLoading(true);

      // Try to load from API first
      try {
        const response = await chatAPI.getChatMessages(chatId as string, 50);
        
        if (response) {
          const peer = response.participant;
          const page: Message[] = (response.messages || []).map((item: Message) => withAvatar(item, peer?.avatar));
          mergeLatest(page);
          setHasMore(!!response.hasMore);
          setMutedUntil(response.mutedUntil ?? null);
          const lastSeq = page[page.length - 1]?.seq;
          if (lastSeq) {
            realtime.rememberCursor(chatId as string, lastSeq);
            if (page.some((item) => item.senderId !== userRef.current?.id)) {
              realtime.receipt('read', chatId as string, lastSeq).catch(() => {});
            }
          }
          if (peer?.id) {
            realtime.watchPresence([peer.id]).then((result) => {
              const status = result?.items?.find((item: any) => item.userId === peer.id);
              if (status) setParticipant((prev) => prev && prev.id === peer.id ? { ...prev, isOnline: status.online, lastSeen: status.lastSeenAt } : prev);
            });
          }
          if (response.participant) {
            const participantName = response.participant.name || response.participant.userName;
            if (participantName && participantName !== chatId) {
              setParticipant({
                id: response.participant.id || response.participant.userId,
                name: participantName,
                avatar: (response.participant.avatar && !response.participant.avatar.includes('ui-avatars.com') && !response.participant.avatar.includes('via.placeholder')) 
                        ? response.participant.avatar : null,
                isOnline: response.participant.isOnline || false,
                isVerified: response.participant.isVerified || false,
              });
            }
          }
          
        }
      } catch (apiError) {
        console.log('API fetch failed, trying local storage...', apiError);
        
        // Fallback to local storage
        const storedChats = await AsyncStorage.getItem('infliq_chats');
        if (storedChats) {
          const chats = JSON.parse(storedChats);
          const currentChat = chats.find((chat: any) => chat.id === chatId);
          
          if (currentChat) {
            // Ensure we never use chatId as the name
            const participantName = currentChat.participantName || currentChat.name;
            if (participantName && participantName !== chatId) {
              setParticipant({
                id: currentChat.participantId || currentChat.id,
                name: participantName,
                avatar: ((currentChat.participantAvatar && !currentChat.participantAvatar.includes('ui-avatars.com') && !currentChat.participantAvatar.includes('via.placeholder')) ||
                         (currentChat.avatar && !currentChat.avatar.includes('ui-avatars.com') && !currentChat.avatar.includes('via.placeholder')))
                        ? (currentChat.participantAvatar || currentChat.avatar) : null,
                isOnline: currentChat.isOnline || false,
                isVerified: currentChat.isVerified || false,
              });
            } else {
              // If no valid name found, set a default
              setParticipant({
                id: currentChat.participantId || currentChat.id,
                name: 'Unknown User',
                avatar: ((currentChat.participantAvatar && !currentChat.participantAvatar.includes('ui-avatars.com') && !currentChat.participantAvatar.includes('via.placeholder')) ||
                         (currentChat.avatar && !currentChat.avatar.includes('ui-avatars.com') && !currentChat.avatar.includes('via.placeholder')))
                        ? (currentChat.participantAvatar || currentChat.avatar) : null,
                isOnline: currentChat.isOnline || false,
                isVerified: currentChat.isVerified || false,
              });
            }
          }
        }

        // Load messages from storage
        const storedMessages = await AsyncStorage.getItem(`infliq_messages_${chatId}`);
        if (storedMessages) {
          setMessages(JSON.parse(storedMessages));
        }
      }

    } catch (error) {
      console.error('Error loading chat data:', error);
    } finally {
      loadedOnce.current = true;
      setIsLoading(false);
    }
  };

  const loadOlder = async () => {
    const firstSeq = messages.find((item) => item.seq)?.seq;
    if (!firstSeq || loadingOlder) return;
    setLoadingOlder(true);
    skipAutoScroll.current = true;
    try {
      const response = await chatAPI.getChatMessages(chatId as string, 50, firstSeq);
      const older: Message[] = (response.messages || []).map((item: Message) => withAvatar(item, response.participant?.avatar));
      setHasMore(!!response.hasMore);
      setMessages((prev) => {
        const known = new Set(prev.map((item) => item.id));
        return [...older.filter((item) => !known.has(item.id)), ...prev];
      });
    } catch (error: any) {
      Alert.alert('Could not load messages', error?.message || 'Try again');
    } finally {
      setLoadingOlder(false);
      setTimeout(() => { skipAutoScroll.current = false; }, 500);
    }
  };

  // Setup real-time message listeners
  const appendServerMessage = (incoming: RealtimeMessage) => {
    if (incoming.conversationId !== chatId) return;
    const me = userRef.current;
    const peer = participantRef.current;
    const fromMe = incoming.senderId === me?.id;
    const message: Message = {
      ...toChatMessage(incoming, fromMe ? 'You' : peer?.name || 'Unknown'),
      senderAvatar: fromMe ? me?.avatar || '' : peer?.avatar || '',
      deliveryStatus: fromMe ? 'sent' : 'delivered',
    };
    setMessages((prev) => {
      if (prev.some((item) => item.id === message.id)) return prev;
      if (prev.some((item) => item.id === incoming.clientMessageId)) {
        return prev.map((item) => item.id === incoming.clientMessageId ? { ...message, autoDeleteAt: item.autoDeleteAt } : item);
      }
      return [...prev, message];
    });
    realtime.rememberCursor(chatId as string, incoming.seq);
    if (!fromMe) realtime.receipt('read', chatId as string, incoming.seq).catch(() => {});
  };

  const setupRealTimeListeners = () => {
    messageListeners.current = [
      realtime.on('msg:new', appendServerMessage),
      realtime.on('outbox:sent', () => loadChatData()),
      realtime.on('connection', (data) => {
        if (data?.connected) loadChatData();
      }),
      realtime.on('typing', (data) => {
        if (data.conversationId === chatId && data.userId !== userRef.current?.id) {
          setIsTyping(data.active);
          if (data.active) setTimeout(() => setIsTyping(false), 3000);
        }
      }),
      realtime.on('msg:receipt', (data) => {
        const myId = userRef.current?.id;
        if (data.conversationId !== chatId || data.userId === myId) return;
        setMessages((prev) => prev.map((item) => item.senderId === myId && item.seq && item.seq <= data.readSeq ? { ...item, deliveryStatus: 'read', isRead: true } : item.senderId === myId && item.seq && item.seq <= data.deliveredSeq && item.deliveryStatus !== 'read' ? { ...item, deliveryStatus: 'delivered' } : item));
      }),
      realtime.on('msg:deleted', (data) => {
        if (data.conversationId === chatId) setMessages((prev) => prev.map((item) => item.id === data.messageId ? { ...item, isDeleted: true, content: '', mediaUrl: null } : item));
      }),
      realtime.on('conversation:hidden', (data) => {
        if (data?.conversationId === chatId) router.back();
      }),
      realtime.on('presence', (data) => {
        setParticipant((prev) => prev && prev.id === data.userId ? { ...prev, isOnline: data.online, lastSeen: data.lastSeenAt } : prev);
      }),
    ];
  };

  // Send a message
  const promptLogin = (message: string) => {
    Alert.alert('Sign in required', message, [
      { text: 'Not now', style: 'cancel' },
      { text: 'Log in', onPress: () => router.push('/login') },
    ]);
  };

  const sendMessage = async () => {
    if (!user) {
      promptLogin('Log in to send a message.');
      return;
    }
    if (!messageText.trim() || !participant || isSending) return;

    const messageContent = messageText.trim();
    setMessageText('');
    setIsSending(true);

    const clientMessageId = newClientMessageId();
    const newMessage: Message = {
      id: clientMessageId,
      clientMessageId,
      chatId: chatId as string,
      senderId: user?.id || 'current_user',
      senderName: user?.name || 'You',
      senderAvatar: user?.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde',
      content: messageContent,
      timestamp: new Date().toISOString(),
      isRead: false,
      messageType: 'text',
      deliveryStatus: 'sending',
    };

    try {
      // Schedule auto-deletion if enabled
      const messageWithDeletion = await ChatSecurityService.scheduleMessageDeletion(newMessage, chatId as string);

      // Add message to local state immediately (optimistic update)
      setMessages(prev => [...prev, messageWithDeletion]);

      // Save to local storage
      const updatedMessages = [...messages, messageWithDeletion];
      await AsyncStorage.setItem(`infliq_messages_${chatId}`, JSON.stringify(updatedMessages));

      const sent = await chatAPI.sendMessage({ chatId: chatId as string, content: messageContent, messageType: 'text', clientMessageId });
      if (sent?.id) {
        setMessages((prev) => prev.some((item) => item.id === sent.id)
          ? prev.filter((item) => item.id !== clientMessageId)
          : prev.map((item) => item.id === clientMessageId ? { ...item, id: sent.id, seq: sent.seq, deliveryStatus: 'sent' } : item));
        if (sent.seq) realtime.rememberCursor(chatId as string, sent.seq);
      }
      
      // Update chat list with latest message
      updateChatLastMessage(messageWithDeletion);

    } catch (error: any) {
      // UNAVAILABLE / RATE_LIMITED sends stay in the outbox and are retried on reconnect.
      if (error?.code === 'UNAVAILABLE' || error?.code === 'RATE_LIMITED') return;
      console.error('Error sending message:', error?.code || error);
      Alert.alert('Could not send', error?.code === 'BLOCKED' ? 'You can’t message this account.' : error?.message || 'Failed to send message');
      
      // Remove failed message from state
      setMessages(prev => prev.filter(msg => msg.id !== clientMessageId));
    } finally {
      setIsSending(false);
    }
  };

  // Update message delivery status
  const updateMessageStatus = (messageId: string, status: Message['deliveryStatus']) => {
    setMessages(prev => 
      prev.map(msg => 
        msg.id === messageId 
          ? { ...msg, deliveryStatus: status, isRead: status === 'read' }
          : msg
      )
    );
  };

  // Mark message as read
  const markMessageAsRead = async (messageId: string) => {
    try {
      // Update local state
      updateMessageStatus(messageId, 'read');
      
      const target = messages.find((item) => item.id === messageId);
      if (target?.seq) await realtime.receipt('read', chatId as string, target.seq);
    } catch (error) {
      console.error('Error marking message as read:', error);
    }
  };

  // Update chat last message in chat list
  const updateChatLastMessage = async (message: Message) => {
    try {
      const storedChats = await AsyncStorage.getItem('infliq_chats');
      if (storedChats) {
        const chats = JSON.parse(storedChats);
        const updatedChats = chats.map((chat: any) => 
          chat.id === chatId 
            ? {
                ...chat,
                lastMessage: message.content,
                lastMessageTime: formatTimeAgo(message.timestamp),
                lastMessageSenderId: message.senderId,
              }
            : chat
        );
        
        await AsyncStorage.setItem('infliq_chats', JSON.stringify(updatedChats));
      }
    } catch (error) {
      console.error('Error updating chat last message:', error);
    }
  };

  // Handle typing indicator
  const handleTyping = useCallback(() => {
    realtime.typing(chatId as string, true);
    setTimeout(() => realtime.typing(chatId as string, false), 2000);
  }, [chatId]);

  const uploadAndSend = async (uri: string, mime: string, kind: 'image' | 'video' | 'audio', sizeHint?: number, durationMs?: number) => {
    const file = await fetch(uri);
    const blob = await file.blob();
    const size = blob.size || sizeHint || 0;
    const ticket = await messagingAPI.uploadUrl(chatId as string, mime, size);
    const uploaded = await fetch(ticket.uploadUrl, { method: 'PUT', headers: { ...ticket.headers, 'Content-Type': mime }, body: blob });
    if (!uploaded.ok) throw new Error('Upload failed');
    const media = { key: ticket.key, ...(durationMs && durationMs > 0 ? { durationMs: Math.round(durationMs) } : {}) };
    await chatAPI.sendMessage({ chatId: chatId as string, content: '', messageType: kind, media });
    await loadChatData();
  };

  const pickAttachment = async (kind: 'image' | 'video') => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: kind === 'image' ? ['images'] : ['videos'],
      quality: 1,
      videoExportPreset: ImagePicker.VideoExportPreset.Passthrough,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    const mime = asset.mimeType || (kind === 'image' ? 'image/jpeg' : 'video/mp4');
    try {
      await uploadAndSend(asset.uri, mime, kind, asset.fileSize);
    } catch (error: any) {
      Alert.alert('Could not send', error?.message || 'Try again');
    }
  };

  const releasePlayer = (player: AudioPlayer | null) => {
    if (!player) return;
    try {
      player.pause();
      player.release();
    } catch {
      // The player may already have been released after playback finished.
    }
  };

  const toggleRecording = async () => {
    try {
      if (recorder.isRecording) {
        const durationMs = recorder.getStatus().durationMillis;
        await recorder.stop();
        setRecording(false);
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
        const uri = recorder.uri;
        if (uri && durationMs >= 500) await uploadAndSend(uri, 'audio/m4a', 'audio', undefined, durationMs);
        return;
      }
      releasePlayer(playerRef.current);
      playerRef.current = null;
      setPlayingId(null);
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Microphone access needed', 'Allow microphone access in Settings to send voice messages.');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
    } catch (error: any) {
      setRecording(false);
      Alert.alert('Voice message', error?.message || 'Recording failed');
    }
  };

  const toggleAudio = async (item: Message) => {
    const current = playerRef.current;
    playerRef.current = null;
    releasePlayer(current);
    if (playingId === item.id || !item.mediaUrl) {
      setPlayingId(null);
      return;
    }
    try {
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const player = createAudioPlayer({ uri: item.mediaUrl });
      playerRef.current = player;
      const subscription = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
        if (!status.didJustFinish) return;
        subscription.remove();
        releasePlayer(player);
        if (playerRef.current === player) playerRef.current = null;
        setPlayingId((id) => (id === item.id ? null : id));
      });
      player.play();
      setPlayingId(item.id);
    } catch (error: any) {
      setPlayingId(null);
      Alert.alert('Voice message', error?.message || 'Could not play this message');
    }
  };

  const reportTarget = (targetType: 'user' | 'message', targetId: string) => {
    Alert.alert('Report', 'Why are you reporting this?', [
      ...REPORT_REASONS.map(({ label, value }) => ({
        text: label,
        onPress: async () => {
          try {
            await messagingAPI.report(targetType, targetId, value);
            Alert.alert('Thanks for letting us know', 'Our team will review this report.');
          } catch (error: any) {
            Alert.alert('Could not send report', error?.message || 'Try again');
          }
        },
      })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  const confirmBlock = () => {
    if (!participant) return;
    Alert.alert(`Block ${participant.name}?`, 'They won’t be able to message or call you. They won’t be notified.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Block',
        style: 'destructive',
        onPress: async () => {
          try {
            await messagingAPI.block(participant.id);
            router.back();
          } catch (error: any) {
            Alert.alert('Could not block', error?.message || 'Try again');
          }
        },
      },
    ]);
  };

  const toggleMute = async () => {
    const muted = !!mutedUntil && new Date(mutedUntil).getTime() > Date.now();
    const next = muted ? null : new Date(Date.now() + 100 * 365 * 24 * 3600 * 1000).toISOString();
    try {
      await messagingAPI.mute(chatId as string, next);
      setMutedUntil(next);
    } catch (error: any) {
      Alert.alert('Could not update notifications', error?.message || 'Try again');
    }
  };

  const openConversationMenu = () => {
    if (!participant) return;
    const muted = !!mutedUntil && new Date(mutedUntil).getTime() > Date.now();
    Alert.alert(participant.name, undefined, [
      { text: muted ? 'Unmute notifications' : 'Mute notifications', onPress: toggleMute },
      { text: 'Report', onPress: () => reportTarget('user', participant.id) },
      { text: 'Block', style: 'destructive', onPress: confirmBlock },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const startCall = (media: 'audio' | 'video') => {
    if (!user) {
      promptLogin('Log in to start a call.');
      return;
    }
    if (!participant) return;
    CallService.getInstance().initiateCall({ id: participant.id, name: participant.name, avatar: participant.avatar || '' }, media);
  };

  // Format time
  const formatTime = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Format time ago
  const formatTimeAgo = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
    
    if (diffInMinutes < 1) return 'now';
    if (diffInMinutes < 60) return `${diffInMinutes}m`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h`;
    return date.toLocaleDateString();
  };

  // Get message status icon
  const getMessageStatusIcon = (status: Message['deliveryStatus'], isFromMe: boolean) => {
    if (!isFromMe) return null;
    
    switch (status) {
      case 'sending':
        return <Clock size={14} color="#999" />;
      case 'sent':
        return <Check size={14} color="#999" />;
      case 'delivered':
        return <CheckCheck size={14} color="#999" />;
      case 'read':
        return <CheckCheck size={14} color="#3b82f6" />;
      default:
        return null;
    }
  };

  // Handle message deletion
  const handleDeleteMessage = async (messageId: string) => {
    Alert.alert(
      'Delete Message',
      'Are you sure you want to delete this message? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await messagingAPI.unsend(messageId);
              setMessages((prev) => prev.map((item) => item.id === messageId ? { ...item, isDeleted: true, content: '', mediaUrl: null } : item));
              await ChatSecurityService.manualDeleteMessage(messageId, chatId as string).catch(() => {});
            } catch (error: any) {
              console.error('Error deleting message:', error?.code || error);
              Alert.alert('Could not delete', error?.message || 'Failed to delete message');
            }
          },
        },
      ]
    );
  };

  // Render message item
  const renderMessage = ({ item }: { item: Message }) => {
    const isFromMe = item.senderId === user?.id;
    const isDeleted = item.isDeleted;

    if (item.messageType === 'call') {
      const { text, missed } = callLabel(item.call, isFromMe);
      const Icon = missed ? PhoneMissed : item.call?.media === 'video' ? Video : Phone;
      return (
        <Pressable style={styles.callRow} onPress={() => startCall(item.call?.media === 'video' ? 'video' : 'audio')}>
          <Icon size={14} color={missed ? '#E53935' : '#666'} />
          <Text style={[styles.callRowText, missed && styles.callRowMissed]}>{text}</Text>
          <Text style={styles.callRowTime}>{formatTime(item.timestamp)}</Text>
        </Pressable>
      );
    }

    const isAudio = item.messageType === 'audio' && !!item.mediaUrl && !isDeleted;
    const isVideo = item.messageType === 'video' && !!item.mediaUrl && !isDeleted;
    const isImage = !isAudio && !isVideo && !!item.mediaUrl && !isDeleted;
    
    return (
      <Animated.View 
        entering={FadeIn.delay(100)}
        style={[styles.messageContainer, isFromMe ? styles.myMessageContainer : styles.theirMessageContainer]}
      >
        {!isFromMe && (
          <Image 
            source={{ uri: item.senderAvatar }}
            style={styles.messageAvatar}
            contentFit="cover"
          />
        )}
        
        <Pressable
          style={[styles.messageBubble, isFromMe ? styles.myMessageBubble : styles.theirMessageBubble, isDeleted && styles.deletedMessageBubble]}
          onLongPress={() => {
            if (isFromMe && !isDeleted && item.seq) {
              Alert.alert(
                'Message Options',
                'What would you like to do with this message?',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: () => handleDeleteMessage(item.id),
                  },
                ]
              );
            } else if (!isFromMe && !isDeleted && item.seq) {
              reportTarget('message', item.id);
            }
          }}
        >
          {isDeleted || (!isAudio && !isVideo && !isImage) || item.content ? (
            <Text style={[styles.messageText, isFromMe ? styles.myMessageText : styles.theirMessageText, isDeleted && styles.deletedMessageText]}>
              {isDeleted ? (
                <Text style={styles.deletedMessageIcon}>🚫 </Text>
              ) : null}
              {isDeleted ? 'This message was deleted' : item.content}
            </Text>
          ) : null}
          {isImage && (
            <Image source={{ uri: item.mediaUrl! }} style={styles.mediaBubble} contentFit="cover" />
          )}
          {isVideo && (
            <ChatVideo source={{ uri: item.mediaUrl! }} style={styles.mediaBubble} useNativeControls isMuted={false} resizeMode="cover" />
          )}
          {isAudio && (
            <Pressable style={styles.audioRow} onPress={() => toggleAudio(item)}>
              {playingId === item.id
                ? <Pause size={18} color={isFromMe ? '#fff' : '#111'} />
                : <Play size={18} color={isFromMe ? '#fff' : '#111'} />}
              <Text style={[styles.audioLabel, isFromMe ? styles.myMessageText : styles.theirMessageText]}>
                Voice message{item.durationMs ? ` · ${formatDuration(item.durationMs / 1000)}` : ''}
              </Text>
            </Pressable>
          )}
          
          <View style={styles.messageFooter}>
            <Text style={[styles.messageTime, isFromMe ? styles.myMessageTime : styles.theirMessageTime]}>
              {formatTime(item.timestamp)}
            </Text>
            {item.autoDeleteAt && !isDeleted && (
              <Clock size={12} color={isFromMe ? 'rgba(255, 255, 255, 0.7)' : '#999'} />
            )}
            {getMessageStatusIcon(item.deliveryStatus, isFromMe)}
          </View>
        </Pressable>
      </Animated.View>
    );
  };

  // Render typing indicator
  const renderTypingIndicator = () => {
    if (!isTyping) return null;
    
    return (
      <Animated.View entering={FadeIn} style={styles.typingContainer}>
        {participant?.avatar ? (
          <Image 
            source={{ uri: participant.avatar }}
            style={styles.messageAvatar}
            contentFit="cover"
          />
        ) : (
          <View style={[styles.messageAvatar, styles.messageAvatarPlaceholder]}>
            <User size={16} color="#ccc" />
          </View>
        )}
        <View style={styles.typingBubble}>
          <View style={styles.typingDots}>
            <View style={[styles.typingDot, { animationDelay: '0ms' }]} />
            <View style={[styles.typingDot, { animationDelay: '150ms' }]} />
            <View style={[styles.typingDot, { animationDelay: '300ms' }]} />
          </View>
        </View>
      </Animated.View>
    );
  };

  const renderFigmaHeader = () => (
    <>
      <LinearGradient colors={['#EFEFF2', '#FAFAFC']} style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <ChevronLeft size={20} color="#111111" />
        </Pressable>

        <Pressable style={styles.headerInfo} onPress={openConversationMenu}>
          {participant?.avatar ? (
            <Image
              source={{ uri: participant.avatar }}
              style={styles.headerAvatar}
              contentFit="cover"
            />
          ) : (
            <View style={[styles.headerAvatar, styles.headerAvatarPlaceholder]}>
              <User size={18} color="#7C3AED" />
            </View>
          )}
          <View style={styles.headerText}>
            <Text style={styles.headerName} numberOfLines={1}>
              {participant?.name && participant.name !== chatId ? participant.name : 'Chat'}
            </Text>
            {isTyping ? (
              <Text style={styles.headerStatus}>typing…</Text>
            ) : participant?.isOnline ? (
              <Text style={styles.headerStatus}>Online</Text>
            ) : null}
          </View>
        </Pressable>

        <View style={styles.headerActions}>
          <Pressable style={styles.headerActionButton} onPress={() => startCall('audio')}>
            <Phone size={18} color="#111111" />
          </Pressable>
          <Pressable style={styles.headerActionButton} onPress={() => startCall('video')}>
            <Video size={18} color="#111111" />
          </Pressable>
        </View>
      </LinearGradient>
      <View style={styles.headerDivider} />
    </>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        {renderFigmaHeader()}
        <View style={styles.skeletonScroll}>
          <View style={styles.todayChip}>
            <Text style={styles.todayChipText}>Today</Text>
          </View>

          <View style={styles.skeletonRowLeft}>
            <View style={styles.skeletonAvatar} />
            <View style={styles.skeletonStackLeft}>
              <View style={[styles.skeletonBubble, { width: '48%' }]} />
              <View style={[styles.skeletonBubble, { width: '74%' }]} />
              <View style={[styles.skeletonBubble, { width: '78%' }]} />
            </View>
          </View>

          <View style={styles.skeletonRowRight}>
            <View style={styles.skeletonStackRight}>
              <View style={[styles.skeletonBubble, { width: '46%' }]} />
              <View style={[styles.skeletonBubble, { width: '72%' }]} />
            </View>
            <View style={styles.skeletonAvatar} />
          </View>

          <View style={styles.skeletonRowLeft}>
            <View style={styles.skeletonAvatar} />
            <View style={styles.skeletonStackLeft}>
              <View style={[styles.skeletonBubble, { width: '48%' }]} />
              <View style={[styles.skeletonBubble, { width: '74%' }]} />
              <View style={[styles.skeletonBubble, { width: '78%' }]} />
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // Handle settings change
  const handleSettingsChange = (newSettings: ChatSettings) => {
    setChatSettings(newSettings);
  };

  return (
    <BottomSheetModalProvider>
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />

      {/* Header */}
      {renderFigmaHeader()}

      {/* Messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={(item) => item.id}
        style={styles.messagesList}
        contentContainerStyle={styles.messagesContent}
        showsVerticalScrollIndicator={false}
        extraData={playingId}
        ListHeaderComponent={
          <View>
            <View style={styles.todayChip}>
              <Text style={styles.todayChipText}>Today</Text>
            </View>
            {hasMore ? (
              <Pressable style={styles.loadOlder} onPress={loadOlder} disabled={loadingOlder}>
                {loadingOlder ? <ActivityIndicator size="small" color="#7C3AED" /> : <Text style={styles.loadOlderText}>Load earlier messages</Text>}
              </Pressable>
            ) : null}
          </View>
        }
        ListFooterComponent={renderTypingIndicator}
        onContentSizeChange={() => {
          if (!skipAutoScroll.current) flatListRef.current?.scrollToEnd({ animated: true });
        }}
      />

      {/* Message Input */}
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.inputContainer}
      >
        <View style={styles.inputRow}>
          <Pressable style={styles.attachButton} onPress={() => pickAttachment('image')}>
            <Plus size={20} color="#666" />
          </Pressable>
          
          <View style={styles.textInputContainer}>
            <TextInput
              style={styles.textInput}
              placeholder="Type a message..."
              value={messageText}
              onChangeText={(text) => {
                setMessageText(text);
                if (text.length === 1) {
                  handleTyping();
                }
              }}
              multiline
              maxLength={1000}
              placeholderTextColor="#999"
            />
          </View>
          
          <Pressable style={styles.attachButton} onPress={() => pickAttachment('video')}>
            <Camera size={20} color="#666" />
          </Pressable>
          
          <Pressable style={styles.attachButton} onPress={toggleRecording}>
            <Mic size={20} color={recording ? '#E53935' : '#666'} />
          </Pressable>
          
          <Pressable 
            style={[styles.sendButton, messageText.trim() && styles.sendButtonActive]}
            onPress={sendMessage}
            disabled={!messageText.trim() || isSending}
          >
            {isSending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Send size={18} color="#fff" />
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* Chat Settings Modal */}
      <ChatSettingsModal
        ref={chatSettingsRef}
        chatId={chatId as string}
        onSettingsChange={handleSettingsChange}
      />
    </SafeAreaView>
  </BottomSheetModalProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  headerDivider: {
    height: 1,
    backgroundColor: '#E6E6EB',
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.06)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  headerInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginRight: 10,
  },
  headerAvatarPlaceholder: {
    backgroundColor: '#F1EAFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  skeletonScroll: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 14,
    backgroundColor: '#FFFFFF',
  },
  todayChip: {
    alignSelf: 'center',
    backgroundColor: '#F3F3F5',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 5,
    marginBottom: 18,
  },
  todayChipText: {
    fontSize: 12.5,
    color: '#222222',
    fontWeight: '500',
  },
  skeletonRowLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 22,
  },
  skeletonRowRight: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
    gap: 10,
    marginBottom: 22,
  },
  skeletonAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EBEBEE',
  },
  skeletonStackLeft: {
    flex: 1,
    gap: 10,
    alignItems: 'flex-start',
  },
  skeletonStackRight: {
    flex: 1,
    gap: 10,
    alignItems: 'flex-end',
  },
  skeletonBubble: {
    height: 40,
    borderRadius: 14,
    backgroundColor: '#EBEBEE',
  },
  messageAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 8,
  },
  messageAvatarPlaceholder: {
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  headerText: {
    flex: 1,
  },
  headerName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 2,
  },
  headerStatus: {
    fontSize: 12,
    color: '#10b981',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  headerActionButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.06)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  messagesList: {
    flex: 1,
  },
  messagesContent: {
    paddingVertical: 16,
    paddingBottom: 20,
  },
  messageContainer: {
    flexDirection: 'row',
    marginBottom: 16,
    paddingHorizontal: 16,
  },
  myMessageContainer: {
    justifyContent: 'flex-end',
  },
  theirMessageContainer: {
    justifyContent: 'flex-start',
  },
  messageBubble: {
    maxWidth: '75%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
  },
  myMessageBubble: {
    backgroundColor: '#3b82f6',
    borderBottomRightRadius: 4,
  },
  theirMessageBubble: {
    backgroundColor: '#fff',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  messageText: {
    fontSize: 16,
    lineHeight: 20,
  },
  myMessageText: {
    color: '#fff',
  },
  theirMessageText: {
    color: '#000',
  },
  messageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
    gap: 4,
  },
  messageTime: {
    fontSize: 11,
  },
  myMessageTime: {
    color: 'rgba(255, 255, 255, 0.7)',
  },
  theirMessageTime: {
    color: '#999',
  },
  typingContainer: {
    flexDirection: 'row',
    marginBottom: 16,
    paddingHorizontal: 16,
  },
  typingBubble: {
    backgroundColor: '#fff',
    borderRadius: 20,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  typingDots: {
    flexDirection: 'row',
    gap: 4,
  },
  typingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#999',
  },
  inputContainer: {
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  attachButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 18,
    backgroundColor: '#f5f5f5',
  },
  textInputContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    maxHeight: 100,
  },
  textInput: {
    fontSize: 16,
    color: '#000',
    minHeight: 20,
  },
  sendButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 18,
    backgroundColor: '#ccc',
  },
  sendButtonActive: {
    backgroundColor: '#3b82f6',
  },
  deletedMessageBubble: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    opacity: 0.7,
  },
  deletedMessageText: {
    fontStyle: 'italic',
    color: '#999',
  },
  deletedMessageIcon: {
    fontSize: 14,
  },
  mediaBubble: {
    width: 220,
    height: 220,
    borderRadius: 12,
    marginBottom: 4,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  audioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 160,
    paddingVertical: 2,
  },
  audioLabel: {
    fontSize: 15,
  },
  callRow: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  callRowText: {
    fontSize: 13,
    color: '#333',
    fontWeight: '500',
  },
  callRowMissed: {
    color: '#E53935',
  },
  callRowTime: {
    fontSize: 11,
    color: '#999',
  },
  loadOlder: {
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginBottom: 12,
  },
  loadOlderText: {
    color: '#3b82f6',
    fontWeight: '600',
  },
});

export default ChatDetailScreen; 