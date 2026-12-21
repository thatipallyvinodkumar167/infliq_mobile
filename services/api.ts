import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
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

// Mock mode for development without backend - Disabled by default (enable if backend is down)
const ENABLE_MOCK_MODE = process.env.EXPO_PUBLIC_ENABLE_MOCK_MODE === 'true' || false;

// Mock responses (including mock logins) are only allowed in development builds with mock mode
// explicitly enabled. Everywhere else the real error reaches the caller.
const MOCK_FALLBACK_ALLOWED = __DEV__ && ENABLE_MOCK_MODE;
const mockFallbackAllowed = (): boolean => MOCK_FALLBACK_ALLOWED;

// Helper function to check if error is network-related
const isNetworkError = (error: any): boolean => {
  const message = String(error?.message || error || '');
  return /Network request failed|Failed to fetch|fetch failed|Could not connect|offline|timed out/i.test(message);
};

export function apiRoot(): string {
  return BASE_URL;
}

export function apiOrigin(): string {
  return SERVER_BASE_URL;
}

// Mock data storage
const mockStorage = {
  users: new Map(),
  posts: new Map(),
  chats: new Map(),
  messages: new Map(),
  notifications: [],
  ghostNotes: [],
  currentUser: null as any,
};

// API client class
class APIClient {
  private baseURL: string;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  private async getAuthHeaders(): Promise<Record<string, string>> {
    const token = (await SecureStore.getItemAsync('accessToken')) || (await SecureStore.getItemAsync('guestAccessToken'));
    const deviceId = await SecureStore.getItemAsync('deviceId');
    
    return {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(deviceId && { 'X-Device-ID': deviceId }),
    };
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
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
      const response = await fetch(url, config);

      if (!response.ok) {
        // Handle token refresh for 401 errors. A 401 from /auth/* (e.g. wrong password) is final.
        if (response.status === 401 && !endpoint.startsWith('/auth/')) {
          await this.handleTokenRefresh();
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
            throw new Error(errorData.error || `HTTP ${retryResponse.status}: ${retryResponse.statusText}`);
          }
          return retryResponse.json();
        }

        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
      }

