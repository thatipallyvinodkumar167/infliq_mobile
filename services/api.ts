import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { getValidAccessToken, refreshAccessToken, tokenStorage } from './auth/sessionManager';
import { busyWaitMs, httpError, plainNetworkError, withDeadline } from './http';
import type { LoginResponse, RegisterResponse } from '../types';
import { messagePreview, messagingAPI, newClientMessageId, realtime, type RealtimeMessage } from './realtimeClient';

function readDevHost(value: string | undefined): string | null {
  if (!value) return null;
  const host = value.replace(/^[a-z]+:\/\//, '').split('/')[0]?.split(':')[0];
  return host || null;
}

function devServerHost(): string {
  const expoGoHost = (Constants.expoGoConfig as { debuggerHost?: string } | null)?.debuggerHost;
  return (
    readDevHost(expoGoHost) ||
    readDevHost(Constants.expoConfig?.hostUri) ||
    readDevHost(Constants.platform?.hostUri) ||
    '127.0.0.1'
  );
}

// Base API configuration. Expo Go uses the same machine Metro is already reaching.
const CONFIGURED_API_URL = process.env.EXPO_PUBLIC_API_URL;
if (!CONFIGURED_API_URL && !__DEV__) {
  console.error('EXPO_PUBLIC_API_URL is required for release builds. Refusing to call localhost.');
}
const BASE_URL = CONFIGURED_API_URL || (__DEV__ ? `http://${devServerHost()}:3000/api` : '');
const SERVER_BASE_URL = BASE_URL.replace(/\/api\/?$/, '');

// Strict live API mode: no mock/fake fallbacks.

// Helper function to check if error is network-related
const isNetworkError = (error: any): boolean => {
  const message = String(error?.message || error || '');
  return /Can't reach INFLIQ|Network request failed|Failed to fetch|fetch failed|Could not connect|offline|timed out|aborted/i.test(message);
};

export function apiRoot(): string {
  return BASE_URL;
}

export function apiOrigin(): string {
  return SERVER_BASE_URL;
}

/** Some successful answers have no body at all. */
async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  return text ? JSON.parse(text) : {};
}

/** Reading is safe to repeat, so a dropped connection or a gateway hiccup gets a second and third try. */
async function fetchWithRetry(url: string, init: RequestInit): Promise<Response> {
  const isRead = !init.method || init.method === 'GET';
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, init);
      if (!isRead || attempt >= 2 || (response.status !== 502 && response.status !== 504)) return response;
    } catch (error) {
      if (!isRead || attempt >= 2 || init.signal?.aborted) throw error;
    }
    await new Promise<void>((r) => setTimeout(r, 400 * 2 ** attempt + Math.random() * 300));
  }
}

// API client class
class APIClient {
  private baseURL: string;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  private async getAuthHeaders(): Promise<Record<string, string>> {
    const token =
      (await getValidAccessToken()) ||
      (await SecureStore.getItemAsync('guestAccessToken'));
    const deviceId = await SecureStore.getItemAsync('deviceId');
    
    return {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(deviceId && { 'X-Device-ID': deviceId }),
    };
  }

