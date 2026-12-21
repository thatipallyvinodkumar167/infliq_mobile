import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import {
  ChevronLeft,
  ListFilter,
  MessageCircle,
  MoreVertical,
  Plus,
  Search,
  X,
} from 'lucide-react-native';
import { chatAPI, userAPI } from '../services/api';
import { messagingAPI, realtime } from '../services/realtimeClient';
import { useAuth } from '../hooks/useAuth';
import NewChatModal from '../components/NewChatModal';
import { DEFAULT_GROUPS, Group, formatMemberCount } from '../data/groups';

interface ChatItem {
  id: string;
  participantId?: string;
  name: string;
  avatar: string | null;
  lastMessage?: string;
  lastMessageTime?: string;
  unreadCount?: number;
  isOnline?: boolean;
  isVerified?: boolean;
}

interface OnlineContact {
  id: string;
  name: string;
  username?: string;
  avatar: string | null;
  isOnline: boolean;
}

function getInitials(name: string): string {
  const parts = (name || 'U').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (name || 'U').slice(0, 2).toUpperCase();
}

export default function MessagesScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterUnreadOnly, setFilterUnreadOnly] = useState(false);
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [contacts, setContacts] = useState<OnlineContact[]>([]);
  const [joinedGroupIds, setJoinedGroupIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [serviceNotice, setServiceNotice] = useState<string | null>(null);
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [showMenuModal, setShowMenuModal] = useState(false);

  const joinedStorageKey = user?.id ? `infliq_joined_communities_${user.id}` : 'infliq_joined_communities';

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setServiceNotice(null);

    // 1. Load joined communities from local persistence
    try {
      const savedJoined = await AsyncStorage.getItem(joinedStorageKey);
      if (savedJoined) {
        const parsed = JSON.parse(savedJoined);
        if (Array.isArray(parsed)) {
          setJoinedGroupIds(new Set(parsed.map(String)));
        }
      }
    } catch {
      // Ignore storage error
    }

    // 2. Load conversations from realtime/chatAPI
    try {
      const chatsData = await chatAPI.getChats();
      const mapped: ChatItem[] = Array.isArray(chatsData)
        ? chatsData.map((chat: any) => ({
            id: String(chat.id || chat._id),
            participantId: chat.participantId,
            name: chat.name || chat.participantName || 'Unknown',
            avatar:
              chat.avatar && !String(chat.avatar).includes('ui-avatars.com') && !String(chat.avatar).includes('via.placeholder')
                ? chat.avatar
                : null,
            lastMessage: chat.lastMessage || '',
            lastMessageTime: chat.lastMessageTime || '',
            unreadCount: chat.unreadCount || 0,
            isOnline: Boolean(chat.isOnline),
            isVerified: Boolean(chat.isVerified),
          }))
        : [];
      setChats(mapped);
      await AsyncStorage.setItem('infliq_chats', JSON.stringify(mapped)).catch(() => {});
    } catch {
      // Fallback to cached conversations if realtime service is not deployed on Render
      try {
        const cached = await AsyncStorage.getItem('infliq_chats');
        if (cached) {
          const parsed = JSON.parse(cached);
          setChats(Array.isArray(parsed) ? parsed : []);
        } else {
          setChats([]);
        }
      } catch {
        setChats([]);
      }
      setServiceNotice('Realtime messaging service is offline on this server.');
    }

    // 3. Load contacts strip from messagingAPI.contacts or following list
    try {
      const contactRes = await messagingAPI.contacts('');
      const items = Array.isArray(contactRes?.items) ? contactRes.items : [];
      if (items.length > 0) {
        setContacts(
          items.map((c) => ({
            id: c.id,
            name: c.name || c.username,
            username: c.username,
            avatar: c.avatar,
            isOnline: true,
          }))
        );
      } else if (user?.id) {
        const followingRes = await userAPI.getFollowing(user.id);
        const list = followingRes?.followingUsers || followingRes?.following || [];
        setContacts(
          (Array.isArray(list) ? list : []).slice(0, 12).map((u: any) => ({
            id: String(u.id || u._id),
            name: u.name || u.username || 'User',
            username: u.username,
            avatar: u.avatar || null,
            isOnline: Boolean(u.isOnline),
          }))
        );
      }
    } catch {
      if (user?.id) {
        try {
          const followingRes = await userAPI.getFollowing(user.id);
          const list = followingRes?.followingUsers || followingRes?.following || [];
          setContacts(
            (Array.isArray(list) ? list : []).slice(0, 12).map((u: any) => ({
              id: String(u.id || u._id),
              name: u.name || u.username || 'User',
              username: u.username,
              avatar: u.avatar || null,
              isOnline: Boolean(u.isOnline),
            }))
          );
        } catch {
          setContacts([]);
        }
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [joinedStorageKey, user?.id]);

  useEffect(() => {
    loadAll(false);
    const offs = [
      realtime.on('msg:new', () => loadAll(true)),
      realtime.on('msg:receipt', () => loadAll(true)),
      realtime.on('msg:deleted', () => loadAll(true)),
      realtime.on('presence', (evt: { userId?: string; online?: boolean }) => {
        if (!evt?.userId) return;
        setContacts((prev) =>
          prev.map((c) => (c.id === evt.userId ? { ...c, isOnline: Boolean(evt.online) } : c))
        );
        setChats((prev) =>
          prev.map((c) => (c.participantId === evt.userId ? { ...c, isOnline: Boolean(evt.online) } : c))
        );
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [loadAll]);

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chats.filter((c) => {
      if (filterUnreadOnly && !(c.unreadCount && c.unreadCount > 0)) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.lastMessage || '').toLowerCase().includes(q)
      );
    });
  }, [chats, filterUnreadOnly, searchQuery]);

  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.username || '').toLowerCase().includes(q)
    );
  }, [contacts, searchQuery]);

  const filteredCommunities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = DEFAULT_GROUPS.slice(0, 12);
    if (!q) return list;
    return list.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        (g.description || '').toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const handleOpenContact = async (contact: OnlineContact) => {
    try {
      const res = await chatAPI.createChat(contact.id);
      const conversationId = res?.conversation?.id || res?.id;
      if (conversationId) {
        router.push(`/chat/${conversationId}` as any);
      } else {
        Alert.alert('Chat unavailable', 'Could not open conversation.');
      }
    } catch (error: any) {
      Alert.alert(
        'Messaging offline',
        error?.message || 'Realtime chat service is not available on this server.'
      );
    }
  };

  const handleToggleJoinCommunity = async (group: Group) => {
    const next = new Set(joinedGroupIds);
    const wasJoined = next.has(group.id);
    if (wasJoined) {
      next.delete(group.id);
    } else {
      next.add(group.id);
    }
    setJoinedGroupIds(next);
    await AsyncStorage.setItem(joinedStorageKey, JSON.stringify(Array.from(next))).catch(() => {});
  };

  const handleChatCreated = (newChat: any) => {
    setShowNewChatModal(false);
    loadAll(true);
    if (newChat?.id) {
      router.push(`/chat/${newChat.id}` as any);
    }
  };

  return (
    <BottomSheetModalProvider>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <StatusBar barStyle="dark-content" />

        {/* Header */}
        <LinearGradient colors={['#EFEFF2', '#FAFAFC']} style={styles.header}>
          <Pressable style={styles.circleButton} onPress={() => router.back()}>
            <ChevronLeft size={20} color="#111111" />
          </Pressable>
          <Text style={styles.headerTitle}>Messages</Text>
          <Pressable style={styles.circleButton} onPress={() => setShowMenuModal(true)}>
            <MoreVertical size={19} color="#111111" />
          </Pressable>
        </LinearGradient>
        <View style={styles.headerDivider} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => loadAll(true)}
              tintColor="#7C3AED"
              colors={['#7C3AED']}
            />
          }
        >
          {/* Search Bar */}
          <View style={styles.searchBox}>
            <Search size={18} color="#787885" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search"
              placeholderTextColor="#8E8E93"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchQuery.length > 0 ? (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                <X size={16} color="#8E8E93" />
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => setFilterUnreadOnly((v) => !v)}
              hitSlop={8}
              style={styles.filterBtn}
            >
              <ListFilter size={18} color={filterUnreadOnly ? '#7C3AED' : '#111111'} />
            </Pressable>
          </View>

          {/* Horizontal Online Contacts Strip */}
          {filteredContacts.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.contactsStrip}
            >
              {filteredContacts.map((contact) => (
                <Pressable
                  key={contact.id}
                  style={styles.contactChip}
                  onPress={() => handleOpenContact(contact)}
                >
                  <View style={styles.contactAvatarWrap}>
                    {contact.avatar ? (
                      <Image source={{ uri: contact.avatar }} style={styles.contactAvatar} contentFit="cover" />
                    ) : (
                      <View style={[styles.contactAvatar, styles.avatarFallback]}>
                        <Text style={styles.avatarFallbackText}>{getInitials(contact.name)}</Text>
                      </View>
                    )}
                    {contact.isOnline && <View style={styles.onlineDotLarge} />}
                  </View>
                  <Text style={styles.contactName} numberOfLines={1}>
                    {contact.name.split(' ')[0]}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          {/* Conversations List */}
          {isLoading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="small" color="#7C3AED" />
              <Text style={styles.loadingText}>Loading messages...</Text>
            </View>
          ) : filteredChats.length > 0 ? (
            <View style={styles.conversationsList}>
              {filteredChats.map((chat) => (
                <Pressable
                  key={chat.id}
                  style={styles.conversationRow}
                  onPress={() => router.push(`/chat/${chat.id}` as any)}
                >
                  <View style={styles.rowAvatarWrap}>
                    {chat.avatar ? (
                      <Image source={{ uri: chat.avatar }} style={styles.rowAvatar} contentFit="cover" />
                    ) : (
                      <View style={[styles.rowAvatar, styles.avatarFallback]}>
                        <Text style={styles.avatarFallbackText}>{getInitials(chat.name)}</Text>
                      </View>
                    )}
                    {chat.isOnline && <View style={styles.onlineDotSmall} />}
                  </View>

                  <View style={styles.conversationInfo}>
                    <Text style={styles.conversationName} numberOfLines={1}>
                      {chat.name}
                    </Text>
                    <Text style={styles.conversationPreview} numberOfLines={1}>
                      {chat.lastMessage || 'Tap to view conversation'}
                    </Text>
                  </View>

                  {chat.unreadCount && chat.unreadCount > 0 ? (
                    <View style={styles.unreadPill}>
                      <Text style={styles.unreadPillText}>{chat.unreadCount}</Text>
                    </View>
                  ) : null}
                </Pressable>
              ))}
            </View>
          ) : (
            <View style={styles.emptyChatsBox}>
              <MessageCircle size={30} color="#9CA3AF" />
              <Text style={styles.emptyChatsTitle}>
                {filterUnreadOnly ? 'No unread conversations' : 'No conversations yet'}
              </Text>
              <Text style={styles.emptyChatsSub}>
                {serviceNotice || 'Start a new conversation with someone you follow.'}
              </Text>
              <Pressable style={styles.newChatPill} onPress={() => setShowNewChatModal(true)}>
                <Plus size={16} color="#FFFFFF" />
                <Text style={styles.newChatPillText}>New Message</Text>
              </Pressable>
            </View>
          )}

          {/* Communities Section */}
          <View style={styles.communitiesSection}>
            <Text style={styles.sectionTitle}>Communities</Text>

            {filteredCommunities.map((group) => {
              const IconComp = group.icon;
              const isJoined = joinedGroupIds.has(group.id);
              const displayedMembers = formatMemberCount(group.members + (isJoined ? 1 : 0));

              return (
                <Pressable
                  key={group.id}
                  style={styles.communityRow}
                  onPress={() =>
                    Alert.alert(
                      group.name,
                      group.description || 'Community discussion group',
                      [
                        { text: 'Close', style: 'cancel' },
                        {
                          text: isJoined ? 'Leave' : 'Join',
                          onPress: () => handleToggleJoinCommunity(group),
                        },
                      ]
                    )
                  }
                >
                  <View style={styles.communityAvatar}>
                    <IconComp size={22} color="#3B1D6A" />
                  </View>

                  <View style={styles.communityInfo}>
                    <Text style={styles.communityName} numberOfLines={1}>
                      {group.name}
                    </Text>
                    <Text style={styles.communityMembers}>{displayedMembers}</Text>
                  </View>

                  <Pressable
                    style={[styles.joinButton, isJoined && styles.joinedButton]}
                    onPress={() => handleToggleJoinCommunity(group)}
                  >
                    <Text style={[styles.joinButtonText, isJoined && styles.joinedButtonText]}>
                      {isJoined ? 'Joined' : 'Join'}
                    </Text>
                  </Pressable>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        {/* Header 3-dot Menu Modal */}
        <Modal
          visible={showMenuModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowMenuModal(false)}
        >
          <Pressable style={styles.menuOverlay} onPress={() => setShowMenuModal(false)}>
            <View style={styles.menuCard}>
              <Pressable
                style={styles.menuItem}
                onPress={() => {
                  setShowMenuModal(false);
                  setShowNewChatModal(true);
                }}
              >
                <Text style={styles.menuItemText}>New Message</Text>
              </Pressable>
              <Pressable
                style={styles.menuItem}
                onPress={() => {
                  setShowMenuModal(false);
                  router.push('/calls' as any);
                }}
              >
                <Text style={styles.menuItemText}>Call History</Text>
              </Pressable>
              <Pressable
                style={styles.menuItem}
                onPress={() => {
                  setShowMenuModal(false);
                  setFilterUnreadOnly((v) => !v);
                }}
              >
                <Text style={styles.menuItemText}>
                  {filterUnreadOnly ? 'Show All Messages' : 'Show Unread Only'}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Modal>

        {/* New Chat Modal */}
        <NewChatModal
          visible={showNewChatModal}
          onClose={() => setShowNewChatModal(false)}
          onChatCreated={handleChatCreated}
        />
      </SafeAreaView>
    </BottomSheetModalProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 16,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  circleButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111111',
  },
  headerDivider: {
    height: 1,
    backgroundColor: '#ECECF0',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 36,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6D6DE',
    borderRadius: 14,
    height: 46,
    paddingHorizontal: 14,
    gap: 10,
    marginBottom: 18,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#111111',
    paddingVertical: 0,
  },
  filterBtn: {
    paddingLeft: 6,
  },
  contactsStrip: {
    gap: 16,
    paddingBottom: 18,
  },
  contactChip: {
    alignItems: 'center',
    width: 60,
  },
  contactAvatarWrap: {
    position: 'relative',
    marginBottom: 6,
  },
  contactAvatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
  },
  onlineDotLarge: {
    position: 'absolute',
    right: 1,
    bottom: 1,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: '#16C74E',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  contactName: {
    fontSize: 12.5,
    color: '#111111',
    fontWeight: '500',
  },
  avatarFallback: {
    backgroundColor: '#F1EAFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarFallbackText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2D1B4E',
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    color: '#666670',
  },
  conversationsList: {
    gap: 14,
    marginBottom: 10,
  },
  conversationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  rowAvatarWrap: {
    position: 'relative',
  },
  rowAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  onlineDotSmall: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#16C74E',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  conversationInfo: {
    flex: 1,
  },
  conversationName: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 2,
  },
  conversationPreview: {
    fontSize: 13.5,
    color: '#666670',
  },
  unreadPill: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#7C3AED',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  unreadPillText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  emptyChatsBox: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
    gap: 8,
    backgroundColor: '#FAFAFC',
    borderRadius: 16,
    marginBottom: 10,
  },
  emptyChatsTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111111',
  },
  emptyChatsSub: {
    fontSize: 13,
    color: '#666670',
    textAlign: 'center',
  },
  newChatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#7C3AED',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginTop: 4,
  },
  newChatPillText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '600',
  },
  communitiesSection: {
    marginTop: 18,
  },
  sectionTitle: {
    fontSize: 17.5,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 14,
  },
  communityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 9,
  },
  communityAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F1EAFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  communityInfo: {
    flex: 1,
  },
  communityName: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 2,
  },
  communityMembers: {
    fontSize: 13,
    color: '#666670',
  },
  joinButton: {
    backgroundColor: '#7C3AED',
    borderRadius: 18,
    paddingHorizontal: 20,
    paddingVertical: 8,
    minWidth: 74,
    alignItems: 'center',
  },
  joinedButton: {
    backgroundColor: '#F3EBFF',
  },
  joinButtonText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '600',
  },
  joinedButtonText: {
    color: '#7C3AED',
  },
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.25)',
    alignItems: 'flex-end',
    paddingTop: 72,
    paddingRight: 18,
  },
  menuCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    minWidth: 180,
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  menuItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  menuItemText: {
    fontSize: 14.5,
    fontWeight: '500',
    color: '#111111',
  },
});
