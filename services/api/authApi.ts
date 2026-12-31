import * as SecureStore from 'expo-secure-store';
import { apiRequest, tokenStorage } from './client';

export interface UserSummary {
  id: string;
  username: string;
  name: string;
  avatar: string | null;
  isVerified: boolean;
  accountStatus: string;
}

export interface FullUserProfile extends UserSummary {
  email: string | null;
  phone: string | null;
  location: string;
  bio: string;
  isPrivate: boolean;
  accountType: 'personal' | 'creator' | 'business';
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: string;
}

export interface AuthResponse {
  success: boolean;
  user: UserSummary;
  sessionId?: string;
  twoFactorRequired?: boolean;
  accessToken: string;
  refreshToken: string;
}

export const authApi = {
  sendOtp(target: string, purpose: 'register' | 'reset_password' | 'login' | 'verify_contact') {
    const channel = target.includes('@') ? 'email' : 'phone';
    return apiRequest<{ success: boolean; expiresInSeconds: number; devCode?: string }>('/auth/otp/send', {
      method: 'POST',
      auth: false,
      body: { channel, target, purpose },
    });
  },

  verifyOtp(target: string, purpose: 'register' | 'reset_password' | 'login' | 'verify_contact', code: string) {
    return apiRequest<{ success: boolean; verified: boolean; verificationToken?: string }>('/auth/otp/verify', {
      method: 'POST',
      auth: false,
      body: { target, purpose, code },
    });
  },

  async firebaseVerifyPhone(input: {
    idToken: string;
    username?: string;
    name?: string;
    email?: string;
    password?: string;
    createNew?: boolean;
  }) {
    const res = await apiRequest<{
      success: boolean;
      isNewUser?: boolean;
      phoneVerified?: boolean;
      accountSelectionRequired?: boolean;
      selectionToken?: string;
      accounts?: Array<{ id: string; username: string; name?: string }>;
      accessToken?: string;
      refreshToken?: string;
      sessionId?: string;
      user?: UserSummary;
    }>('/auth/firebase/verify-phone', {
      method: 'POST',
      auth: false,
      body: input,
    });
    if (res.accessToken) {
      await tokenStorage.saveTokens(res.accessToken, res.refreshToken || '', res.sessionId);
      await SecureStore.setItemAsync('accessToken', res.accessToken).catch(() => {});
      if (res.refreshToken) await SecureStore.setItemAsync('refreshToken', res.refreshToken).catch(() => {});
    }
    return res;
  },

  async register(input: {
    username: string;
    phone?: string;
    email?: string;
    otp?: string;
    verificationToken?: string;
    firebaseIdToken?: string;
    password: string;
    confirmPassword?: string;
    name?: string;
  }) {
    const res = await apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      auth: false,
      body: input,
    });
    await tokenStorage.saveTokens(res.accessToken, res.refreshToken, res.sessionId);
    await SecureStore.setItemAsync('accessToken', res.accessToken).catch(() => {});
    if (res.refreshToken) await SecureStore.setItemAsync('refreshToken', res.refreshToken).catch(() => {});
    return res;
  },

  async login(input: { identifier: string; password: string; rememberMe?: boolean }) {
    const res = await apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      auth: false,
      body: input,
    });
    await tokenStorage.saveTokens(res.accessToken, res.refreshToken, res.sessionId);
    await SecureStore.setItemAsync('accessToken', res.accessToken).catch(() => {});
    if (res.refreshToken) await SecureStore.setItemAsync('refreshToken', res.refreshToken).catch(() => {});
    return res;
  },

  async logout() {
    const refreshToken = await tokenStorage.getRefreshToken();
    await apiRequest('/auth/logout', { method: 'POST', auth: false, body: { refreshToken } }).catch(() => {});
    await tokenStorage.clear();
  },

  forgotPassword(identifier: string) {
    return apiRequest<{ success: boolean; message: string; devCode?: string }>('/auth/forgot-password', {
      method: 'POST',
      auth: false,
      body: { identifier },
    });
  },

  resetPassword(input: { identifier: string; code: string; newPassword: string; confirmPassword?: string; userId?: string }) {
    return apiRequest<{ success: boolean; message: string }>('/auth/reset-password', {
      method: 'POST',
      auth: false,
      body: input,
    });
  },

  changePassword(input: { currentPassword: string; newPassword: string; confirmPassword: string }) {
    return apiRequest<{ success: boolean; message: string }>('/auth/change-password', {
      method: 'POST',
      body: input,
    });
  },

  // Profile & Personal Information
  getMe() {
    return apiRequest<{ success: boolean; user: FullUserProfile }>('/users/me');
  },

  updateMe(patch: Partial<Pick<FullUserProfile, 'name' | 'username' | 'email' | 'phone' | 'location' | 'bio' | 'avatar' | 'isPrivate'>>) {
    return apiRequest<{ success: boolean; user: FullUserProfile }>('/users/me', {
      method: 'PATCH',
      body: patch,
    });
  },

  getPublicProfile(userId: string) {
    return apiRequest<{ success: boolean; user: FullUserProfile }>(`/users/${userId}`);
  },

  // Security & Sessions
  getSecurityOverview() {
    return apiRequest<{ success: boolean; security: Record<string, unknown>; sessions: Array<Record<string, unknown>> }>('/users/me/security');
  },

  updateSecurity(patch: { twoFactorEnabled?: boolean; loginAlertsEnabled?: boolean }) {
    return apiRequest<{ success: boolean; security: Record<string, unknown> }>('/users/me/security', {
      method: 'PATCH',
      body: patch,
    });
  },

  revokeSession(sessionId: string) {
    return apiRequest<{ success: boolean }>(`/auth/sessions/${sessionId}`, { method: 'DELETE' });
  },

  revokeAllOtherSessions(keepSessionId?: string) {
    return apiRequest<{ success: boolean }>('/auth/sessions', { method: 'DELETE', body: { keepSessionId } });
  },

  // Preferences (Notifications, Language, Accessibility)
  getPreferences() {
    return apiRequest<{ success: boolean; preferences: Record<string, unknown> }>('/users/me/preferences');
  },

  updateNotificationPreferences(patch: Record<string, boolean>) {
    return apiRequest<{ success: boolean; notifications: Record<string, boolean> }>('/users/me/preferences/notifications', {
      method: 'PATCH',
      body: patch,
    });
  },

  updateLanguage(appLanguage: string) {
    return apiRequest<{ success: boolean; language: { appLanguage: string } }>('/users/me/preferences/language', {
      method: 'PATCH',
      body: { appLanguage },
    });
  },

  updateAccessibility(patch: Record<string, boolean>) {
    return apiRequest<{ success: boolean; accessibility: Record<string, boolean> }>('/users/me/preferences/accessibility', {
      method: 'PATCH',
      body: patch,
    });
  },

  // Verified Badge & Account Tools
  getVerificationStatus() {
    return apiRequest<{ success: boolean; isVerified: boolean; checklist: Record<string, boolean>; latestRequest: Record<string, unknown> | null }>('/users/me/verification-request');
  },

  submitVerificationRequest(input: {
    fullName: string;
    category: 'creator' | 'public_figure' | 'brand' | 'media';
    documentType: 'passport' | 'national_id' | 'drivers_license' | 'business_doc';
    documentUrl: string;
    notes?: string;
  }) {
    return apiRequest<{ success: boolean; request: Record<string, unknown> }>('/users/me/verification-request', {
      method: 'POST',
      body: input,
    });
  },

  updateAccountType(accountType: 'personal' | 'creator' | 'business') {
    return apiRequest<{ success: boolean; accountType: string }>('/users/me/account-type', {
      method: 'PATCH',
      body: { accountType },
    });
  },

  requestDataExport(format: 'json' | 'html' = 'json') {
    return apiRequest<{ success: boolean; export: Record<string, unknown> }>('/users/me/data-export', {
      method: 'POST',
      body: { format },
    });
  },

  deactivateAccount() {
    return apiRequest<{ success: boolean; status: string }>('/users/me/deactivate', { method: 'POST' });
  },

  requestAccountDeletion(password: string, reason?: string) {
    return apiRequest<{ success: boolean; status: string; scheduledFor: string }>('/users/me/delete-request', {
      method: 'POST',
      body: { password, reason },
    });
  },
};