  private request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    return withDeadline((signal) => this.performRequest<T>(endpoint, { ...options, signal }), options.method);
  }

  private async performRequest<T>(
    endpoint: string,
    options: RequestInit
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;
    const headers = await this.getAuthHeaders();

    const config: RequestInit = {
      ...options,
      headers: {
        ...headers,
        ...options.headers,
      },
    };

    try {
      const response = await fetchWithRetry(url, config);

      if (!response.ok) {
        // Handle token refresh for 401 errors. A 401 from /auth/* (e.g. wrong password) is final.
        if (response.status === 401 && !endpoint.startsWith('/auth/')) {
          const usedToken = headers.Authorization?.replace(/^Bearer\s+/i, '');
          const refreshed = await refreshAccessToken(usedToken);
          if (refreshed) {
            // Retry the request with new token
            const newHeaders = await this.getAuthHeaders();
            const retryConfig: RequestInit = {
              ...options,
              headers: {
                ...newHeaders,
                ...options.headers,
              },
            };
            const retryResponse = await fetch(url, retryConfig);
            if (!retryResponse.ok) {
              const errorData = await retryResponse.json().catch(() => ({}));
              const detail = Array.isArray(errorData.details)
                ? errorData.details.map((d: any) => d?.message || JSON.stringify(d)).join(', ')
                : errorData.details && typeof errorData.details === 'object'
                  ? JSON.stringify(errorData.details)
                  : '';
              throw httpError(
                retryResponse.status,
                (errorData.message || errorData.error || `HTTP ${retryResponse.status}: ${retryResponse.statusText}`) +
                  (detail ? ` (${detail})` : ''),
              );
            }
            return (await readBody(retryResponse)) as T;
          }
          throw httpError(401, 'HTTP 401: Session expired. Please log in again.');
        }

        // Handle 503 SERVICE_UNAVAILABLE with Retry-After on idempotent GET requests
        let activeResponse = response;
        if (activeResponse.status === 503 && (!options.method || options.method === 'GET')) {
          const waitMs = busyWaitMs(activeResponse.headers.get('Retry-After'));
          await new Promise<void>((r) => setTimeout(r, waitMs));
          const retryGetHeaders = await this.getAuthHeaders();
          const retryGet = await fetch(url, { ...options, headers: { ...retryGetHeaders, ...options.headers } });
          if (retryGet.ok) {
            return (await readBody(retryGet)) as T;
          }
          activeResponse = retryGet;
        }

        const errorData = await activeResponse.json().catch(() => ({}));
        if (activeResponse.status === 504) {
          throw httpError(504, errorData.message || errorData.error || 'HTTP 504: Request timed out. Please check before retrying.');
        }
        if (activeResponse.status === 503) {
          const retryAfter = activeResponse.headers.get('Retry-After');
          throw httpError(
            503,
            errorData.message ||
              errorData.error ||
              `HTTP 503: Service temporarily unavailable${retryAfter ? ` (retry after ${retryAfter}s)` : ''}.`,
          );
        }
        const detail = Array.isArray(errorData.details)
          ? errorData.details.map((d: any) => d?.message || JSON.stringify(d)).join(', ')
          : errorData.details && typeof errorData.details === 'object'
            ? JSON.stringify(errorData.details)
            : '';
        const err = new Error(
          (errorData.message || errorData.error || `HTTP ${activeResponse.status}: ${activeResponse.statusText}`) +
            (detail ? ` (${detail})` : ''),
        ) as Error & { status?: number; code?: string; author?: unknown };
        err.status = activeResponse.status;
        if (errorData?.code) err.code = String(errorData.code);
        if (errorData?.author !== undefined) err.author = errorData.author;
        throw err;
      }

      return (await readBody(response)) as T;
    } catch (error: any) {
      if (isNetworkError(error)) {
        console.warn('API unreachable:', url, error instanceof Error ? error.message : error);
        throw plainNetworkError(error);
      }

      const msg = error instanceof Error ? error.message : String(error ?? '');
      if (
        /^HTTP (?:4\d\d|502|503|504)\b|Token refresh failed|No refresh token available|Invalid credentials|Invalid OTP|already exists|not found|Post has expired|Only the author can view/i.test(
          msg,
        ) ||
        /\/auth\/(?:login|register|otp|forgot-password|reset-password)/.test(url)
      ) {
        console.warn('API Notice:', msg, url);
        throw error;
      }

      console.error('API Request Error:', msg, url);
      
      // Re-throw the error with original message if it's already an Error
      if (error instanceof Error) {
        throw error;
      }
      
      // For any other error type, wrap it
      throw new Error(error?.message || 'An unexpected error occurred');
    }
  }

  // Token refresh is handled centrally by services/auth/sessionManager.ts.

  // GET request
  async get<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  // POST request
  async post<T>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // PUT request
  async put<T>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  // PATCH request
  async patch<T>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  // Multipart upload. Do not set Content-Type; Expo fetch adds the boundary.
  // File parts must expose bytes(), which appendUploadPart provides.
  async postFormData<T>(endpoint: string, formData: FormData): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;
    const buildUploadHeaders = async (overrideToken?: string): Promise<Record<string, string>> => {
      const token =
        overrideToken ||
        (await getValidAccessToken()) ||
        (await SecureStore.getItemAsync('guestAccessToken'));
      const deviceId = await SecureStore.getItemAsync('deviceId');
      return {
        Accept: 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(deviceId && { 'X-Device-ID': deviceId }),
      };
    };

    const headers = await buildUploadHeaders();
    console.log('Upload request', { method: 'POST', baseURL: this.baseURL, endpoint });

    try {
      let response = await fetch(url, { method: 'POST', headers, body: formData });
      if (response.status === 401) {
        const usedToken = headers.Authorization?.replace(/^Bearer\s+/i, '');
        const refreshed = await refreshAccessToken(usedToken);
        if (refreshed) {
          response = await fetch(url, {
            method: 'POST',
            headers: await buildUploadHeaders(refreshed),
            body: formData,
          });
        }
      }
      const text = await response.text();
      let payload: any = {};
      try {
        payload = text ? JSON.parse(text) : {};
      } catch {
        payload = { error: text.slice(0, 180) };
      }
      if (!response.ok) {
        const message = payload?.error || payload?.message || `HTTP ${response.status}`;
        const stage = response.status === 401 ? 'authentication' : response.status === 413 ? 'file-size' : 'server';
        console.warn('Upload rejected', { stage, endpoint, status: response.status, message });
        throw new Error(message);
      }
      console.log('Upload accepted', { endpoint, status: response.status });
      return payload as T;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Upload failed';
      const connectionFailed = /Network request failed|Failed to fetch|fetch failed|Could not connect|offline|timed out/i.test(message);
      if (connectionFailed) {
        console.warn('Upload connection failed', { stage: 'connection', baseURL: this.baseURL, endpoint, message });
        throw new Error("Can't reach INFLIQ. Check your internet connection and try again.");
      }
      throw error;
    }
  }

  // DELETE request
  async delete<T>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'DELETE',
      ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
    });
  }
}

