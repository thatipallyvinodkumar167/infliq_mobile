import { useState, useEffect, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import * as SecureStore from 'expo-secure-store';
import { useAuth } from './useAuth';
import { debatesAPI } from '../services/api';

const DEBATE_SIGNALING_URL = process.env.EXPO_PUBLIC_DEBATE_SIGNALING_URL || 'http://172.20.10.3:3019';

export interface DebateSpeaker {
  userId: string;
  name: string;
  avatar?: string;
  isVerified: boolean;
  isAudioEnabled: boolean;
  isVideoEnabled: boolean;
  isMuted: boolean;
  connectionQuality: 'excellent' | 'good' | 'fair' | 'poor';
}

export interface DebateComment {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  content: string;
  createdAt: Date;
  likesCount: number;
}

export interface DebatePoll {
  id: string;
  question: string;
  options: Array<{ id: string; text: string; votes: number }>;
  totalVotes: number;
  isActive: boolean;
}

export interface DebateQuestion {
  id: string;
  userId: string;
  userName: string;
  question: string;
  status: 'pending' | 'approved' | 'rejected' | 'answered';
  answer?: string;
  answeredBy?: string;
}

export interface LiveDebate {
  id: string;
  title: string;
  description: string;
  category: string;
  creatorId: string;
  status: 'active' | 'paused' | 'ended';
  location: {
    latitude: number;
    longitude: number;
    city: string;
    country: string;
  };
  viewerCount: number;
  currentSpeakers: number;
  maxSpeakers: number;
  startedAt: string;
}

export const useDebate = (debateId: string | null) => {
  const { user } = useAuth();
  const [debate, setDebate] = useState<LiveDebate | null>(null);
  const [speakers, setSpeakers] = useState<DebateSpeaker[]>([]);
  const [viewerCount, setViewerCount] = useState(0);
  const [comments, setComments] = useState<DebateComment[]>([]);
  const [polls, setPolls] = useState<DebatePoll[]>([]);
  const [questions, setQuestions] = useState<DebateQuestion[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [role, setRole] = useState<'viewer' | 'speaker' | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const socketRef = useRef<Socket | null>(null);

  // Initialize socket connection
  useEffect(() => {
    if (!debateId || !user) return;

    const initializeSocket = async () => {
      try {
        const token = await SecureStore.getItemAsync('accessToken');
        if (!token) {
          console.error('[useDebate] No access token found');
          return;
        }

        const socket = io(DEBATE_SIGNALING_URL, {
          auth: { token },
          transports: ['websocket', 'polling'],
        });

        socketRef.current = socket;

        socket.on('connect', () => {
          console.log('[useDebate] Connected to debate signaling server');
          setIsConnected(true);
          
          // Join as viewer initially
          socket.emit('debate:join', { debateId, role: 'viewer' });
          setRole('viewer');
        });

        socket.on('disconnect', () => {
          console.log('[useDebate] Disconnected from debate signaling server');
          setIsConnected(false);
        });

        socket.on('debate:joined', (data: any) => {
          console.log('[useDebate] Joined debate', data);
          setSpeakers(data.speakers || []);
          setViewerCount(data.viewerCount || 0);
          setRole(data.role);
          setIsLoading(false);
        });

        socket.on('debate:speaker:joined', (data: any) => {
          console.log('[useDebate] Speaker joined', data);
          setSpeakers(prev => {
            const exists = prev.find(s => s.userId === data.userId);
            if (exists) return prev;
            return [...prev, {
              userId: data.userId,
              name: data.name,
              avatar: data.avatar,
              isVerified: data.isVerified,
              isAudioEnabled: true,
              isVideoEnabled: false,
              isMuted: false,
              connectionQuality: 'good'
            }];
          });
        });

        socket.on('debate:speaker:left', (data: { userId: string }) => {
          console.log('[useDebate] Speaker left', data);
          setSpeakers(prev => prev.filter(s => s.userId !== data.userId));
        });

        socket.on('debate:speaker:updated', (data: any) => {
          console.log('[useDebate] Speaker updated', data);
          setSpeakers(prev => prev.map(s => 
            s.userId === data.userId 
              ? { ...s, ...data }
              : s
          ));
        });

        socket.on('debate:viewer-count', (data: { count: number }) => {
          setViewerCount(data.count);
        });

        socket.on('debate:comment:new', (comment: DebateComment) => {
          setComments(prev => [comment, ...prev]);
        });

        socket.on('debate:poll:updated', (data: any) => {
          setPolls(prev => prev.map(poll => 
            poll.id === data.pollId
              ? { ...poll, options: data.options, totalVotes: data.totalVotes }
              : poll
          ));
        });

        socket.on('debate:question:new', (question: DebateQuestion) => {
          setQuestions(prev => [question, ...prev]);
        });

        socket.on('debate:error', (error: { message: string }) => {
          console.error('[useDebate] Error:', error.message);
        });

        // Load debate details
        loadDebateDetails();

      } catch (error) {
        console.error('[useDebate] Error initializing socket:', error);
        setIsLoading(false);
      }
    };

    initializeSocket();

    return () => {
      if (socketRef.current) {
        socketRef.current.emit('debate:leave', { debateId });
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [debateId, user]);

  const loadDebateDetails = useCallback(async () => {
    if (!debateId) return;
    
    try {
      // TODO: Replace with actual API call
      // const debateData = await debatesAPI.getLiveDebate(debateId);
      // setDebate(debateData);
      
      setIsLoading(false);
    } catch (error) {
      console.error('[useDebate] Error loading debate details:', error);
      setIsLoading(false);
    }
  }, [debateId]);

  const joinAsSpeaker = useCallback(async () => {
    if (!socketRef.current || !debateId || !user?.isVerified) {
      return false;
    }

    try {
      socketRef.current.emit('debate:join', { debateId, role: 'speaker' });
      setRole('speaker');
      return true;
    } catch (error) {
      console.error('[useDebate] Error joining as speaker:', error);
      return false;
    }
  }, [debateId, user]);

  const raiseHand = useCallback(() => {
    if (!socketRef.current || !debateId) return;
    socketRef.current.emit('debate:speaker:raise-hand', { debateId });
  }, [debateId]);

  const sendComment = useCallback((content: string) => {
    if (!socketRef.current || !debateId || !content.trim()) return;
    socketRef.current.emit('debate:comment', { debateId, content });
  }, [debateId]);

  const voteInPoll = useCallback((pollId: string, optionId: string) => {
    if (!socketRef.current || !debateId) return;
    socketRef.current.emit('debate:poll:vote', { debateId, pollId, optionId });
  }, [debateId]);

  const submitQuestion = useCallback((question: string) => {
    if (!socketRef.current || !debateId || !question.trim()) return;
    socketRef.current.emit('debate:question:submit', { debateId, question });
  }, [debateId]);

  const toggleMute = useCallback((muted: boolean) => {
    if (!socketRef.current || !debateId || role !== 'speaker') return;
    socketRef.current.emit('debate:speaker:mute', { debateId, muted });
  }, [debateId, role]);

  const toggleVideo = useCallback((enabled: boolean) => {
    if (!socketRef.current || !debateId || role !== 'speaker') return;
    socketRef.current.emit('debate:speaker:toggle-video', { debateId, enabled });
  }, [debateId, role]);

  const getSocket = useCallback(() => socketRef.current, []);

  return {
    debate,
    speakers,
    viewerCount,
    comments,
    polls,
    questions,
    isConnected,
    role,
    isLoading,
    joinAsSpeaker,
    raiseHand,
    sendComment,
    voteInPoll,
    submitQuestion,
    toggleMute,
    toggleVideo,
    getSocket,
  };
};

