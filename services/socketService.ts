import { io, Socket } from 'socket.io-client';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';

// Simple EventEmitter implementation for React Native
class EventEmitter {
  private events: Map<string, Array<(...args: any[]) => void>> = new Map();

  on(event: string, listener: (...args: any[]) => void): (() => void) {
    if (!this.events.has(event)) {
      this.events.set(event, []);
    }
    this.events.get(event)!.push(listener);
    
    // Return unsubscribe function
    return () => {
      this.off(event, listener);
    };
  }

  off(event: string, listener?: (...args: any[]) => void): void {
    if (!this.events.has(event)) {
      return;
    }
    
    if (listener) {
      const listeners = this.events.get(event);
      if (listeners) {
        const index = listeners.indexOf(listener);
        if (index > -1) {
          listeners.splice(index, 1);
        }
        // Clean up empty arrays
        if (listeners.length === 0) {
          this.events.delete(event);
        }
      }
    } else {
      // Remove all listeners for this event
      this.events.delete(event);
    }
  }

  emit(event: string, ...args: any[]): void {
    if (!this.events.has(event)) {
      return;
    }
    
    const listeners = this.events.get(event);
    if (!listeners) {
      return;
    }
    
    // Create a copy to avoid issues if listeners are modified during iteration
    const listenersCopy = [...listeners];
    listenersCopy.forEach(listener => {
      try {
        listener(...args);
      } catch (error) {
        console.error(`[EventEmitter] Error in listener for event "${event}":`, error);
      }
    });
  }

  removeAllListeners(event?: string): void {
    if (event) {
      this.events.delete(event);
    } else {
      this.events.clear();
    }
  }
}

export enum SocketEvent {
  // Connection events
  CONNECT = 'connect',
  DISCONNECT = 'disconnect',
  CONNECT_ERROR = 'connect_error',
  RECONNECT = 'reconnect',
  RECONNECT_ATTEMPT = 'reconnect_attempt',
  RECONNECT_ERROR = 'reconnect_error',
  RECONNECT_FAILED = 'reconnect_failed',
  
  // Chat events
  NEW_MESSAGE = 'new_message',
  MESSAGE_SENT = 'message:sent',
  MESSAGE_RECEIVED = 'message:received',
  MESSAGE_READ = 'message:read',
  TYPING_START = 'typing:start',
  TYPING_STOP = 'typing:stop',
  USER_TYPING = 'user_typing',
  USER_STOPPED_TYPING = 'user_stopped_typing',
  
  // Call events
  CALL_INCOMING = 'call:incoming',
  CALL_INITIATED = 'call:initiated',
  CALL_ACCEPTED = 'call:accepted',
  CALL_REJECTED = 'call:rejected',
  CALL_ENDED = 'call:ended',
  CALL_OFFER = 'call:offer',
  CALL_ANSWER = 'call:answer',
  ICE_CANDIDATE = 'ice:candidate',
  MEDIA_TOGGLE = 'media:toggle',
  CALL_ERROR = 'call:error',
  SIGNALING_CONNECTED = 'signaling:connected',
  
  // User events
  USER_ONLINE = 'user:online',
  USER_OFFLINE = 'user:offline',
  USER_STATUS_CHANGED = 'user_status_changed',
}

export enum ConnectionState {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  RECONNECTING = 'reconnecting',
  ERROR = 'error',
}

interface SocketConfig {
  chatServiceUrl?: string;
  signalingServiceUrl?: string;
  reconnectAttempts?: number;
  reconnectDelay?: number;
  timeout?: number;
}