// Create API client instance
export const apiClient = new APIClient(BASE_URL);

// Authentication API
export const authAPI = {
  login: async (email: string, password: string, deviceId?: string, _deviceName?: string, rememberMe = true): Promise<LoginResponse> => {
    const response = await apiClient.post<LoginResponse>('/auth/login', {
      identifier: email.trim(),
      password,
      rememberMe,
    });

    // Not signed in yet: the login screen asks for the code, or which account to open.
    const step = response as any;
    if ((step?.twoFactorRequired && step?.challengeToken) || (step?.selectionToken && Array.isArray(step?.accounts))) {
      return response;
    }

    if (!response?.accessToken || !response?.user) {
      throw new Error('Invalid authentication response from server.');
    }

    await tokenStorage.saveTokens(
      response.accessToken,
      response.refreshToken || '',
      (response as any).sessionId,
      { silent: true },
    );
    if (deviceId) {
      await SecureStore.setItemAsync('deviceId', deviceId);
    }

    return response;
  },

  register: async (userData: {
    username: string;
    email: string;
    password: string;
    name: string;
    deviceId?: string;
    deviceName?: string;
  }): Promise<RegisterResponse> => {
    const response = await apiClient.post<RegisterResponse>('/auth/register', {
      name: userData.name.trim(),
      username: userData.username.trim(),
      email: userData.email.trim(),
      password: userData.password,
    });

    if (!response?.accessToken || !response?.user) {
      throw new Error('Invalid registration response from server.');
    }

    await tokenStorage.saveTokens(
      response.accessToken,
      response.refreshToken || '',
      (response as any).sessionId,
      { silent: true },
    );
    if (userData.deviceId) {
      await SecureStore.setItemAsync('deviceId', userData.deviceId);
    }

    return response;
  },

  // Mobile OTP APIs (strict live backend — zero mock fallback)
  sendOTP: async (phoneNumber: string, channel: 'phone' | 'email' = 'phone', purpose: 'register' | 'login' | 'reset_password' = 'login'): Promise<{success: boolean, message?: string, error?: string}> => {
    return await apiClient.post('/auth/otp/send', { channel, target: phoneNumber, purpose });
  },

  verifyOTP: async (phoneNumber: string, otpCode: string, purpose: 'register' | 'login' | 'reset_password' = 'login'): Promise<{success: boolean, message?: string, error?: string}> => {
    return await apiClient.post('/auth/otp/verify', { target: phoneNumber, purpose, code: otpCode });
  },

  resendOTP: async (phoneNumber: string, channel: 'phone' | 'email' = 'phone', purpose: 'register' | 'login' | 'reset_password' = 'login'): Promise<{success: boolean, message?: string, error?: string}> => {
    return await apiClient.post('/auth/otp/send', { channel, target: phoneNumber, purpose });
  },
  
  loginWithOTP: async (phoneNumber: string, otpCode: string, deviceId?: string, deviceName?: string): Promise<LoginResponse> => {
    const response = await apiClient.post<LoginResponse>('/auth/login-otp', { 
      phoneNumber, 
      otpCode,
      deviceId: deviceId || 'unknown',
      deviceName: deviceName || 'Mobile App'
    });
    
    // Store tokens securely
    if (response.accessToken) {
      await tokenStorage.saveTokens(
        response.accessToken,
        response.refreshToken || '',
        (response as any).sessionId,
        { silent: true },
      );
    }
    if (deviceId) {
      await SecureStore.setItemAsync('deviceId', deviceId);
    }
    
    return response;
  },
  
  registerWithOTP: async (userData: {
    username: string;
    email: string;
    password: string;
    name: string;
    phoneNumber: string;
    otpCode: string;
    deviceId?: string;
    deviceName?: string;
  }): Promise<RegisterResponse> => {
    const response = await apiClient.post<RegisterResponse>('/auth/register-otp', {
      ...userData,
      deviceId: userData.deviceId || 'unknown',
      deviceName: userData.deviceName || 'Mobile App'
    });
    
    // Store tokens securely
    if (response.accessToken) {
      await tokenStorage.saveTokens(
        response.accessToken,
        response.refreshToken || '',
        (response as any).sessionId,
        { silent: true },
      );
    }
    if (userData.deviceId) {
      await SecureStore.setItemAsync('deviceId', userData.deviceId);
    }
    
    return response;
  },

  logout: async (): Promise<void> => {
    try {
      const refreshToken = await tokenStorage.getRefreshToken();
      if (refreshToken) {
        await apiClient.post('/auth/logout', { refreshToken });
      }
    } catch (error) {
      console.error('Logout API call failed:', error);
    } finally {
      await tokenStorage.clear().catch(() => {});
      await SecureStore.deleteItemAsync('deviceId').catch(() => {});
    }
  },
};

