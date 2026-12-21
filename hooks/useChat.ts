import { useState, useEffect, useCallback, useRef } from 'react';
import SocketService, { SocketEvent } from '../services/socketService';
import { chatAPI } from '../services/api';

export interface ChatMessage {
  id: string;
  chatId: string;
  userId: string;
  user?: {
    id: string;
    name: string;
    avatar?: string;
  };
  text: string;
  createdAt: string;
  isRead: boolean;
  deliveryStatus?: 'sending' | 'sent' | 'delivered' | 'read';
}

export interface UseChatOptions {
  chatId: string;
  autoLoad?: boolean;
  pageSize?: number;
}

export interface UseChatReturn {
  messages: ChatMessage[];
  isLoading: boolean;
  isTyping: boolean;
  sendMessage: (text: string, replyToId?: string) => Promise<void>;
  markAsRead: (messageId: string) => Promise<void>;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
  startTyping: () => void;
  stopTyping: () => void;
  error: Error | null;
}

export function useChat(options: UseChatOptions): UseChatReturn {
  const { chatId, autoLoad = true, pageSize = 50 } = options;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  
  const socketService = SocketService.getInstance();
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Load messages
  const loadMessages = useCallback(async (pageNum: number = 1, append: boolean = false) => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await chatAPI.getChatMessages(chatId, pageSize, (pageNum - 1) * pageSize);
      
      let newMessages: ChatMessage[] = [];
      if (Array.isArray(response)) {
        newMessages = response;
      } else if (response.data && Array.isArray(response.data)) {
        newMessages = response.data;
      } else if (response.messages && Array.isArray(response.messages)) {
        newMessages = response.messages;
      }

      if (append) {
        setMessages(prev => [...newMessages.reverse(), ...prev]);
      } else {
        setMessages(newMessages.reverse());
      }

      setHasMore(newMessages.length === pageSize);
      setPage(pageNum);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to load messages'));
      console.error('Error loading messages:', err);
    } finally {
      setIsLoading(false);
    }
  }, [chatId, pageSize]);

  // Send message
  const sendMessage = useCallback(async (text: string, replyToId?: string) => {
    try {
      setError(null);

      // Optimistic update
      const tempMessage: ChatMessage = {
        id: `temp_${Date.now()}`,
        chatId,
        userId: 'current_user', // Will be replaced by actual user ID
        text,
        createdAt: new Date().toISOString(),
        isRead: false,
        deliveryStatus: 'sending',
      };

      setMessages(prev => [...prev, tempMessage]);

      // Send via Socket.IO or API
      try {
        if (socketService.isChatConnected()) {
          socketService.sendMessage(chatId, text, replyToId);
        } else {
          await chatAPI.sendMessage(chatId, text, replyToId);
        }
      } catch (socketError) {
        // If socket fails, fallback to API
        console.warn('[useChat] Socket send failed, using API fallback:', socketError);
        await chatAPI.sendMessage(chatId, text, replyToId);
      }

      // Update status to sent
      setMessages(prev => prev.map(msg => 
        msg.id === tempMessage.id 
          ? { ...msg, deliveryStatus: 'sent' }
          : msg
      ));
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to send message'));
      // Remove failed message
      setMessages(prev => prev.filter(msg => msg.id !== `temp_${Date.now()}`));
      throw err;
    }
  }, [chatId, socketService]);

  // Mark message as read
  const markAsRead = useCallback(async (messageId: string) => {
    try {
      setMessages(prev => prev.map(msg => 
        msg.id === messageId 
          ? { ...msg, isRead: true, deliveryStatus: 'read' }
          : msg
      ));

      if (socketService.isChatConnected()) {
        socketService.markMessageAsRead(chatId, messageId);
      } else {
        await chatAPI.markMessageAsRead(chatId, messageId);
      }
    } catch (err) {
      console.error('Error marking message as read:', err);
    }
  }, [chatId, socketService]);

  // Load more messages
  const loadMore = useCallback(async () => {
    if (!hasMore || isLoading) return;
    await loadMessages(page + 1, true);
  }, [page, hasMore, isLoading, loadMessages]);

  // Refresh messages
  const refresh = useCallback(async () => {
    setPage(1);
    setHasMore(true);
    await loadMessages(1, false);
  }, [loadMessages]);

  // Start typing
  const startTyping = useCallback(() => {
    if (socketService.isChatConnected()) {
      socketService.startTyping(chatId);
    }

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Auto-stop after 3 seconds
    typingTimeoutRef.current = setTimeout(() => {
      stopTyping();
    }, 3000);
  }, [chatId, socketService]);

  // Stop typing
  const stopTyping = useCallback(() => {
    if (socketService.isChatConnected()) {
      socketService.stopTyping(chatId);
    }
    setIsTyping(false);
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
  }, [chatId, socketService]);

  // Setup Socket.IO listeners
  useEffect(() => {
    if (!chatId) return;

    // Join chat room (only if socket is connected)
    if (socketService.isChatConnected()) {
      socketService.joinChat(chatId);
    }

    // Listen for new messages
    const handleNewMessage = (messageData: any) => {
      if (messageData.chatId === chatId || messageData.chat_id === chatId) {
        const message: ChatMessage = {
          id: messageData.id,
          chatId,
          userId: messageData.userId || messageData.user?.id,
          user: messageData.user,
          text: messageData.text || messageData.content,
          createdAt: messageData.createdAt || messageData.created_at || new Date().toISOString(),
          isRead: messageData.isRead || false,
          deliveryStatus: 'delivered',
        };

        setMessages(prev => {
          // Avoid duplicates
          if (prev.find(m => m.id === message.id)) {
            return prev;
          }
          return [...prev, message];
        });
      }
    };

    // Listen for typing indicators
    const handleTyping = (data: any) => {
      if ((data.chatId === chatId || data.chat_id === chatId) && data.userId) {
        setIsTyping(true);
        setTimeout(() => setIsTyping(false), 3000);
      }
    };

    // Listen for read receipts
    const handleMessageRead = (data: any) => {
      if ((data.chatId === chatId || data.chat_id === chatId) && data.messageId) {
        setMessages(prev => prev.map(msg => 
          msg.id === data.messageId 
            ? { ...msg, isRead: true, deliveryStatus: 'read' }
            : msg
        ));
      }
    };

    socketService.on(SocketEvent.NEW_MESSAGE, handleNewMessage);
    socketService.on(SocketEvent.USER_TYPING, handleTyping);
    socketService.on(SocketEvent.MESSAGE_READ, handleMessageRead);

    // Load initial messages
    if (autoLoad) {
      loadMessages(1, false);
    }

    return () => {
      // Only leave if connected
      if (socketService.isChatConnected()) {
        socketService.leaveChat(chatId);
      }
      socketService.off(SocketEvent.NEW_MESSAGE, handleNewMessage);
      socketService.off(SocketEvent.USER_TYPING, handleTyping);
      socketService.off(SocketEvent.MESSAGE_READ, handleMessageRead);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [chatId, autoLoad, loadMessages, socketService]);

  return {
    messages,
    isLoading,
    isTyping,
    sendMessage,
    markAsRead,
    loadMore,
    refresh,
    startTyping,
    stopTyping,
    error,
  };
}