function readDevHost(value: string | undefined): string | null {
  if (!value) return null;
  const host = value.replace(/^[a-z]+:\/\//, '').split('/')[0]?.split(':')[0];
  return host || null;
}

// Use the same machine Expo Go is already reaching, instead of a stale LAN address.
function getDevServerHost(): string {
  const expoGoHost = (Constants.expoGoConfig as { debuggerHost?: string } | null)?.debuggerHost;
  return (
    readDevHost(expoGoHost) ||
    readDevHost(Constants.expoConfig?.hostUri) ||
    readDevHost(Constants.platform?.hostUri) ||
    '127.0.0.1'
  );
}

function defaultServiceUrl(envUrl: string | undefined, port: number): string {
  if (envUrl) return envUrl;
  return `http://${getDevServerHost()}:${port}`;
}

class SocketService extends EventEmitter {
  private static instance: SocketService;
  private chatSocket: Socket | null = null;
  private signalingSocket: Socket | null = null;
  private connectionState: ConnectionState = ConnectionState.DISCONNECTED;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private config: SocketConfig = {};
  private userId: string | null = null;
  private isInitialized: boolean = false;
  private isInitializing: boolean = false;

  private constructor() {
    super();
  }

  public static getInstance(): SocketService {
    if (!SocketService.instance) {
      SocketService.instance = new SocketService();
    }
    return SocketService.instance;
  }

  /**
   * Initialize socket connections
   */
  public async initialize(config: SocketConfig = {}): Promise<void> {
    // Prevent multiple simultaneous initializations
    if (this.isInitialized) {
      console.log('[SocketService] Already initialized, skipping...');
      return;
    }

    if (this.isInitializing) {
      console.log('[SocketService] Already initializing, skipping...');
      return;
    }

    this.isInitializing = true;

    try {
      // Get service URLs from environment or use defaults
      const hasEnvSockets = Boolean(
        config.chatServiceUrl ||
          config.signalingServiceUrl ||
          process.env.EXPO_PUBLIC_CHAT_SERVICE_URL ||
          process.env.EXPO_PUBLIC_SIGNALING_SERVICE_URL,
      );
      const defaultChatUrl = defaultServiceUrl(process.env.EXPO_PUBLIC_CHAT_SERVICE_URL, 3005);
      const defaultSignalingUrl = defaultServiceUrl(process.env.EXPO_PUBLIC_SIGNALING_SERVICE_URL, 3017);

      if (!hasEnvSockets) {
        this.isInitializing = false;
        this.setConnectionState(ConnectionState.DISCONNECTED);
        return;
      }

      this.config = {
        chatServiceUrl: config.chatServiceUrl || defaultChatUrl,
        signalingServiceUrl: config.signalingServiceUrl || defaultSignalingUrl,
        reconnectAttempts: config.reconnectAttempts || 5,
        reconnectDelay: config.reconnectDelay || 1000,
        timeout: config.timeout || 20000,
      };

      console.log('[SocketService] Initializing with:', {
        chatServiceUrl: this.config.chatServiceUrl,
        signalingServiceUrl: this.config.signalingServiceUrl,
      });

      this.maxReconnectAttempts = this.config.reconnectAttempts || 5;
      this.reconnectDelay = this.config.reconnectDelay || 1000;

      // Try to get token and userId from SecureStore first, then fallback to AsyncStorage
      let token = await SecureStore.getItemAsync('accessToken');
      let userId = await SecureStore.getItemAsync('userId');

      // Fallback to AsyncStorage if not in SecureStore
      if (!token) {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        token = await AsyncStorage.getItem('auth_token');
      }

      if (!userId) {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        const userData = await AsyncStorage.getItem('user_data');
        if (userData) {
          try {
            const user = JSON.parse(userData);
            userId = user.id || user.userId;
          } catch (e) {
            console.error('[SocketService] Error parsing user data:', e);
          }
        }
      }

      // If still no token or userId, skip initialization gracefully
      if (!token || !userId) {
        console.log('[SocketService] Authentication required. Skipping Socket.IO initialization.');
        return;
      }

      this.userId = userId;

      // Initialize chat socket
      await this.initializeChatSocket(token);
      
      // Initialize signaling socket
      await this.initializeSignalingSocket(token);

      this.isInitialized = true;
      console.log('[SocketService] Initialized successfully');
    } catch (error) {
      console.error('[SocketService] Error initializing sockets:', error);
      // Don't throw - allow app to continue without Socket.IO
    } finally {
      this.isInitializing = false;
    }
  }

  /**
   * Initialize chat socket connection
   */
  private async initializeChatSocket(token: string): Promise<void> {
    try {
      // Clean up existing socket if any
      if (this.chatSocket) {
        try {
          this.chatSocket.removeAllListeners();
          this.chatSocket.disconnect();
        } catch (e) {
          console.warn('[SocketService] Error cleaning up existing chat socket:', e);
        }
        this.chatSocket = null;
      }

      if (!this.config.chatServiceUrl) {
        console.error('[SocketService] Chat service URL not configured');
        this.setConnectionState(ConnectionState.ERROR);
        return; // Don't throw, just return
      }

      this.setConnectionState(ConnectionState.CONNECTING);

      this.chatSocket = io(this.config.chatServiceUrl, {
        // React Native's WebSocket transport fails against these servers.
        // HTTP polling is the handshake that actually connects.
        transports: ['polling'],
        upgrade: false,
        reconnection: true,
        reconnectionAttempts: this.maxReconnectAttempts,
        reconnectionDelay: this.reconnectDelay,
        reconnectionDelayMax: 5000,
        timeout: this.config.timeout || 10000,
        auth: {
          token,
        },
        query: {
          userId: this.userId || '',
        },
        forceNew: true,
        autoConnect: true,
      });

      this.setupChatSocketListeners();
    } catch (error) {
      console.error('[SocketService] Error initializing chat socket:', error);
      this.setConnectionState(ConnectionState.ERROR);
      // Don't throw - allow app to continue
    }
  }

  /**
   * Initialize signaling socket connection
   */
  private async initializeSignalingSocket(token: string): Promise<void> {
    try {
      // Clean up existing socket if any
      if (this.signalingSocket) {
        try {
          this.signalingSocket.removeAllListeners();
          this.signalingSocket.disconnect();
        } catch (e) {
          console.warn('[SocketService] Error cleaning up existing signaling socket:', e);
        }
        this.signalingSocket = null;
      }

      if (!this.config.signalingServiceUrl) {
        console.error('[SocketService] Signaling service URL not configured');
        this.setConnectionState(ConnectionState.ERROR);
        return; // Don't throw, just return
      }

      this.signalingSocket = io(this.config.signalingServiceUrl, {
        transports: ['polling'],
        upgrade: false,
        reconnection: true,
        reconnectionAttempts: this.maxReconnectAttempts,
        reconnectionDelay: this.reconnectDelay,
        reconnectionDelayMax: 5000,
        timeout: this.config.timeout || 10000,
        auth: {
          token,
        },
        query: {
          userId: this.userId || '',
        },
        forceNew: true,
        autoConnect: true,
      });

      this.setupSignalingSocketListeners();
    } catch (error) {
      console.error('[SocketService] Error initializing signaling socket:', error);
      this.setConnectionState(ConnectionState.ERROR);
      // Don't throw - allow app to continue
    }
  }

  /**
   * Setup chat socket event listeners
   */
  private setupChatSocketListeners(): void {
    if (!this.chatSocket) return;

    // Connection events
    this.chatSocket.on('connect', () => {
      console.log('[SocketService] Chat socket connected');
      this.setConnectionState(ConnectionState.CONNECTED);
      this.reconnectAttempts = 0; // Reset on successful connection
      this.emit(SocketEvent.CONNECT, { type: 'chat' });
    });

    this.chatSocket.on('disconnect', (reason) => {
      console.log('[SocketService] Chat socket disconnected:', reason);
      this.setConnectionState(ConnectionState.DISCONNECTED);
      this.emit(SocketEvent.DISCONNECT, { type: 'chat', reason });
    });

    this.chatSocket.on('connect_error', (error) => {
      console.warn(`[SocketService] Chat socket connection error: ${error?.message || 'connection failed'}`);
      this.setConnectionState(ConnectionState.ERROR);
      this.emit(SocketEvent.CONNECT_ERROR, { type: 'chat', error });
    });

    // Chat events
    this.chatSocket.on('new_message', (data) => {
      this.emit(SocketEvent.NEW_MESSAGE, data);
    });

    this.chatSocket.on('user_typing', (data) => {
      this.emit(SocketEvent.USER_TYPING, data);
    });

    this.chatSocket.on('user_stopped_typing', (data) => {
      this.emit(SocketEvent.USER_STOPPED_TYPING, data);
    });

    this.chatSocket.on('message_read', (data) => {
      this.emit(SocketEvent.MESSAGE_READ, data);
    });

    this.chatSocket.on('user_status_changed', (data) => {
      this.emit(SocketEvent.USER_STATUS_CHANGED, data);
    });

    this.chatSocket.on('chat_created', (data) => {
      this.emit('chat_created', data);
    });

    this.chatSocket.on('chat_updated', (data) => {
      this.emit('chat_updated', data);
    });

    this.chatSocket.on('chat_deleted', (data) => {
      this.emit('chat_deleted', data);
    });

    // Error handling
    this.chatSocket.on('error', (error) => {
      console.error('[SocketService] Chat socket error:', error);
      this.emit('error', { type: 'chat', error });
    });
  }

  /**
   * Setup signaling socket event listeners
   */
  private setupSignalingSocketListeners(): void {
    if (!this.signalingSocket) return;

    // Connection events
    this.signalingSocket.on('connect', () => {
      console.log('[SocketService] Signaling socket connected');
      this.reconnectAttempts = 0; // Reset on successful connection
      this.emit(SocketEvent.CONNECT, { type: 'signaling' });
    });

    this.signalingSocket.on('disconnect', (reason) => {
      console.log('[SocketService] Signaling socket disconnected:', reason);
      this.emit(SocketEvent.DISCONNECT, { type: 'signaling', reason });
    });

    this.signalingSocket.on('connect_error', (error) => {
      console.warn(`[SocketService] Signaling socket connection error: ${error?.message || 'connection failed'}`);
      this.emit(SocketEvent.CONNECT_ERROR, { type: 'signaling', error });
    });

    // Signaling events
    this.signalingSocket.on('signaling:connected', (data) => {
      this.emit(SocketEvent.SIGNALING_CONNECTED, data);
    });

    this.signalingSocket.on('call:incoming', (data) => {
      this.emit(SocketEvent.CALL_INCOMING, data);
    });

    this.signalingSocket.on('call:initiated', (data) => {
      this.emit(SocketEvent.CALL_INITIATED, data);
    });

    this.signalingSocket.on('call:accepted', (data) => {
      this.emit(SocketEvent.CALL_ACCEPTED, data);
    });

    this.signalingSocket.on('call:rejected', (data) => {
      this.emit(SocketEvent.CALL_REJECTED, data);
    });

    this.signalingSocket.on('call:ended', (data) => {
      this.emit(SocketEvent.CALL_ENDED, data);
    });

    this.signalingSocket.on('call:offer', (data) => {
      this.emit(SocketEvent.CALL_OFFER, data);
    });

    this.signalingSocket.on('call:answer', (data) => {
      this.emit(SocketEvent.CALL_ANSWER, data);
    });

    this.signalingSocket.on('ice:candidate', (data) => {
      this.emit(SocketEvent.ICE_CANDIDATE, data);
    });

    this.signalingSocket.on('media:toggle', (data) => {
      this.emit(SocketEvent.MEDIA_TOGGLE, data);
    });

    this.signalingSocket.on('call:error', (data) => {
      this.emit(SocketEvent.CALL_ERROR, data);
    });

    // Error handling
    this.signalingSocket.on('error', (error) => {
      console.error('[SocketService] Signaling socket error:', error);
      this.emit('error', { type: 'signaling', error });
    });
  }

  /**
   * Join a chat room
   */
  public joinChat(chatId: string): void {
    if (!this.chatSocket?.connected) {
      console.warn('[SocketService] Cannot join chat - socket not connected');
      return;
    }
    
    try {
      this.chatSocket.emit('join_chat', chatId);
      console.log(`[SocketService] Joined chat: ${chatId}`);
    } catch (error) {
      console.error('[SocketService] Error joining chat:', error);
      // Don't throw - allow app to continue
    }
  }

  /**
   * Leave a chat room
   */
  public leaveChat(chatId: string): void {
    if (!this.chatSocket?.connected) {
      console.warn('[SocketService] Cannot leave chat - socket not connected');
      return;
    }
    
    try {
      this.chatSocket.emit('leave_chat', chatId);
      console.log(`[SocketService] Left chat: ${chatId}`);
    } catch (error) {
      console.error('[SocketService] Error leaving chat:', error);
      // Don't throw - allow app to continue
    }
  }

  /**
   * Send a message via socket
   */
  public sendMessage(chatId: string, text: string, replyToId?: string): void {
    if (!this.chatSocket?.connected) {
      console.warn('[SocketService] Cannot send message - socket not connected');
      return; // Don't throw, just return gracefully
    }
    
    try {
      this.chatSocket.emit('send_message', {
        chatId,
        text,
        replyToId,
      });
    } catch (error) {
      console.error('[SocketService] Error sending message:', error);
      // Don't throw - allow app to continue
    }
  }

  /**
   * Start typing indicator
   */
  public startTyping(chatId: string): void {
    if (!this.chatSocket?.connected) {
      return; // Silently fail if not connected
    }
    
    try {
      this.chatSocket.emit('typing_start', { chatId });
    } catch (error) {
      console.error('[SocketService] Error starting typing:', error);
      // Don't throw - allow app to continue
    }
  }

  /**
   * Stop typing indicator
   */
  public stopTyping(chatId: string): void {
    if (!this.chatSocket?.connected) {
      return; // Silently fail if not connected
    }
    
    try {
      this.chatSocket.emit('typing_stop', { chatId });
    } catch (error) {
      console.error('[SocketService] Error stopping typing:', error);
      // Don't throw - allow app to continue
    }
  }

  /**
   * Mark message as read
   */
  public markMessageAsRead(chatId: string, messageId: string): void {
    if (!this.chatSocket?.connected) {
      return; // Silently fail if not connected
    }
    
    try {
      this.chatSocket.emit('mark_read', { chatId, messageId });
    } catch (error) {
      console.error('[SocketService] Error marking message as read:', error);
      // Don't throw - allow app to continue
    }
  }

  /**
   * Emit call initiation
   */
  public initiateCall(data: {
    calleeId: string;
    type: 'audio' | 'video';
    roomId?: string;
  }): void {
    if (!this.signalingSocket?.connected) {
      console.warn('[SocketService] Cannot initiate call - signaling socket not connected');
      return; // Don't throw, just return gracefully
    }
    
    try {
      this.signalingSocket.emit('call:initiate', data);
    } catch (error) {
      console.error('[SocketService] Error initiating call:', error);
      // Don't throw - allow app to continue
    }
  }

  /**
   * Accept a call
   */
  public acceptCall(sessionId: string): void {
    if (!this.signalingSocket?.connected) {
      console.warn('[SocketService] Cannot accept call - signaling socket not connected');
      return; // Don't throw, just return gracefully
    }
    
    try {
      this.signalingSocket.emit('call:accept', { sessionId });
    } catch (error) {
      console.error('[SocketService] Error accepting call:', error);
      // Don't throw - allow app to continue
    }
  }

  /**
   * Reject a call
   */
  public rejectCall(sessionId: string, reason?: string): void {
    if (!this.signalingSocket?.connected) {
      console.warn('[SocketService] Cannot reject call - signaling socket not connected');
      return;
    }
    
    try {
      this.signalingSocket.emit('call:reject', { sessionId, reason });
    } catch (error) {
      console.error('[SocketService] Error rejecting call:', error);
      // Don't throw - allow app to continue
    }
  }

  /**
   * End a call
   */
  public endCall(sessionId: string, reason?: string): void {
    if (!this.signalingSocket?.connected) {
      console.warn('[SocketService] Cannot end call - signaling socket not connected');
      return;
    }
    
    try {
      this.signalingSocket.emit('call:end', { sessionId, reason });
    } catch (error) {
      console.error('[SocketService] Error ending call:', error);
      // Don't throw - allow app to continue
    }
  }

  /**
   * Send WebRTC offer
   */
  public sendOffer(sessionId: string, offer: RTCSessionDescriptionInit, roomId?: string): void {
    if (!this.signalingSocket?.connected) {
      console.warn('[SocketService] Cannot send offer - signaling socket not connected');
      return;
    }
    
    try {
      this.signalingSocket.emit('call:offer', { sessionId, offer, roomId });
    } catch (error) {
      console.error('[SocketService] Error sending offer:', error);
      // Don't throw - allow app to continue
    }
  }

  /**
   * Send WebRTC answer
   */
  public sendAnswer(sessionId: string, answer: RTCSessionDescriptionInit, roomId?: string): void {
    if (!this.signalingSocket?.connected) {
      console.warn('[SocketService] Cannot send answer - signaling socket not connected');
      return;
    }
    
    try {
      this.signalingSocket.emit('call:answer', { sessionId, answer, roomId });
    } catch (error) {
      console.error('[SocketService] Error sending answer:', error);
      // Don't throw - allow app to continue
    }
  }

  /**
   * Send ICE candidate
   */
  public sendIceCandidate(sessionId: string, candidate: RTCIceCandidateInit, roomId?: string): void {
    if (!this.signalingSocket?.connected) {
      console.warn('[SocketService] Cannot send ICE candidate - signaling socket not connected');
      return;
    }
    
    try {
      this.signalingSocket.emit('ice:candidate', { sessionId, candidate, roomId });
    } catch (error) {
      console.error('[SocketService] Error sending ICE candidate:', error);
      // Don't throw - allow app to continue
    }
  }

  /**
   * Toggle media (mute/unmute, video on/off)
   */
  public toggleMedia(sessionId: string, type: 'audio' | 'video', enabled: boolean, roomId?: string): void {
    if (!this.signalingSocket?.connected) {
      console.warn('[SocketService] Cannot toggle media - signaling socket not connected');
      return;
    }
    
    try {
      this.signalingSocket.emit('media:toggle', { sessionId, roomId, type, enabled });
    } catch (error) {
      console.error('[SocketService] Error toggling media:', error);
      // Don't throw - allow app to continue
    }
  }

  /**
   * Get connection state
   */
  public getConnectionState(): ConnectionState {
    return this.connectionState;
  }

  /**
   * Check if chat socket is connected
   */
  public isChatConnected(): boolean {
    return this.chatSocket?.connected || false;
  }

  /**
   * Check if signaling socket is connected
   */
  public isSignalingConnected(): boolean {
    return this.signalingSocket?.connected || false;
  }

  /**
   * Set connection state and emit event
   */
  private setConnectionState(state: ConnectionState): void {
    if (this.connectionState !== state) {
      this.connectionState = state;
      this.emit('connection_state_changed', state);
    }
  }

  /**
   * Disconnect all sockets
   */
  public disconnect(): void {
    try {
      if (this.chatSocket) {
        this.chatSocket.disconnect();
        this.chatSocket.removeAllListeners();
        this.chatSocket = null;
      }

      if (this.signalingSocket) {
        this.signalingSocket.disconnect();
        this.signalingSocket.removeAllListeners();
        this.signalingSocket = null;
      }

      this.setConnectionState(ConnectionState.DISCONNECTED);
      this.isInitialized = false;
      this.isInitializing = false;
      console.log('[SocketService] Disconnected all sockets');
    } catch (error) {
      console.error('[SocketService] Error during disconnect:', error);
      // Reset state even if disconnect fails
      this.isInitialized = false;
      this.isInitializing = false;
    }
  }

  /**
   * Reconnect all sockets
   */
  public async reconnect(): Promise<void> {
    this.disconnect();
    this.reconnectAttempts = 0;
    await this.initialize(this.config);
  }
}

export default SocketService;