// User API
export const userAPI = {
  getProfile: (userId: string): Promise<any> => apiClient.get(`/users/${userId}`),

  getMe: (): Promise<any> => apiClient.get('/users/me'),

  updateProfile: (data: any): Promise<any> => apiClient.patch('/users/me', data),

  follow: (userId: string): Promise<any> => apiClient.post(`/social/follow/${userId}`, {}),

  unfollow: (userId: string): Promise<any> => apiClient.delete(`/social/follow/${userId}`),

  getFollowing: async (userId: string): Promise<any> => {
    const response = await apiClient.get<any>(`/social/following/${userId}`);
    return {
      following: response?.following || response?.data?.following || [],
      followingUsers: response?.followingUsers || response?.data?.followingUsers || [],
    };
  },

  getFollowers: async (userId: string): Promise<any> => {
    const response = await apiClient.get<any>(`/social/followers/${userId}`);
    return {
      followers: response?.followers || response?.data?.followers || [],
      followerUsers: response?.followerUsers || response?.data?.followerUsers || [],
    };
  },

  updateAvatar: (formData: FormData): Promise<any> => apiClient.postFormData('/users/avatar', formData),
  changePassword: (data: { currentPassword: string; newPassword: string }): Promise<any> => apiClient.post('/users/change-password', data),
  sendEmailVerification: (email: string): Promise<any> => apiClient.post('/users/send-email-verification', { email }),
  verifyEmailChange: (data: { newEmail: string; verificationCode: string }): Promise<any> => apiClient.post('/users/verify-email-change', data),
  sendPhoneVerification: (phoneNumber: string): Promise<any> => apiClient.post('/users/send-phone-verification', { phoneNumber }),
  verifyPhoneChange: (data: { newPhoneNumber: string; verificationCode: string }): Promise<any> => apiClient.post('/users/verify-phone-change', data),
  sendForgotPasswordEmail: (email: string): Promise<any> => apiClient.post('/users/forgot-password', { email }),
  verifyForgotPasswordCode: (data: { email: string; code: string }): Promise<any> => apiClient.post('/users/verify-forgot-password-code', data),
  resetPassword: (data: { email: string; code: string; newPassword: string }): Promise<any> => apiClient.post('/users/reset-password', data),
  getChatContacts: (): Promise<any[]> => apiClient.get('/users/chat-contacts').then((response: any) => {
    if (Array.isArray(response)) {
      return response;
    }
    if (response && response.contacts && Array.isArray(response.contacts)) {
      return response.contacts;
    }
    if (response && response.data && Array.isArray(response.data)) {
      return response.data;
    }
    return [];
  }).catch(() => []),
};

