import { withDeadline } from './http';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { io, type Socket } from 'socket.io-client';
import { refreshAccessToken } from './auth/sessionManager';

export type RealtimeProfile = { id: string; username: string; name: string; avatar: string | null; isVerified: boolean };

export type RealtimeMessage = {
  id: string;
  conversationId: string;
  seq: number;
  senderId: string;
  clientMessageId: string;
  kind: 'text' | 'image' | 'video' | 'audio' | 'system' | 'call';
  body: string | null;
  media: { key: string; mime: string; url: string; width?: number; height?: number; durationMs?: number } | null;
  call: { callId?: string; media?: string; endReason?: string; durationS?: number; callerId?: string } | null;
  createdAt: string;
  deletedAt: string | null;
};

export type RealtimeConversation = {
  id: string;
  peer: RealtimeProfile | null;
  lastSeq: number;
  lastMessage: RealtimeMessage | null;
  lastMessageAt: string | null;
  unreadCount: number;
  myReadSeq: number;
  peerReadSeq: number;
  peerDeliveredSeq: number;
  mutedUntil: string | null;
};

export type RealtimeCallRecord = {
  callId: string;
  conversationId: string;
  media: 'audio' | 'video';
  direction: 'incoming' | 'outgoing';
  state: string;
  endReason: string | null;
  missed: boolean;
  createdAt: string;
  connectedAt: string | null;
  durationS: number;
  peer: RealtimeProfile;
};

export type ReportReason = 'spam' | 'harassment' | 'hate' | 'nudity' | 'violence' | 'scam' | 'self_harm' | 'other';

export type OutboxItem = {
  clientMessageId: string;
  conversationId: string;
  kind: 'text' | 'image' | 'video' | 'audio';
  body?: string;
  media?: { key: string; width?: number; height?: number; durationMs?: number };
  createdAt: string;
};

type Listener = (data: any) => void;

function readDevHost(value: string | undefined): string | null {
  if (!value) return null;
  const host = value.replace(/^[a-z]+:\/\//, '').split('/')[0]?.split(':')[0];
  return host || null;
}

export function realtimeBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_REALTIME_URL) return process.env.EXPO_PUBLIC_REALTIME_URL.replace(/\/$/, '');
  const expoGoHost = (Constants.expoGoConfig as { debuggerHost?: string } | null)?.debuggerHost;
  const host = readDevHost(expoGoHost) || readDevHost(Constants.expoConfig?.hostUri) || readDevHost(Constants.platform?.hostUri) || '127.0.0.1';
  return `http://${host}:3005`;
}