      return response.json();
    } catch (error: any) {
      if (isNetworkError(error)) {
        console.warn('API unreachable:', url, error instanceof Error ? error.message : error);
        throw error;
      }
      
      console.error('API Request Error:', error instanceof Error ? error.message : error, url);
      
      // Re-throw the error with original message if it's already an Error
      if (error instanceof Error) {
        throw error;
      }
      
      // For any other error type, wrap it
      throw new Error(error?.message || 'An unexpected error occurred');
    }
  }

  private refreshInFlight: Promise<void> | null = null;

  // Concurrent 401s share one refresh so a rotated refresh token is never replayed.
  private handleTokenRefresh(): Promise<void> {
    if (!this.refreshInFlight) {
      this.refreshInFlight = this.refreshTokens().finally(() => {
        this.refreshInFlight = null;
      });
    }
    return this.refreshInFlight;
  }

  private async refreshTokens(): Promise<void> {
    try {
      const refreshToken = await SecureStore.getItemAsync('refreshToken');
      const deviceId = await SecureStore.getItemAsync('deviceId');
      
      if (!refreshToken) {
        throw new Error('No refresh token available');
      }

      const response = await fetch(`${this.baseURL}/auth/refresh-token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          refreshToken,
          ...(deviceId && { deviceId }),
        }),
      });

      if (!response.ok) {
        throw new Error('Token refresh failed');
      }

      const data = await response.json();
      const accessToken: string | undefined = data.accessToken ?? data.token;
      if (!accessToken) {
        throw new Error('Token refresh returned no access token');
      }
      
      // Store new tokens securely; the refresh token is only replaced when the server rotates it.
      await SecureStore.setItemAsync('accessToken', accessToken);
      if (data.refreshToken) {
        await SecureStore.setItemAsync('refreshToken', data.refreshToken);
      }
      
      console.log('✅ Tokens refreshed successfully');
    } catch (error) {
      console.error('❌ Token refresh failed:', error);
      // Clear tokens and redirect to login
      await SecureStore.deleteItemAsync('accessToken');
      await SecureStore.deleteItemAsync('refreshToken');
      throw error;
    }
  }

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
    const token = (await SecureStore.getItemAsync('accessToken')) || (await SecureStore.getItemAsync('guestAccessToken'));
    const deviceId = await SecureStore.getItemAsync('deviceId');
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(deviceId && { 'X-Device-ID': deviceId }),
    };
    console.log('Upload request', { method: 'POST', baseURL: this.baseURL, endpoint });

    try {
      const response = await fetch(url, { method: 'POST', headers, body: formData });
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
      const connectionFailed = /Network request failed|Failed to fetch|Could not connect|offline|timed out/i.test(message);
      if (connectionFailed) {
        console.warn('Upload connection failed', { stage: 'connection', baseURL: this.baseURL, endpoint, message });
        throw new Error(`Cannot reach the API at ${this.baseURL}. Start the upload server on this computer and keep the phone on the same Wi-Fi.`);
      }
      throw error;
    }
  }

  // DELETE request
  async delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }
}

// Create API client instance
export const apiClient = new APIClient(BASE_URL);

// Authentication API
export const authAPI = {
  login: async (email: string, password: string, deviceId?: string, deviceName?: string): Promise<LoginResponse> => {
    try {
      const response = await apiClient.post<LoginResponse>('/auth/login', { 
        email, 
        password,
        deviceId: deviceId || 'unknown',
        deviceName: deviceName || 'Mobile App'
      });
      
      // Store tokens securely
      if (response.accessToken) {
        await SecureStore.setItemAsync('accessToken', response.accessToken);
      }
      if (response.refreshToken) {
        await SecureStore.setItemAsync('refreshToken', response.refreshToken);
      }
      if (deviceId) {
        await SecureStore.setItemAsync('deviceId', deviceId);
      }
      
      return response;
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('🔐 Using mock mode for login');
        // Mock successful login
        const mockResponse: LoginResponse = {
          accessToken: `mock-token-${Date.now()}`,
          refreshToken: `mock-refresh-${Date.now()}`,
          user: {
            id: 'mock-user-1',
            email,
            name: email.split('@')[0],
            username: email.split('@')[0],
            avatar: 'https://ui-avatars.com/api/?name=User&background=3797F0&color=fff',
          },
        };
        
        mockStorage.currentUser = mockResponse.user;
        
        await SecureStore.setItemAsync('accessToken', mockResponse.accessToken);
        await SecureStore.setItemAsync('refreshToken', mockResponse.refreshToken);
        if (deviceId) {
          await SecureStore.setItemAsync('deviceId', deviceId);
        }
        
        return mockResponse;
      }
      throw error;
    }
  },
  
  register: async (userData: {
    username: string;
    email: string;
    password: string;
    name: string;
    deviceId?: string;
    deviceName?: string;
  }): Promise<RegisterResponse> => {
    try {
      const response = await apiClient.post<RegisterResponse>('/auth/register', {
        ...userData,
        deviceId: userData.deviceId || 'unknown',
        deviceName: userData.deviceName || 'Mobile App'
      });
      
      // Store tokens securely
      if (response.accessToken) {
        await SecureStore.setItemAsync('accessToken', response.accessToken);
      }
      if (response.refreshToken) {
        await SecureStore.setItemAsync('refreshToken', response.refreshToken);
      }
      if (userData.deviceId) {
        await SecureStore.setItemAsync('deviceId', userData.deviceId);
      }
      
      return response;
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('📝 Using mock mode for registration');
        // Mock successful registration
        const mockResponse: RegisterResponse = {
          accessToken: `mock-token-${Date.now()}`,
          refreshToken: `mock-refresh-${Date.now()}`,
          user: {
            id: `mock-user-${Date.now()}`,
            email: userData.email,
            name: userData.name,
            username: userData.username,
            avatar: 'https://ui-avatars.com/api/?name=' + encodeURIComponent(userData.name) + '&background=3797F0&color=fff',
          },
        };
        
        mockStorage.currentUser = mockResponse.user;
        mockStorage.users.set(mockResponse.user.id, mockResponse.user);
        
        await SecureStore.setItemAsync('accessToken', mockResponse.accessToken);
        await SecureStore.setItemAsync('refreshToken', mockResponse.refreshToken);
        if (userData.deviceId) {
          await SecureStore.setItemAsync('deviceId', userData.deviceId);
        }
        
        return mockResponse;
      }
      throw error;
    }
  },

  // Mobile OTP APIs
  sendOTP: async (phoneNumber: string): Promise<{success: boolean, message?: string, error?: string}> => {
    try {
      return await apiClient.post('/auth/send-otp', { phoneNumber });
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('📱 Using mock mode for OTP send');
        return { success: true, message: 'OTP sent successfully (mock)' };
      }
      throw error;
    }
  },
  
  verifyOTP: async (phoneNumber: string, otpCode: string): Promise<{success: boolean, message?: string, error?: string}> => {
    try {
      return await apiClient.post('/auth/verify-otp', { phoneNumber, otpCode });
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('✅ Using mock mode for OTP verification');
        return { success: true, message: 'OTP verified successfully (mock)' };
      }
      throw error;
    }
  },
  
  resendOTP: async (phoneNumber: string): Promise<{success: boolean, message?: string, error?: string}> => {
    try {
      return await apiClient.post('/auth/resend-otp', { phoneNumber });
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('🔄 Using mock mode for OTP resend');
        return { success: true, message: 'OTP resent successfully (mock)' };
      }
      throw error;
    }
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
      await SecureStore.setItemAsync('accessToken', response.accessToken);
    }
    if (response.refreshToken) {
      await SecureStore.setItemAsync('refreshToken', response.refreshToken);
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
      await SecureStore.setItemAsync('accessToken', response.accessToken);
    }
    if (response.refreshToken) {
      await SecureStore.setItemAsync('refreshToken', response.refreshToken);
    }
    if (userData.deviceId) {
      await SecureStore.setItemAsync('deviceId', userData.deviceId);
    }
    
    return response;
  },

  logout: async (): Promise<void> => {
    try {
      const refreshToken = await SecureStore.getItemAsync('refreshToken');
      const deviceId = await SecureStore.getItemAsync('deviceId');
      
      if (refreshToken && deviceId) {
        await apiClient.post('/auth/logout', { refreshToken, deviceId });
      }
    } catch (error) {
      console.error('Logout API call failed:', error);
    } finally {
      // Always clear local tokens
      await SecureStore.deleteItemAsync('accessToken');
      await SecureStore.deleteItemAsync('refreshToken');
      await SecureStore.deleteItemAsync('deviceId');
    }
  },
};

// User API
export const userAPI = {
  getProfile: async (userId: string): Promise<any> => {
    try {
      return await apiClient.get(`/users/profile/${userId}`);
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('👤 Using mock mode for user profile');
        return {
          id: userId,
          name: 'Mock User',
          username: 'mockuser',
          email: 'mock@user.com',
          avatar: 'https://ui-avatars.com/api/?name=Mock+User&background=3797F0&color=fff',
          bio: 'This is a mock user profile',
          followersCount: 100,
          followingCount: 50,
          postsCount: 25,
        };
      }
      throw error;
    }
  },
  
  getMe: async (): Promise<any> => {
    try {
      return await apiClient.get('/users/me');
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('👤 Using mock mode for current user');
        return mockStorage.currentUser || {
          id: 'mock-user-1',
          name: 'Current User',
          username: 'currentuser',
          email: 'user@example.com',
          avatar: 'https://ui-avatars.com/api/?name=Current+User&background=3797F0&color=fff',
          bio: 'Mock current user',
          followersCount: 100,
          followingCount: 50,
          postsCount: 25,
        };
      }
      throw error;
    }
  },
  
  updateProfile: async (data: any): Promise<any> => {
    try {
      return await apiClient.put('/users/profile', data);
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('✏️ Using mock mode for profile update');
        if (mockStorage.currentUser) {
          mockStorage.currentUser = { ...mockStorage.currentUser, ...data };
        }
        return { success: true, user: mockStorage.currentUser };
      }
      throw error;
    }
  },
  
  follow: async (userId: string): Promise<any> => {
    try {
      return await apiClient.post(`/users/follow/${userId}`);
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('➕ Using mock mode for follow');
        return { success: true, message: 'Following user (mock)' };
      }
      throw error;
    }
  },
  
  unfollow: async (userId: string): Promise<any> => {
    try {
      return await apiClient.post(`/users/unfollow/${userId}`);
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('➖ Using mock mode for unfollow');
        return { success: true, message: 'Unfollowed user (mock)' };
      }
      throw error;
    }
  },
  getFollowing: async (userId: string): Promise<any> => {
    try {
      const response = await apiClient.get(`/users/${userId}/following`);
      return {
        following: response?.following || response?.data?.following || [],
        followingUsers: response?.followingUsers || response?.data?.followingUsers || []
      };
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('👥 Using mock mode for getFollowing');
        // Return mock data - check AsyncStorage for stored follow data
        try {
          const storedData = await AsyncStorage.getItem('infliq_follow_data');
          if (storedData) {
            const parsed = JSON.parse(storedData);
            return {
              following: parsed.following || [],
              followingUsers: parsed.followingUsers || []
            };
          }
        } catch (e) {
          // Ignore storage errors
        }
        return { following: [], followingUsers: [] };
      }
      throw error;
    }
  },
  getFollowers: async (userId: string): Promise<any> => {
    try {
      const response = await apiClient.get(`/users/${userId}/followers`);
      return {
        followers: response?.followers || response?.data?.followers || [],
        followerUsers: response?.followerUsers || response?.data?.followerUsers || []
      };
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('👥 Using mock mode for getFollowers');
        // Return mock data - check AsyncStorage for stored follow data
        try {
          const storedData = await AsyncStorage.getItem('infliq_follow_data');
          if (storedData) {
            const parsed = JSON.parse(storedData);
            return {
              followers: parsed.followers || [],
              followerUsers: parsed.followerUsers || []
            };
          }
        } catch (e) {
          // Ignore storage errors
        }
        return { followers: [], followerUsers: [] };
      }
      throw error;
    }
  },
  updateAvatar: async (formData: FormData): Promise<any> => {
    try {
      return await apiClient.postFormData('/users/avatar', formData);
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('🖼️ Using mock mode for avatar update');
        // Generate a mock avatar URL
        const mockAvatarUrl = `https://ui-avatars.com/api/?name=User&background=3797F0&color=fff&size=200&bold=true&format=png&timestamp=${Date.now()}`;
        return {
          success: true,
          avatar: mockAvatarUrl,
          avatarUrl: mockAvatarUrl,
        };
      }
      throw error;
    }
  },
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
    try {
      return await apiClient.get(`/posts/feed?limit=${limit}&offset=${offset}`);
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('📰 Using mock mode for feed');
        return Array.from(mockStorage.posts.values()).slice(offset, offset + limit);
      }
      throw error;
    }
  },
  
  createPost: async (data: { content: string; mediaUrls?: string[]; isPrivate?: boolean }): Promise<any> => {
    try {
      return await apiClient.post('/posts', data);
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('📝 Using mock mode for post creation');
        const mockPost = {
          id: `mock-post-${Date.now()}`,
          ...data,
          userId: mockStorage.currentUser?.id || 'mock-user-1',
          user: mockStorage.currentUser || { name: 'Current User', avatar: '' },
          createdAt: new Date().toISOString(),
          likesCount: 0,
          commentsCount: 0,
          liked: false,
        };
        mockStorage.posts.set(mockPost.id, mockPost);
        return mockPost;
      }
      throw error;
    }
  },
  
  likePost: async (postId: string): Promise<any> => {
    try {
      return await apiClient.post(`/posts/${postId}/like`, {});
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('❤️ Using mock mode for like');
        const post = mockStorage.posts.get(postId);
        if (post) {
          post.liked = true;
          post.likesCount = (post.likesCount || 0) + 1;
        }
        return { success: true };
      }
      throw error;
    }
  },
  
  savePost: async (postId: string): Promise<any> => apiClient.post(`/posts/${postId}/save`, {}),
  unsavePost: async (postId: string): Promise<any> => apiClient.delete(`/posts/${postId}/save`),

  unlikePost: async (postId: string): Promise<any> => {
    try {
      return await apiClient.delete(`/posts/${postId}/like`);
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('💔 Using mock mode for unlike');
        const post = mockStorage.posts.get(postId);
        if (post) {
          post.liked = false;
          post.likesCount = Math.max((post.likesCount || 0) - 1, 0);
        }
        return { success: true };
      }
      throw error;
    }
  },
  
  commentPost: async (postId: string, content: string): Promise<any> => {
    try {
      return await apiClient.post(`/posts/${postId}/comments`, { content });
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('💬 Using mock mode for comment');
        return {
          id: `mock-comment-${Date.now()}`,
          postId,
          content,
          userId: mockStorage.currentUser?.id || 'mock-user-1',
          user: mockStorage.currentUser || { name: 'Current User', avatar: '' },
          createdAt: new Date().toISOString(),
        };
      }
      throw error;
    }
  },
  
  getPostComments: async (postId: string, limit: number = 20, offset: number = 0): Promise<any> => {
    try {
      return await apiClient.get(`/posts/${postId}/comments?limit=${limit}&offset=${offset}`);
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('💬 Using mock mode for comments');
        return [];
      }
      throw error;
    }
  },
  
  deletePost: async (postId: string): Promise<any> => {
    try {
      return await apiClient.delete(`/posts/${postId}`);
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('🗑️ Using mock mode for delete post');
        mockStorage.posts.delete(postId);
        return { success: true };
      }
      throw error;
    }
  },
  
  reportPost: async (postId: string, reason: string): Promise<any> => {
    try {
      return await apiClient.post(`/posts/${postId}/report`, { reason });
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('🚩 Using mock mode for report');
        return { success: true, message: 'Post reported (mock)' };
      }
      throw error;
    }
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
  
  uploadMedia: async (formData: FormData, chatId: string): Promise<any> => {
    try {
      return await apiClient.postFormData(`/media/upload?chatId=${chatId}`, formData);
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('📤 Using mock mode for media upload');
        return {
          success: true,
          url: 'https://via.placeholder.com/400x300.png',
          mediaId: `mock-media-${Date.now()}`,
        };
      }
      throw error;
    }
  },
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
  
  getPresignedUploadUrl: async (fileType: string, fileSize: number): Promise<any> => {
    try {
      return await apiClient.post('/media/presigned-url', { fileType, fileSize });
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('🔗 Using mock mode for presigned URL');
        return {
          success: true,
          uploadUrl: 'https://mock-upload.example.com/upload',
          fileId: `mock-file-${Date.now()}`,
        };
      }
      throw error;
    }
  },
  
  deleteMedia: async (mediaId: string): Promise<any> => {
    try {
      return await apiClient.delete(`/media/${mediaId}`);
    } catch (error: any) {
      if (mockFallbackAllowed()) {
        console.log('🗑️ Using mock mode for delete media');
        return { success: true };
      }
      throw error;
    }
  },
};