// Posts API
export const postsAPI = {
  getFeed: async (limit: number = 20, offset: number = 0): Promise<any> => {
    return await apiClient.get(`/feed/home?limit=${limit}&offset=${offset}`);
  },

  createPost: async (data: { content: string; mediaUrls?: string[]; isPrivate?: boolean }): Promise<any> => {
    return await apiClient.post('/posts', {
      type: 'post',
      caption: data.content,
      visibility: data.isPrivate ? 'private' : 'public',
      mediaIds: [],
    });
  },
  
  likePost: async (postId: string): Promise<any> => {
    return await apiClient.post(`/engagement/posts/${postId}/like`, {});
  },

  savePost: async (postId: string): Promise<any> => apiClient.post(`/engagement/posts/${postId}/save`, {}),
  unsavePost: async (postId: string): Promise<any> => apiClient.delete(`/engagement/posts/${postId}/save`),

  unlikePost: async (postId: string): Promise<any> => {
    return await apiClient.delete(`/engagement/posts/${postId}/like`);
  },

  commentPost: async (postId: string, content: string): Promise<any> => {
    return await apiClient.post(`/engagement/posts/${postId}/comments`, { body: content });
  },

  getPostComments: async (postId: string, limit: number = 20, offset: number = 0): Promise<any> => {
    return await apiClient.get(`/engagement/posts/${postId}/comments?limit=${limit}&offset=${offset}`);
  },

  deletePost: async (postId: string): Promise<any> => {
    return await apiClient.delete(`/posts/${postId}`);
  },

  reportPost: async (postId: string, reason: string): Promise<any> => {
    return await apiClient.post('/engagement/reports', { targetType: 'post', targetId: postId, reason });
  },
};

// Reels API
export const reelsAPI = {
  getReels: (page = 1, limit = 20, category = 'all'): Promise<any[]> =>
    apiClient.get(`/reels?page=${page}&limit=${limit}&category=${category}`).then((response: any) => {
      // Handle both array and object responses
      if (Array.isArray(response)) {
        return response;
      }
      if (response && response.reels && Array.isArray(response.reels)) {
        return response.reels;
      }
      if (response && response.data && Array.isArray(response.data)) {
        return response.data;
      }
      return [];
    }).catch(() => []),
};

// Stories API
export const storiesAPI = {
  getStories: (): Promise<any[]> => apiClient.get('/stories').then((response: any) => {
    // Handle both array and object responses
    if (Array.isArray(response)) {
      return response;
    }
    if (response && response.stories && Array.isArray(response.stories)) {
      return response.stories;
    }
    if (response && response.data && Array.isArray(response.data)) {
      return response.data;
    }
    return [];
  }).catch(() => []),
  create: (formData: FormData): Promise<any> => apiClient.postFormData('/stories/create', formData),
};

// Chat API
export function toChatMessage(message: RealtimeMessage, peerName: string) {
  const hasMedia = message.kind === 'image' || message.kind === 'video' || message.kind === 'audio';
  return {
    id: message.id,
    clientMessageId: message.clientMessageId,
    chatId: message.conversationId,
    senderId: message.senderId,
    senderName: peerName,
    content: message.deletedAt ? '' : (message.body || (hasMedia ? '' : messagePreview(message))),
    mediaUrl: hasMedia && !message.deletedAt ? message.media?.url ?? null : null,
    durationMs: message.media?.durationMs,
    call: message.kind === 'call' ? message.call : null,
    timestamp: message.createdAt,
    isRead: false,
    isDeleted: !!message.deletedAt,
    messageType: message.kind === 'system' ? 'text' : message.kind,
    deliveryStatus: 'sent' as const,
    seq: message.seq,
  };
}

