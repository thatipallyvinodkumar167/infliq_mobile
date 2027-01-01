import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { authAPI, authApi, onAuthTokenChange, tokenStorage } from '../services/api';
import { onSessionExpired, onTokenRefreshed, startSessionLifecycle } from '../services/auth/sessionManager';
import { authV2Api } from '../services/infliqApi';
import { messagingAPI, realtime } from '../services/realtimeClient';
import { appStore } from '../store';
import { otpService } from '../services/otpService';
import type { LoginResponse, RegisterResponse } from '../types';

/** Stands in for the signed-in user's id when the server could not be reached at start. */
export const PLACEHOLDER_USER_ID = 'session';
const USER_RETRY_MS = 20_000;

interface User {
  id: string;
  username: string;
  email: string;
  name: string;
  avatar: string;
  bio: string;
  followers: number;
  following: number;
  isVerified: boolean;
  isOnline?: boolean;
  location?: string;
  website?: string;
  isPrivate?: boolean;
  // Personal Information
  phoneNumber?: string;
  dateOfBirth?: string;
  gender?: 'male' | 'female' | 'other' | 'prefer-not-to-say';
  nationality?: string;
  occupation?: string;
  education?: string;
  relationshipStatus?: 'single' | 'in-relationship' | 'married' | 'divorced' | 'widowed' | 'prefer-not-to-say';
  // Privacy Settings
  showEmail?: boolean;
  showPhoneNumber?: boolean;
  showDateOfBirth?: boolean;
  showLocation?: boolean;
  // Notification Settings
  pushNotifications?: boolean;
  emailNotifications?: boolean;
  smsNotifications?: boolean;
  // Account Settings
  twoFactorEnabled?: boolean;
  accountStatus?: 'active' | 'suspended' | 'deleted';
  // Badge Information
  hasGoldBadge?: boolean;
  goldBadgeExpiresAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

function useAuthState() {
  const [authState, setAuthState] = useState<AuthState>({
    user: null,
    isLoading: true,
    isAuthenticated: false,
  });

  // Check if user is already logged in (supports both Phase 1 tokenStorage and legacy AsyncStorage)
  const checkAuthStatus = useCallback(async () => {
    try {
      const v1Token = await tokenStorage.getAccessToken();
      if (v1Token) {
        try {
          const me = await authApi.getMe();
          const u = me.user;
          const mappedUser: User = {
            id: u.id,
            username: u.username,
            email: u.email || '',
            name: u.name || u.username,
            avatar: u.avatar || '',
            bio: u.bio || '',
            followers: 0,
            following: 0,
            isVerified: Boolean(u.isVerified),
            location: u.location || '',
            isPrivate: Boolean(u.isPrivate),
            phoneNumber: u.phone || undefined,
            createdAt: u.createdAt,
          };
          await AsyncStorage.setItem('auth_token', v1Token).catch(() => {});
          await AsyncStorage.setItem('user_data', JSON.stringify(mappedUser)).catch(() => {});
          setAuthState({
            user: mappedUser,
            isLoading: false,
            isAuthenticated: true,
          });
          return;
        } catch {
          // The server ended this session while we asked: stay signed out.
          if (!(await tokenStorage.getAccessToken())) {
            setAuthState({ user: null, isLoading: false, isAuthenticated: false });
            return;
          }
          // Fallback to cached user if offline while token is present
          const cachedUser = await AsyncStorage.getItem('user_data');
          if (cachedUser) {
            setAuthState({
              user: JSON.parse(cachedUser),
              isLoading: false,
              isAuthenticated: true,
            });
            return;
          }
          setAuthState({
            user: {
              id: PLACEHOLDER_USER_ID,
              username: 'infliq_user',
              email: '',
              name: 'INFLIQ User',
              avatar: '',
              bio: '',
              followers: 0,
              following: 0,
              isVerified: false,
            },
            isLoading: false,
            isAuthenticated: true,
          });
          return;
        }
      }

      const token = await AsyncStorage.getItem('auth_token');
      const userData = await AsyncStorage.getItem('user_data');
      
      if (token && userData) {
        const user = JSON.parse(userData);
        
        // Also ensure tokens are in SecureStore for Socket.IO
        try {
          const existingToken = await SecureStore.getItemAsync('accessToken');
          const existingUserId = await SecureStore.getItemAsync('userId');
          
          if (!existingToken && token) {
            await SecureStore.setItemAsync('accessToken', token);
          }
          if (!existingUserId && user.id) {
            await SecureStore.setItemAsync('userId', user.id || user.userId || '');
          }
        } catch (error) {
          console.warn('[useAuth] Failed to sync to SecureStore:', error);
        }
        
        setAuthState({
          user,
          isLoading: false,
          isAuthenticated: true,
        });
      } else {
        setAuthState({
          user: null,
          isLoading: false,
          isAuthenticated: false,
        });
      }
    } catch (error) {
      console.error('Error checking auth status:', error);
      setAuthState({
        user: null,
        isLoading: false,
        isAuthenticated: false,
      });
    }
  }, []);

  useEffect(() => {
    checkAuthStatus();
    const stopLifecycle = startSessionLifecycle();
    const unsubscribeTokens = onAuthTokenChange(() => {
      checkAuthStatus();
    });
    const unsubscribeRefresh = onTokenRefreshed((token) => {
      void realtime.syncAccessToken(token);
    });
    const unsubscribeExpired = onSessionExpired(() => {
      realtime.disconnect();
      appStore.getState().resetEngagementState();
      setAuthState({
        user: null,
        isLoading: false,
        isAuthenticated: false,
      });
    });
    return () => {
      stopLifecycle();
      unsubscribeTokens();
      unsubscribeRefresh();
      unsubscribeExpired();
    };
  }, [checkAuthStatus]);

  // Login function
  const login = useCallback(async (email: string, password: string, rememberMe = true) => {
    try {
      setAuthState(prev => ({ ...prev, isLoading: true }));
      
      const response: any = await authAPI.login(email, password, undefined, undefined, rememberMe);
      if (response?.twoFactorRequired && response?.challengeToken) {
        setAuthState(prev => ({ ...prev, isLoading: false }));
        return {
          success: false,
          twoFactorRequired: true,
          challengeToken: String(response.challengeToken),
        };
      }
      if (!response?.accessToken && response?.selectionToken) {
        setAuthState(prev => ({ ...prev, isLoading: false }));
        return { success: false, selectionToken: String(response.selectionToken), accounts: response.accounts };
      }
      
      // Store tokens in unified SecureStore + arm proactive refresh timer
      if (response.accessToken) {
        await tokenStorage.saveTokens(response.accessToken, response.refreshToken || '', response.sessionId, {
          silent: true,
        });
      }
      if (response.user) {
        await AsyncStorage.setItem('user_data', JSON.stringify(response.user));
        // Also store userId in SecureStore for Socket.IO
        try {
          await SecureStore.setItemAsync('userId', response.user.id || response.user.userId || '');
        } catch (error) {
          console.warn('[useAuth] Failed to store userId in SecureStore:', error);
        }
      }
      
      setAuthState({
        user: response.user || null,
        isLoading: false,
        isAuthenticated: true,
      });
      
      return { success: true, user: response.user };
    } catch (error: any) {
      setAuthState(prev => ({ ...prev, isLoading: false }));
      return { 
        success: false, 
        error: error.message || 'Login failed' 
      };
    }
  }, []);

  const verify2fa = useCallback(async (challengeToken: string, code: string) => {
    try {
      setAuthState(prev => ({ ...prev, isLoading: true }));
      const response: any = await authV2Api.verify2faLogin({ challengeToken, code });
      if (response?.accessToken) {
        await tokenStorage.saveTokens(
          response.accessToken,
          response.refreshToken || '',
          response.sessionId,
          { silent: true },
        );
      }
      if (response?.user) {
        await AsyncStorage.setItem('user_data', JSON.stringify(response.user));
        await SecureStore.setItemAsync('userId', response.user.id || response.user.userId || '').catch(() => {});
      }
      setAuthState({
        user: response?.user || null,
        isLoading: false,
        isAuthenticated: true,
      });
      return { success: true, user: response?.user };
    } catch (error: any) {
      setAuthState(prev => ({ ...prev, isLoading: false }));
      return { success: false, error: error?.message || '2FA verification failed' };
    }
  }, []);

  /** One login can own several accounts: opens the one that was picked. */
  const selectAccount = useCallback(async (selectionToken: string, userId: string) => {
    try {
      const response: any = await authV2Api.selectAccount({ selectionToken, userId });
      if (response?.twoFactorRequired && response?.challengeToken) {
        return { success: false, twoFactorRequired: true, challengeToken: String(response.challengeToken) };
      }
      if (!response?.accessToken) return { success: false, error: 'Unable to open this account. Please log in again.' };
      await tokenStorage.saveTokens(response.accessToken, response.refreshToken || '', response.sessionId, { silent: true });
      if (response.user) {
        await AsyncStorage.setItem('user_data', JSON.stringify(response.user));
        await SecureStore.setItemAsync('userId', response.user.id || response.user.userId || '').catch(() => {});
      }
      setAuthState({ user: response.user || null, isLoading: false, isAuthenticated: true });
      return { success: true, user: response.user };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Unable to open this account.' };
    }
  }, []);

  // Register function
  const register = useCallback(async (userData: {
    username: string;
    email: string;
    password: string;
    name: string;
  }) => {
    try {
      setAuthState(prev => ({ ...prev, isLoading: true }));
      
      const response: RegisterResponse = await authAPI.register(userData);
      
      // Store tokens in unified SecureStore + arm proactive refresh timer
      if (response.accessToken) {
        await tokenStorage.saveTokens(
          response.accessToken,
          String((response as any).refreshToken || ''),
          (response as any).sessionId,
          { silent: true },
        );
      }
      if (response.user) {
        await AsyncStorage.setItem('user_data', JSON.stringify(response.user));
        // Also store userId in SecureStore for Socket.IO
        try {
          await SecureStore.setItemAsync('userId', response.user.id || response.user.userId || '');
        } catch (error) {
          console.warn('[useAuth] Failed to store userId in SecureStore:', error);
        }
      }
      
      setAuthState({
        user: response.user || null,
        isLoading: false,
        isAuthenticated: true,
      });
      
      return { success: true, user: response.user };
    } catch (error: any) {
      setAuthState(prev => ({ ...prev, isLoading: false }));
      return { 
        success: false, 
        error: error.message || 'Registration failed' 
      };
    }
  }, []);

  // Logout function
  const logout = useCallback(async () => {
    try {
      // Call API logout endpoint first
      try {
        await messagingAPI.revokeDevice();
      } catch { /* device may never have registered */ }
      realtime.disconnect();
      appStore.getState().resetEngagementState();
      try {
        await authAPI.logout();
      } catch (apiError) {
        // Continue with local logout even if API call fails
        console.log('API logout failed, continuing with local logout:', apiError);
      }
      
      // Clear all AsyncStorage items
      const keysToRemove = [
        'auth_token',
        'user_data',
        'local_posts',
        'local_fliqs',
        'infliq_chats',
        'infliq_messages',
        'saved_posts',
        'follow_data',
      ];
      
      // Remove all keys
      await Promise.all(keysToRemove.map(key => AsyncStorage.removeItem(key)));
      
      // Clear unified token storage & scheduled refresh timer
      await tokenStorage.clear().catch(() => {});
      try {
        await SecureStore.deleteItemAsync('userId');
      } catch (error) {
        console.warn('[useAuth] Failed to clear SecureStore:', error);
      }
      
      // Also try to remove all keys (in case there are other stored items)
      try {
        const allKeys = await AsyncStorage.getAllKeys();
        const userSpecificKeys = allKeys.filter(key => 
          !key.startsWith('infliq_stories_state_') &&
          !key.startsWith('infliq_story_archive_') &&
          !key.startsWith('infliq_highlight_snapshots_') &&
          !key.startsWith('infliq_highlights_') &&
          !key.startsWith('infliq_bookings_') &&
          (key.startsWith('infliq_') || 
          key.startsWith('user_') ||
          key.includes('auth') ||
          key.includes('token') ||
          key.includes('message') ||
          key.includes('chat') ||
          key.includes('follow'))
        );
        if (userSpecificKeys.length > 0) {
          await Promise.all(userSpecificKeys.map(key => AsyncStorage.removeItem(key)));
        }
      } catch (error) {
        console.log('Error clearing additional keys:', error);
      }
      
      // Clear OTP data
      try {
        await otpService.clearAllOTPData();
      } catch (error) {
        console.log('Error clearing OTP data:', error);
      }
      
      // Update auth state
      setAuthState({
        user: null,
        isLoading: false,
        isAuthenticated: false,
      });
      
      return { success: true };
    } catch (error: any) {
      console.error('Logout error:', error);
      // Even if there's an error, clear the auth state
      setAuthState({
        user: null,
        isLoading: false,
        isAuthenticated: false,
      });
      return { 
        success: false, 
        error: error.message || 'Logout failed' 
      };
    }
  }, []);

  // Update user data
  const updateUser = useCallback(async (updatedUser: User) => {
    try {
      await AsyncStorage.setItem('user_data', JSON.stringify(updatedUser));
      
      setAuthState(prev => ({
        ...prev,
        user: updatedUser,
      }));
      
      return { success: true };
    } catch (error: any) {
      return { 
        success: false, 
        error: error.message || 'Failed to update user data' 
      };
    }
  }, []);

  // OTP Functions
  const sendOTP = useCallback(async (phoneNumber: string) => {
    try {
      setAuthState(prev => ({ ...prev, isLoading: true }));
      
      const response = await otpService.sendOTP(phoneNumber);
      
      setAuthState(prev => ({ ...prev, isLoading: false }));
      
      return response;
    } catch (error: any) {
      setAuthState(prev => ({ ...prev, isLoading: false }));
      return { 
        success: false, 
        error: error.message || 'Failed to send OTP' 
      };
    }
  }, []);

  const verifyOTP = useCallback(async (otpCode: string) => {
    try {
      setAuthState(prev => ({ ...prev, isLoading: true }));
      
      const response = await otpService.verifyOTP(otpCode);
      
      setAuthState(prev => ({ ...prev, isLoading: false }));
      
      return response;
    } catch (error: any) {
      setAuthState(prev => ({ ...prev, isLoading: false }));
      return { 
        success: false, 
        error: error.message || 'Failed to verify OTP' 
      };
    }
  }, []);

  const resendOTP = useCallback(async () => {
    try {
      setAuthState(prev => ({ ...prev, isLoading: true }));
      
      const response = await otpService.resendOTP();
      
      setAuthState(prev => ({ ...prev, isLoading: false }));
      
      return response;
    } catch (error: any) {
      setAuthState(prev => ({ ...prev, isLoading: false }));
      return { 
        success: false, 
        error: error.message || 'Failed to resend OTP' 
      };
    }
  }, []);

  const loginWithOTP = useCallback(async (phoneNumber: string, otpCode: string) => {
    try {
      setAuthState(prev => ({ ...prev, isLoading: true }));
      
      const response = await otpService.loginWithOTP(phoneNumber, otpCode);
      
      if (response.success && response.accessToken && response.user) {
        await tokenStorage.saveTokens(
          response.accessToken,
          String((response as any).refreshToken || ''),
          undefined,
          { silent: true },
        );
        await AsyncStorage.setItem('user_data', JSON.stringify(response.user));
        try {
          await SecureStore.setItemAsync('userId', response.user.id || response.user.userId || '');
        } catch (error) {
          console.warn('[useAuth] Failed to store in SecureStore:', error);
        }
        
        setAuthState({
          user: response.user,
          isLoading: false,
          isAuthenticated: true,
        });
        
        return { success: true, user: response.user };
      } else {
        setAuthState(prev => ({ ...prev, isLoading: false }));
        return { 
          success: false, 
          error: response.error || 'Login failed' 
        };
      }
    } catch (error: any) {
      setAuthState(prev => ({ ...prev, isLoading: false }));
      return { 
        success: false, 
        error: error.message || 'Login failed' 
      };
    }
  }, []);

  const registerWithOTP = useCallback(async (userData: {
    username: string;
    email: string;
    password: string;
    name: string;
    phoneNumber: string;
    otpCode: string;
  }) => {
    try {
      setAuthState(prev => ({ ...prev, isLoading: true }));
      
      const response = await otpService.registerWithOTP(userData);
      
      if (response.success && response.accessToken && response.user) {
        await tokenStorage.saveTokens(
          response.accessToken,
          String((response as any).refreshToken || ''),
          undefined,
          { silent: true },
        );
        await AsyncStorage.setItem('user_data', JSON.stringify(response.user));
        try {
          await SecureStore.setItemAsync('userId', response.user.id || response.user.userId || '');
        } catch (error) {
          console.warn('[useAuth] Failed to store in SecureStore:', error);
        }
        
        setAuthState({
          user: response.user,
          isLoading: false,
          isAuthenticated: true,
        });
        
        return { success: true, user: response.user };
      } else {
        setAuthState(prev => ({ ...prev, isLoading: false }));
        return { 
          success: false, 
          error: response.error || 'Registration failed' 
        };
      }
    } catch (error: any) {
      setAuthState(prev => ({ ...prev, isLoading: false }));
      return { 
        success: false, 
        error: error.message || 'Registration failed' 
      };
    }
  }, []);

  // No request for "my" content can work with the placeholder id, so keep asking for the real user.
  const hasPlaceholderUser = authState.user?.id === PLACEHOLDER_USER_ID;
  useEffect(() => {
    if (!hasPlaceholderUser) return;
    const timer = setInterval(checkAuthStatus, USER_RETRY_MS);
    return () => clearInterval(timer);
  }, [hasPlaceholderUser, checkAuthStatus]);

  const hasOTPSession = useCallback(async () => {
    return await otpService.hasOTPSession();
  }, []);

  const getStoredPhoneNumber = useCallback(async () => {
    return await otpService.getStoredPhoneNumber();
  }, []);

  const clearOTPData = useCallback(async () => {
    await otpService.clearAllOTPData();
  }, []);

  return {
    ...authState,
    login,
    verify2fa,
    selectAccount,
    register,
    logout,
    updateUser,
    checkAuthStatus,
    // OTP Functions
    sendOTP,
    verifyOTP,
    resendOTP,
    loginWithOTP,
    registerWithOTP,
    hasOTPSession,
    getStoredPhoneNumber,
    clearOTPData,
  };
}

type AuthApi = ReturnType<typeof useAuthState>;
const AUTH_CONTEXT_KEY = '__INFLIQ_AUTH_CONTEXT__';
const AuthContext: React.Context<AuthApi | null> =
  ((globalThis as Record<string, unknown>)[AUTH_CONTEXT_KEY] as React.Context<AuthApi | null> | undefined) ??
  (((globalThis as Record<string, unknown>)[AUTH_CONTEXT_KEY] = createContext<AuthApi | null>(null)) as React.Context<AuthApi | null>);

/** One auth state for the whole app, so login, logout and sockets stay in step. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const value = useAuthState();
  return React.createElement(AuthContext.Provider, { value }, children);
}

export function useAuth(): AuthApi {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}