// Mock GhostNote storage for development
const mockGhostNotes: any[] = [];

// GhostNote API with mock fallback
export const ghostNoteAPI = {
  create: async (data: {
    content: string;
    lat: number;
    lng: number;
    radius?: number;
    anonymous_name: string;
    tile_id?: string;
  }): Promise<any> => {
    try {
      return await apiClient.post('/ghostnote/create', {
        ...data,
        radius: data.radius || 1000,
      });
    } catch (error: any) {
      // Fallback to mock mode on network error
      if (mockFallbackAllowed()) {
        console.log('📝 Using mock mode for GhostNote creation');
        const mockGhostNote = {
          id: `mock-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          ...data,
          radius: data.radius || 1000,
          created_at: new Date().toISOString(),
          expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          reaction_counts: {},
        };
        mockGhostNotes.push(mockGhostNote);
        return { success: true, id: mockGhostNote.id, ghostnote: mockGhostNote };
      }
      throw error;
    }
  },
  
  getNearby: async (lat: number, lng: number): Promise<any[]> => {
    try {
      const response = await apiClient.get(`/ghostnote/nearby?lat=${lat}&lng=${lng}`);
      if (Array.isArray(response)) return response;
      if (response && response.ghostnotes && Array.isArray(response.ghostnotes)) {
        return response.ghostnotes;
      }
      if (response && response.data && Array.isArray(response.data)) {
        return response.data;
      }
      return [];
    } catch (error: any) {
      // Fallback to mock mode on network error
      if (mockFallbackAllowed()) {
        console.log('📝 Using mock mode for GhostNote nearby');
        const now = new Date().getTime();
        const twentyFourHours = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
        
        // Filter mock ghost notes within 1km radius and within 24 hours
        return mockGhostNotes.filter(note => {
          // Check distance (1km = 1000m radius)
          const distance = calculateDistance(lat, lng, note.lat, note.lng);
          if (distance > 1000) return false;
          
          // Check 24-hour expiration
          const createdAt = note.created_at ? new Date(note.created_at).getTime() : null;
          const expiresAt = note.expires_at ? new Date(note.expires_at).getTime() : null;
          
          if (expiresAt) {
            // If expires_at exists, check if it's in the future
            if (now >= expiresAt) return false;
          } else if (createdAt) {
            // If only created_at exists, check if it's within 24 hours
            const age = now - createdAt;
            if (age > twentyFourHours) return false;
          } else {
            // If no timestamp, exclude it
            return false;
          }
          
          return true;
        });
      }
      return [];
    }
  },
  
  react: async (ghostnoteId: string, emoji: string): Promise<any> => {
    try {
      return await apiClient.post('/ghostnote/react', { ghostnote_id: ghostnoteId, emoji });
    } catch (error: any) {
      // Fallback to mock mode
      if (mockFallbackAllowed()) {
        console.log('📝 Using mock mode for GhostNote reaction');
        const note = mockGhostNotes.find(n => n.id === ghostnoteId);
        if (note) {
          note.reaction_counts = note.reaction_counts || {};
          note.reaction_counts[emoji] = (note.reaction_counts[emoji] || 0) + 1;
          return { success: true };
        }
        return { success: true };
      }
      throw error;
    }
  },
  
  delete: async (ghostnoteId: string): Promise<any> => {
    try {
      return await apiClient.delete(`/ghostnote/${ghostnoteId}`);
    } catch (error: any) {
      // Fallback to mock mode
      if (mockFallbackAllowed()) {
        console.log('📝 Using mock mode for GhostNote deletion');
        const index = mockGhostNotes.findIndex(n => n.id === ghostnoteId);
        if (index > -1) {
          mockGhostNotes.splice(index, 1);
        }
        return { success: true };
      }
      throw error;
    }
  },
};

// Helper function to calculate distance between two coordinates
function calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

// Debates API
export const debatesAPI = {
  create: async (data: {
    title: string;
    description: string;
    category: string;
    pollQuestion: string;
    pollOptions: string[];
    location: { latitude: number; longitude: number; city: string; country: string };
    scheduledAt?: string;
  }): Promise<any> => {
    try {
      return await apiClient.post('/debates/create', data);
    } catch (error: any) {
      if (!mockFallbackAllowed()) throw error;
      console.log('📊 Using mock mode for debate creation');
      return {
        success: true,
        debate: {
          id: `debate-${Date.now()}`,
          ...data,
          host: { id: 'current_user', name: 'You', avatar: '', verified: true },
          createdAt: new Date().toISOString(),
          engagement: { votes: 0, comments: 0 },
        },
      };
    }
  },

  getActive: async (params?: { lat?: number; lng?: number; radius?: number }): Promise<any[]> => {
    try {
      const queryParams = params ? new URLSearchParams(params as any).toString() : '';
      return await apiClient.get(`/debates/active?${queryParams}`).then((response: any) => {
        return Array.isArray(response) ? response : response?.debates || response?.data || [];
      });
    } catch (error: any) {
      if (!mockFallbackAllowed()) throw error;
      console.log('📊 Using mock mode for active debates');
      return [];
    }
  },

  getById: async (debateId: string): Promise<any> => {
    try {
      return await apiClient.get(`/debates/${debateId}`);
    } catch (error: any) {
      if (!mockFallbackAllowed()) throw error;
      console.log('📊 Using mock mode for debate details');
      return null;
    }
  },

  vote: async (debateId: string, optionId: string): Promise<any> => {
    try {
      return await apiClient.post(`/debates/${debateId}/vote`, { optionId });
    } catch (error: any) {
      if (!mockFallbackAllowed()) throw error;
      console.log('📊 Using mock mode for debate vote');
      return { success: true, message: 'Vote recorded' };
    }
  },

  comment: async (debateId: string, content: string): Promise<any> => {
    try {
      return await apiClient.post(`/debates/${debateId}/comment`, { content });
    } catch (error: any) {
      if (!mockFallbackAllowed()) throw error;
      console.log('📊 Using mock mode for debate comment');
      return {
        success: true,
        comment: {
          id: `comment-${Date.now()}`,
          content,
          user: { id: 'current_user', name: 'You', avatar: '' },
          createdAt: new Date().toISOString(),
        },
      };
    }
  },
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