export const chatAPI = {
  getChats: async (): Promise<any> => {
    const { items } = await messagingAPI.conversations();
    return items.map((conversation) => ({
      id: conversation.id,
      name: conversation.peer?.name || conversation.peer?.username || 'Unknown',
      avatar: conversation.peer?.avatar,
      participantId: conversation.peer?.id,
      participantName: conversation.peer?.name,
      lastMessage: messagePreview(conversation.lastMessage),
      updatedAt: conversation.lastMessageAt,
      unreadCount: conversation.unreadCount,
      isVerified: !!conversation.peer?.isVerified,
      peerReadSeq: conversation.peerReadSeq,
      peerDeliveredSeq: conversation.peerDeliveredSeq,
      lastSeq: conversation.lastSeq,
    }));
  },
  
  getChatMessages: async (chatId: string, limit: number = 50, beforeSeq?: number): Promise<any> => {
    const [conversation, page] = await Promise.all([
      messagingAPI.conversation(chatId),
      messagingAPI.messages(chatId, { limit, beforeSeq }),
    ]);
    const peerName = conversation.peer?.name || 'Unknown';
    return {
      participant: conversation.peer ? { ...conversation.peer, isOnline: false } : null,
      mutedUntil: conversation.mutedUntil,
      hasMore: page.hasMore,
      messages: page.items.map((message) => ({
        ...toChatMessage(message, message.senderId === conversation.peer?.id ? peerName : 'You'),
        deliveryStatus: message.senderId === conversation.peer?.id
          ? 'delivered'
          : message.seq <= conversation.peerReadSeq ? 'read' : message.seq <= conversation.peerDeliveredSeq ? 'delivered' : 'sent',
      })),
    };
  },

  sendMessage: async (data: { chatId: string; content: string; messageType: string; media?: { key: string; durationMs?: number }; clientMessageId?: string }): Promise<any> => {
    const kind = (['image', 'video', 'audio'].includes(data.messageType) ? data.messageType : 'text') as 'text' | 'image' | 'video' | 'audio';
    const result = await realtime.send({
      clientMessageId: data.clientMessageId || newClientMessageId(),
      conversationId: data.chatId,
      kind,
      ...(kind === 'text' ? { body: data.content } : { media: data.media, ...(data.content ? { body: data.content } : {}) }),
    });
    return result?.message ? toChatMessage(result.message, 'You') : { pending: true };
  },

  createChat: async (participantId: string): Promise<any> => messagingAPI.open(participantId),

  markRead: (conversationId: string, upToSeq: number) => realtime.receipt('read', conversationId, upToSeq),

  deleteMessage: async (messageId: string): Promise<any> => messagingAPI.unsend(messageId),
  
  uploadMedia: (formData: FormData, chatId: string): Promise<any> =>
    apiClient.postFormData(`/media/upload?chatId=${chatId}`, formData),
};

// Notifications API
export const notificationsAPI = {
  getNotifications: (): Promise<any[]> => apiClient.get('/notifications').then((response: any) => {
    if (Array.isArray(response)) {
      return response;
    }
    if (response && response.notifications && Array.isArray(response.notifications)) {
      return response.notifications;
    }
    if (response && response.data && Array.isArray(response.data)) {
      return response.data;
    }
    return [];
  }).catch(() => []),
  markAsRead: (notificationId: string): Promise<any> => apiClient.post(`/notifications/${notificationId}/read`),
};

// Products API
export const productsAPI = {
  getProducts: (params: any = {}): Promise<any[]> => {
    const searchParams = new URLSearchParams(params);
    return apiClient.get(`/products?${searchParams.toString()}`).then((response: any) => {
      // Handle both array and object responses
      if (Array.isArray(response)) {
        return response;
      }
      if (response && response.products && Array.isArray(response.products)) {
        return response.products;
      }
      if (response && response.data && Array.isArray(response.data)) {
        return response.data;
      }
      return [];
    }).catch(() => []);
  },
  
  create: (formData: FormData): Promise<any> => apiClient.postFormData('/products/create', formData),
};

