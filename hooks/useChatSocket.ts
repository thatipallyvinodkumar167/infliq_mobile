import { useCallback, useEffect, useRef, useState } from 'react';
import SocketService, { ConnectionState, SocketEvent } from '../services/socketService';
import { appStore } from '../store';

export interface IncomingSocketMessage {
  id: string;
  chatId: string;
  senderId: string;
  text: string;
  timestamp: string;
}

export function useChatSocket(chatId: string, _peerName: string) {
  const socketRef = useRef(SocketService.getInstance());
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    socketRef.current.getConnectionState(),
  );
  const [peerTyping, setPeerTyping] = useState(false);
  const [lastIncoming, setLastIncoming] = useState<IncomingSocketMessage | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const socket = socketRef.current;
    let mounted = true;

    const init = async () => {
      try {
        if (socket.getConnectionState() !== ConnectionState.CONNECTED) {
          await socket.initialize();
        }
        if (mounted && chatId) {
          socket.joinChat(chatId);
          const state = socket.getConnectionState();
          setConnectionState(state);
          appStore.getState().setSocketConnected(state === ConnectionState.CONNECTED);
          appStore.getState().clearUnreadChat(chatId);
        }
      } catch {
        // Keep frontend mock fallback active if server is unreachable
      }
    };

    init();

    const unsubState = socket.on(SocketEvent.CONNECTION_STATE_CHANGE, (state: ConnectionState) => {
      if (mounted) {
        setConnectionState(state);
        appStore.getState().setSocketConnected(state === ConnectionState.CONNECTED);
      }
    });

    const unsubNewMsg = socket.on(SocketEvent.NEW_MESSAGE, (data: any) => {
      if (!mounted) return;
      if (data?.chatId && chatId && data.chatId !== chatId) return;
      setLastIncoming({
        id: data?.id || `sock-${Date.now()}`,
        chatId: data?.chatId || chatId,
        senderId: data?.senderId || 'peer',
        text: data?.text || data?.message || '',
        timestamp: data?.timestamp || new Date().toISOString(),
      });
    });

    const unsubTypingStart = socket.on(SocketEvent.USER_TYPING, (data: any) => {
      if (!mounted) return;
      if (data?.chatId && chatId && data.chatId !== chatId) return;
      setPeerTyping(true);
    });

    const unsubTypingStop = socket.on(SocketEvent.USER_STOPPED_TYPING, (data: any) => {
      if (!mounted) return;
      if (data?.chatId && chatId && data.chatId !== chatId) return;
      setPeerTyping(false);
    });

    return () => {
      mounted = false;
      unsubState();
      unsubNewMsg();
      unsubTypingStart();
      unsubTypingStop();
      if (chatId) socket.leaveChat(chatId);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, [chatId]);

  const emitTyping = useCallback(
    (isTyping: boolean) => {
      const socket = socketRef.current;
      if (!chatId || socket.getConnectionState() !== ConnectionState.CONNECTED) return;
      if (isTyping) {
        socket.startTyping(chatId);
        if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
        typingTimerRef.current = setTimeout(() => {
          socket.stopTyping(chatId);
        }, 1500);
      } else {
        socket.stopTyping(chatId);
      }
    },
    [chatId],
  );

  const sendSocketMessage = useCallback(
    (text: string) => {
      const socket = socketRef.current;
      if (socket.getConnectionState() === ConnectionState.CONNECTED) {
        socket.sendMessage(chatId, text);
      }
    },
    [chatId],
  );

  const isLiveSocket = connectionState === ConnectionState.CONNECTED;

  return {
    connectionState,
    isLiveSocket,
    peerTyping,
    lastIncoming,
    emitTyping,
    sendSocketMessage,
  };
}