export async function getDeviceId(): Promise<string> {
  const existing = await SecureStore.getItemAsync('deviceId');
  if (existing && /^[A-Za-z0-9._:-]{8,128}$/.test(existing)) return existing;
  const created = `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  await SecureStore.setItemAsync('deviceId', created);
  return created;
}

async function authHeaders(): Promise<Record<string, string>> {
  const token = await SecureStore.getItemAsync('accessToken');
  const deviceId = await getDeviceId();
  return {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-Device-Id': deviceId,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export class RealtimeError extends Error {
  constructor(readonly code: string, message: string, readonly status: number) {
    super(message);
  }
}

export function realtimeRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  return withDeadline((signal) => performRealtimeRequest<T>(path, { ...options, signal }), options.method);
}

async function performRealtimeRequest<T>(path: string, options: RequestInit): Promise<T> {
  const response = await fetch(`${realtimeBaseUrl()}${path}`, {
    ...options,
    headers: { ...(await authHeaders()), ...(options.headers as Record<string, string> | undefined) },
  });
  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new RealtimeError(body?.error?.code || 'INTERNAL', body?.error?.message || 'Request failed', response.status);
  }
  return body as T;
}

const OUTBOX_KEY = 'infliq_msg_outbox';

export async function readOutbox(): Promise<OutboxItem[]> {
  const raw = await AsyncStorage.getItem(OUTBOX_KEY);
  return raw ? JSON.parse(raw) : [];
}

export async function enqueueOutbox(item: OutboxItem): Promise<void> {
  const items = await readOutbox();
  if (items.some((existing) => existing.clientMessageId === item.clientMessageId)) return;
  items.push(item);
  await AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify(items));
}

export async function dropOutbox(clientMessageId: string): Promise<void> {
  const items = (await readOutbox()).filter((item) => item.clientMessageId !== clientMessageId);
  await AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify(items));
}

class RealtimeConnection {
  private socket: Socket | null = null;
  private listeners = new Map<string, Set<Listener>>();
  private userId: string | null = null;

  on(event: string, listener: Listener): () => void {
    const set = this.listeners.get(event) ?? new Set();
    set.add(listener);
    this.listeners.set(event, set);
    return () => set.delete(listener);
  }

  private emitLocal(event: string, data: unknown) {
    this.listeners.get(event)?.forEach((listener) => listener(data));
  }

  isConnected() {
    return !!this.socket?.connected;
  }

  waitUntilConnected(timeoutMs = 10000): Promise<boolean> {
    if (this.socket?.connected) return Promise.resolve(true);
    return new Promise((resolve) => {
      const off = this.on('connection', (data) => {
        if (!data?.connected) return;
        clearTimeout(timer);
        off();
        resolve(true);
      });
      const timer = setTimeout(() => {
        off();
        resolve(!!this.socket?.connected);
      }, timeoutMs);
    });
  }

  getUserId() {
    return this.userId;
  }

  async connect(userId: string) {
    const token = await SecureStore.getItemAsync('accessToken');
    if (!token || token.startsWith('mock-token-')) return;
    if (this.socket && this.userId === userId) return;
    this.disconnect();
    this.userId = userId;
    const deviceId = await getDeviceId();
    const socket = io(realtimeBaseUrl(), {
      auth: { token, deviceId },
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    });
    this.socket = socket;
    socket.on('connect', () => {
      this.emitLocal('connection', { connected: true });
      this.flushOutbox().catch(() => {});
      this.sync().catch(() => {});
    });
    socket.on('disconnect', () => this.emitLocal('connection', { connected: false }));
    socket.on('connect_error', (error) => this.emitLocal('connection', { connected: false, error: error.message }));
    for (const event of ['msg:new', 'msg:receipt', 'msg:deleted', 'typing', 'presence', 'conversation:hidden', 'conversation:muted', 'call:incoming', 'call:ringing', 'call:accepted', 'call:answered-elsewhere', 'call:connected', 'call:ended', 'call:signal', 'call:peer-reconnecting', 'call:peer-reconnected', 'call:resume', 'post:like', 'engagement:like', 'notification:new', 'notification', 'session:expired', 'session:throttled']) {
      socket.on(event, (data) => this.emitLocal(event, data));
    }
    socket.on('session:expired', () => this.refreshSession().catch(() => this.disconnect()));
  }

  disconnect() {
    this.socket?.removeAllListeners();
    this.socket?.disconnect();
    this.socket = null;
    this.userId = null;
  }

  private ack(event: string, payload: unknown): Promise<any> {
    const socket = this.socket;
    if (!socket?.connected) return Promise.reject(new RealtimeError('UNAVAILABLE', 'Not connected', 0));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new RealtimeError('UNAVAILABLE', 'No response from server', 0)), 8000);
      socket.emit(event, payload, (response: any) => {
        clearTimeout(timer);
        if (response?.ok) resolve(response.data);
        else reject(new RealtimeError(response?.error?.code || 'INTERNAL', response?.error?.message || 'Request failed', 0));
      });
    });
  }

  async send(item: Omit<OutboxItem, 'createdAt'>): Promise<{ message: RealtimeMessage; duplicate: boolean } | null> {
    const stored: OutboxItem = { ...item, createdAt: new Date().toISOString() };
    await enqueueOutbox(stored);
    if (!this.socket?.connected) return null;
    try {
      const result = await this.ack('msg:send', item);
      await dropOutbox(item.clientMessageId);
      return result;
    } catch (error) {
      if (error instanceof RealtimeError && ['VALIDATION', 'BLOCKED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT'].includes(error.code)) {
        await dropOutbox(item.clientMessageId);
      }
      throw error;
    }
  }

  private async flushOutbox() {
    for (const item of await readOutbox()) {
      try {
        await this.ack('msg:send', { clientMessageId: item.clientMessageId, conversationId: item.conversationId, kind: item.kind, body: item.body, media: item.media });
        await dropOutbox(item.clientMessageId);
        this.emitLocal('outbox:sent', item);
      } catch (error) {
        if (error instanceof RealtimeError && error.code !== 'UNAVAILABLE' && error.code !== 'RATE_LIMITED') await dropOutbox(item.clientMessageId);
      }
    }
  }

  private async sync() {
    const raw = await AsyncStorage.getItem('infliq_msg_cursors');
    const cursors = raw ? JSON.parse(raw) : {};
    const result = await this.ack('sync', { cursors, limit: 100 }).catch(() => null);
    if (result) this.emitLocal('sync', result);
  }

  async rememberCursor(conversationId: string, seq: number) {
    const raw = await AsyncStorage.getItem('infliq_msg_cursors');
    const cursors = raw ? JSON.parse(raw) : {};
    cursors[conversationId] = Math.max(cursors[conversationId] ?? 0, seq);
    await AsyncStorage.setItem('infliq_msg_cursors', JSON.stringify(cursors));
  }

  receipt(kind: 'delivered' | 'read', conversationId: string, upToSeq: number) {
    return this.ack(kind === 'read' ? 'msg:read' : 'msg:delivered', { conversationId, upToSeq }).catch(() =>
      realtimeRequest(`/api/conversations/${conversationId}/${kind}`, { method: 'POST', body: JSON.stringify({ upToSeq }) }));
  }

  typing(conversationId: string, active: boolean) {
    this.socket?.emit('typing', { conversationId, active }, () => {});
  }

  watchPresence(userIds: string[]) {
    return this.ack('presence:watch', { userIds }).catch(() => null);
  }

  call(event: string, payload: unknown) {
    return this.ack(event, payload);
  }

  syncAccessToken(token: string) {
    if (!this.socket || !token) return Promise.resolve();
    return this.ack('auth:refresh', { token }).catch(() => {});
  }

  private async refreshSession() {
    if (!this.socket) return;
    const newToken = await refreshAccessToken();
    if (!newToken) return;
    await this.ack('auth:refresh', { token: newToken });
  }
}

export const realtime = new RealtimeConnection();

export const messagingAPI = {
  conversations: (cursor?: string) => realtimeRequest<{ items: RealtimeConversation[]; nextCursor: string | null }>(`/api/conversations?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`),
  conversation: (id: string) => realtimeRequest<RealtimeConversation>(`/api/conversations/${id}`),
  open: (userId: string) => realtimeRequest<RealtimeConversation>('/api/conversations', { method: 'POST', body: JSON.stringify({ userId }) }),
  messages: (id: string, query: { beforeSeq?: number; limit?: number } = {}) => {
    const params = new URLSearchParams({ limit: String(query.limit ?? 50) });
    if (query.beforeSeq) params.set('beforeSeq', String(query.beforeSeq));
    return realtimeRequest<{ items: RealtimeMessage[]; hasMore: boolean }>(`/api/conversations/${id}/messages?${params}`);
  },
  hide: (id: string) => realtimeRequest(`/api/conversations/${id}`, { method: 'DELETE' }),
  unsend: (messageId: string) => realtimeRequest(`/api/messages/${messageId}`, { method: 'DELETE' }),
  contacts: (q: string) => realtimeRequest<{ items: RealtimeProfile[] }>(`/api/contacts?q=${encodeURIComponent(q)}&limit=30`),
  uploadUrl: (conversationId: string, mime: string, size: number) => realtimeRequest<{ key: string; uploadUrl: string; headers: Record<string, string> }>('/api/chat-media/upload-url', { method: 'POST', body: JSON.stringify({ conversationId, mime, size }) }),
  registerDevice: (body: Record<string, unknown>) => realtimeRequest('/api/devices', { method: 'POST', body: JSON.stringify(body) }),
  revokeDevice: () => realtimeRequest('/api/devices/current', { method: 'DELETE' }),
  turn: () => realtimeRequest<{ iceServers: Array<{ urls: string[]; username?: string; credential?: string }> }>('/api/turn-credentials'),
  calls: (cursor?: string) => realtimeRequest<{ items: RealtimeCallRecord[]; nextCursor: string | null }>(`/api/calls?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`),
  mute: (id: string, mutedUntil: string | null) => realtimeRequest(`/api/conversations/${id}/mute`, { method: 'PUT', body: JSON.stringify({ mutedUntil }) }),
  block: (userId: string) => realtimeRequest('/api/blocks', { method: 'POST', body: JSON.stringify({ userId }) }),
  unblock: (userId: string) => realtimeRequest(`/api/blocks/${userId}`, { method: 'DELETE' }),
  blocks: () => realtimeRequest<{ items: Array<RealtimeProfile & { blockedAt: string }> }>('/api/blocks'),
  report: (targetType: 'user' | 'message' | 'call', targetId: string, reason: ReportReason) =>
    realtimeRequest('/api/reports', { method: 'POST', body: JSON.stringify({ targetType, targetId, reason }) }),
  devLogin: async (username: string) => {
    const response = await fetch(`${realtimeBaseUrl()}/api/dev/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username }),
    });
    const data = await response.json();
    if (!response.ok) throw new RealtimeError(data?.error?.code || 'INTERNAL', data?.error?.message || 'Dev login failed', response.status);
    const user = { ...data.user, email: `${data.user.username}@dev.infliq.invalid`, avatar: data.user.avatar || '' };
    await SecureStore.setItemAsync('accessToken', data.accessToken);
    await SecureStore.setItemAsync('userId', user.id);
    await AsyncStorage.setItem('auth_token', data.accessToken);
    await AsyncStorage.setItem('user_data', JSON.stringify(user));
    return user;
  },
};

export function newClientMessageId(): string {
  const bytes = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function messagePreview(message: RealtimeMessage | null): string {
  if (!message) return '';
  if (message.deletedAt) return 'This message was deleted';
  if (message.kind === 'image') return 'Photo';
  if (message.kind === 'video') return 'Video';
  if (message.kind === 'audio') return 'Voice message';
  if (message.kind === 'call') {
    const missed = ['missed', 'cancelled', 'busy'].includes(message.call?.endReason || '');
    return missed ? 'Missed call' : message.call?.media === 'video' ? 'Video call' : 'Voice call';
  }
  return message.body || '';
}