// Explore API
export const exploreAPI = {
  getUsers: (params: any = {}): Promise<any[]> => {
    const searchParams = new URLSearchParams(params);
    return apiClient.get(`/users/explore?${searchParams.toString()}`).then((response: any) => {
      // Handle both array and object responses
      if (Array.isArray(response)) {
        return response;
      }
      if (response && response.users && Array.isArray(response.users)) {
        return response.users;
      }
      if (response && response.data && Array.isArray(response.data)) {
        return response.data;
      }
      return [];
    }).catch(() => []);
  },
  getPosts: (params: any = {}): Promise<any[]> => {
    const searchParams = new URLSearchParams(params);
    return apiClient.get(`/posts/trending?${searchParams.toString()}`).then((response: any) => {
      // Handle both array and object responses
      if (Array.isArray(response)) {
        return response;
      }
      if (response && response.posts && Array.isArray(response.posts)) {
        return response.posts;
      }
      if (response && response.data && Array.isArray(response.data)) {
        return response.data;
      }
      return [];
    }).catch(() => []);
  },
  getNearby: (lat: number, lng: number, radius = 10, type = 'users'): Promise<any[]> =>
    apiClient.get(`/users/nearby?lat=${lat}&lng=${lng}&radius=${radius}&type=${type}`).then((response: any) => {
      // Handle both array and object responses
      if (Array.isArray(response)) {
        return response;
      }
      if (response && response.nearby && Array.isArray(response.nearby)) {
        return response.nearby;
      }
      if (response && response.data && Array.isArray(response.data)) {
        return response.data;
      }
      return [];
    }).catch(() => []),
};

// Search API
export const searchAPI = {
  search: (query: string, type = 'all', page = 1, limit = 10): Promise<any> => {
    const params = new URLSearchParams({
      query,
      type,
      page: page.toString(),
      limit: limit.toString(),
    });

    return apiClient.get(`/search?${params.toString()}`).then((response: any) => {
      // Ensure we return a proper search response structure
      return {
        users: response?.users || response?.data?.users || [],
        locations: response?.locations || response?.data?.locations || [],
        posts: response?.posts || response?.data?.posts || [],
        total: response?.total || 0
      };
    }).catch(() => ({ users: [], locations: [], posts: [], total: 0 }));
  },
};

// Analytics API
export const analyticsAPI = {
  getPostAnalytics: (postId: string): Promise<any> => apiClient.get(`/analytics/posts/${postId}`).then((response: any) => {
    // Ensure analytics data has proper structure
    return {
      views: response?.views || 0,
      likes: response?.likes || 0,
      comments: response?.comments || 0,
      shares: response?.shares || 0,
      impressions: response?.impressions || 0,
      reach: response?.reach || 0,
      engagement: response?.engagement || 0,
      demographics: response?.demographics || {},
      performance: response?.performance || {}
    };
  }).catch(() => ({
    views: 0, likes: 0, comments: 0, shares: 0,
    impressions: 0, reach: 0, engagement: 0,
    demographics: {}, performance: {}
  })),
};

// Calling API
export const callingAPI = {
  initiateCall: (data: { calleeId: string; type: 'audio' | 'video'; roomId?: string }): Promise<any> => 
    apiClient.post('/calls/initiate', data),
  answerCall: (callId: string): Promise<any> => 
    apiClient.post(`/calls/${callId}/answer`, {}),
  rejectCall: (callId: string): Promise<any> => 
    apiClient.post(`/calls/${callId}/reject`, {}),
  endCall: (callId: string): Promise<any> => 
    apiClient.post(`/calls/${callId}/end`, {}),
  getCallHistory: (limit: number = 50, offset: number = 0): Promise<any> => 
    apiClient.get(`/calls/history?limit=${limit}&offset=${offset}`),
  getCallSettings: (): Promise<any> => 
    apiClient.get('/calls/settings'),
  updateCallSettings: (settings: any): Promise<any> => 
    apiClient.put('/calls/settings', settings),
  getTURNCredentials: (): Promise<any> => 
    apiClient.get('/calls/turn-credentials'),
};

// Media API
export const mediaAPI = {
  uploadImage: async (formData: FormData): Promise<any> => {
    return apiClient.postFormData('/media/upload/image', formData);
  },
  
  uploadVideo: async (formData: FormData): Promise<any> => {
    return apiClient.postFormData('/media/upload/video', formData);
  },
  
  getPresignedUploadUrl: async (kind: 'image' | 'video', mimeType: string, sizeBytes: number): Promise<any> => {
    return await apiClient.post('/media/presign', { kind, mimeType, sizeBytes });
  },

  deleteMedia: async (mediaId: string): Promise<any> => {
    return await apiClient.delete(`/media/${mediaId}`);
  },
};

// GhostNote API (live backend)
export const ghostNoteAPI = {
  create: (data: {
    content: string;
    lat: number;
    lng: number;
    radius?: number;
    anonymous_name: string;
    tile_id?: string;
  }): Promise<any> =>
    apiClient.post('/posts', {
      type: 'ghost_note',
      caption: data.content,
      visibility: 'public',
      ...data,
      radius: data.radius || 1000,
    }),

  getNearby: async (): Promise<any[]> => {
    const response: any = await apiClient.get('/feed/ghost-notes');
    if (Array.isArray(response)) return response;
    if (Array.isArray(response?.posts)) return response.posts;
    if (Array.isArray(response?.ghostnotes)) return response.ghostnotes;
    if (Array.isArray(response?.data)) return response.data;
    return [];
  },

  react: (ghostnoteId: string, emoji: string): Promise<any> =>
    apiClient.post(`/engagement/posts/${ghostnoteId}/react`, { reaction: emoji }),

  delete: (ghostnoteId: string): Promise<any> => apiClient.delete(`/posts/${ghostnoteId}`),
};

// Debates API (live Swagger /api/debates)
export const debatesAPI = {
  create: (data: {
    title: string;
    description: string;
    category?: string;
    pollQuestion?: string;
    pollOptions?: string[];
    options?: string[];
    location?: { latitude: number; longitude: number; city: string; country: string };
    scheduledAt?: string;
  }): Promise<any> =>
    apiClient.post('/debates', {
      ...data,
      options: data.options ?? data.pollOptions ?? [],
    }),

  getActive: async (): Promise<any[]> => {
    const response: any = await apiClient.get('/debates');
    return Array.isArray(response) ? response : response?.debates || response?.data || [];
  },

  getById: (debateId: string): Promise<any> => apiClient.get(`/debates/${debateId}`),

  vote: (debateId: string, optionId: string): Promise<any> =>
    apiClient.post(`/debates/${debateId}/vote`, { optionId }),

  comment: (debateId: string, body: string): Promise<any> =>
    apiClient.post(`/debates/${debateId}/comments`, { body }),
};


function localMediaHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.endsWith('.local')) return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  return /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(host);
}

/** iOS rejects cleartext remote video and URLs that still contain spaces. LAN uploads stay on http. */
export function playableMediaUrl(value: string): string {
  let url = value.trim();
  if (url.startsWith('http://')) {
    try {
      if (!localMediaHost(new URL(url).hostname)) url = `https://${url.slice('http://'.length)}`;
    } catch {
      // Leave an unparseable address unchanged and still escape spaces below.
    }
  }
  try {
    return encodeURI(decodeURI(url));
  } catch {
    return encodeURI(url);
  }
}

// Helper function to get proper image URL
export const getImageUrl = (imagePath: string | undefined | null): string => {
  if (!imagePath) {
    return 'https://via.placeholder.com/400x400?text=No+Image';
  }

  let resolved = imagePath;
  if (!imagePath.startsWith('http')) {
    resolved = imagePath.startsWith('/uploads')
      ? `${SERVER_BASE_URL}${imagePath}`
      : `${SERVER_BASE_URL}/uploads/${imagePath}`;
  }
  return playableMediaUrl(resolved);
};

export default apiClient;

// Re-export Phase 1 microservice API modules (authApi, socialApi, postsApi, feedApi, engagementApi, paymentApi, ApiError)
export * from './api/index';
