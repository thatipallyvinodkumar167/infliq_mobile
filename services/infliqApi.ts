import { apiClient, apiOrigin } from './api';

// Complete typed client for Infliq API v2.1.0 (https://16.112.220.169.sslip.io/docs/#/)

export type OtpChannel = 'email' | 'phone';
export type OtpPurpose = 'register' | 'reset_password' | 'login' | 'verify_contact';
export type PostType = 'post' | 'short' | 'story' | 'vision' | 'ghost_note' | 'verified_voice';
export type PostVisibility = 'public' | 'followers' | 'private';
export type ReactionType = 'like' | 'love' | 'fire' | 'laugh' | 'clap' | 'wow';
export type ShareChannel = 'in_app' | 'copy_link' | 'whatsapp' | 'external';
export type AccountType = 'personal' | 'creator' | 'business';

export const healthApi = {
  check: async () => {
    const res = await fetch(`${apiOrigin()}/health`);
    if (!res.ok) throw new Error(`Health check failed: HTTP ${res.status}`);
    return res.json() as Promise<{ service: string; status: string; ts: string }>;
  },
};

export const authV2Api = {
  sendOtp: (payload: { channel: OtpChannel; target: string; purpose: OtpPurpose }) =>
    apiClient.post('/auth/otp/send', payload),

  verifyOtp: (payload: { target: string; purpose: OtpPurpose; code: string }) =>
    apiClient.post('/auth/otp/verify', payload),

  register: (payload: {
    name?: string;
    username: string;
    email?: string;
    phone?: string;
    password: string;
    otp?: string;
  }) => apiClient.post('/auth/register', payload),

  login: (payload: { identifier: string; password: string; rememberMe?: boolean }) =>
    apiClient.post('/auth/login', { rememberMe: true, ...payload }),

  refresh: (refreshToken: string) => apiClient.post('/auth/refresh', { refreshToken }),

  logout: () => apiClient.post('/auth/logout', {}),

  forgotPassword: (payload: { identifier?: string; target?: string; channel?: OtpChannel }) =>
    apiClient.post('/auth/forgot-password', payload),

  resetPassword: (payload: { target: string; code: string; newPassword: string }) =>
    apiClient.post('/auth/reset-password', payload),

  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    apiClient.post('/auth/change-password', payload),

  getSessions: () => apiClient.get('/auth/sessions'),
  revokeAllOtherSessions: () => apiClient.delete('/auth/sessions'),
  revokeSession: (sessionId: string) => apiClient.delete(`/auth/sessions/${sessionId}`),
};

export const usersV2Api = {
  getMe: () => apiClient.get('/users/me'),
  updateMe: (payload: {
    name?: string;
    username?: string;
    email?: string;
    phone?: string;
    location?: string;
    bio?: string;
    avatar?: string;
  }) => apiClient.patch('/users/me', payload),

  getUserById: (id: string) => apiClient.get(`/users/${id}`),

  getSecurity: () => apiClient.get('/users/me/security'),
  updateSecurity: (payload: { twoFactorEnabled?: boolean; loginAlertsEnabled?: boolean }) =>
    apiClient.patch('/users/me/security', payload),

  getPreferences: () => apiClient.get('/users/me/preferences'),
  updateNotificationPreferences: (
    payload: Partial<
      Record<
        | 'pauseAll'
        | 'pushLikesComments'
        | 'pushMessagesCalls'
        | 'pushFollowersRequests'
        | 'pushLiveVideo'
        | 'pushRecommendations'
        | 'emailNotifications',
        boolean
      >
    >,
  ) => apiClient.patch('/users/me/preferences/notifications', payload),
  updateLanguage: (appLanguage: string) =>
    apiClient.patch('/users/me/preferences/language', { appLanguage }),
  updateAccessibility: (
    payload: Partial<
      Record<
        'increaseContrast' | 'reduceMotion' | 'autoplayVideos' | 'showCaptions' | 'imageDescriptions',
        boolean
      >
    >,
  ) => apiClient.patch('/users/me/preferences/accessibility', payload),

  getVerificationRequest: () => apiClient.get('/users/me/verification-request'),
  submitVerificationRequest: (payload: {
    category?: string;
    documentUrl?: string;
    reason?: string;
    socialLinks?: string[];
  }) => apiClient.post('/users/me/verification-request', payload),

  updateAccountType: (accountType: AccountType) =>
    apiClient.patch('/users/me/account-type', { accountType }),
  requestDataExport: () => apiClient.post('/users/me/data-export', {}),
  getDataExports: () => apiClient.get('/users/me/data-export'),
  deactivateAccount: () => apiClient.post('/users/me/deactivate', {}),
  requestAccountDeletion: (reason?: string) =>
    apiClient.post('/users/me/delete-request', { reason }),
};

export const socialV2Api = {
  follow: (targetUserId: string) => apiClient.post(`/social/follow/${targetUserId}`, {}),
  unfollow: (targetUserId: string) => apiClient.delete(`/social/follow/${targetUserId}`),
  getFollowers: (userId: string) => apiClient.get(`/social/followers/${userId}`),
  getFollowing: (userId: string) => apiClient.get(`/social/following/${userId}`),
  getStats: (userId: string) => apiClient.get(`/social/stats/${userId}`),

  sendRequest: (targetUserId: string) => apiClient.post(`/social/requests/${targetUserId}`, {}),
  getIncomingRequests: () => apiClient.get('/social/requests/incoming'),
  getOutgoingRequests: () => apiClient.get('/social/requests/outgoing'),
  acceptRequest: (requestId: string) => apiClient.post(`/social/requests/${requestId}/accept`, {}),
  rejectRequest: (requestId: string) => apiClient.post(`/social/requests/${requestId}/reject`, {}),

  getPrivacy: () => apiClient.get('/social/privacy'),
  updatePrivacy: (payload: Record<string, any>) => apiClient.patch('/social/privacy', payload),

  getBlocked: () => apiClient.get('/social/blocked'),
  getMuted: () => apiClient.get('/social/muted'),

  createCommunity: (payload: { name: string; description?: string; isPrivate?: boolean }) =>
    apiClient.post('/social/communities', payload),
  listCommunities: () => apiClient.get('/social/communities'),
  listMyCommunities: () => apiClient.get('/social/communities/mine'),
  joinCommunity: (id: string) => apiClient.post(`/social/communities/${id}/join`, {}),
  leaveCommunity: (id: string) => apiClient.delete(`/social/communities/${id}/leave`),
  getCommunityMembers: (id: string) => apiClient.get(`/social/communities/${id}/members`),
};

export const mediaV2Api = {
  presign: (payload: { kind: 'image' | 'video'; mimeType: string; sizeBytes: number }) =>
    apiClient.post('/media/presign', payload),
  complete: (mediaId: string) => apiClient.post(`/media/${mediaId}/complete`, {}),
  getStatus: (mediaId: string) => apiClient.get(`/media/${mediaId}`),
};

export const postsV2Api = {
  create: (payload: {
    type: PostType;
    caption?: string;
    visibility?: PostVisibility;
    mediaIds?: string[];
  }) => apiClient.post('/posts', payload),

  list: (query?: { type?: PostType; authorId?: string; category?: string }) => {
    const qs = new URLSearchParams();
    if (query?.type) qs.set('type', query.type);
    if (query?.authorId) qs.set('authorId', query.authorId);
    if (query?.category) qs.set('category', query.category);
    const s = qs.toString();
    return apiClient.get(`/posts${s ? `?${s}` : ''}`);
  },
  listStories: () => apiClient.get('/posts/stories'),
  listShorts: () => apiClient.get('/posts/shorts'),
  listVision: () => apiClient.get('/posts/vision'),
  listGhostNotes: () => apiClient.get('/posts/ghost-notes'),
  listArchived: () => apiClient.get('/posts/archived'),
  getById: (id: string) => apiClient.get(`/posts/${id}`),
  update: (id: string, payload: { caption?: string; archived?: boolean; visibility?: PostVisibility }) =>
    apiClient.patch(`/posts/${id}`, payload),
  remove: (id: string) => apiClient.delete(`/posts/${id}`),
  incrementView: (id: string) => apiClient.post(`/posts/${id}/view`, {}),
};

export const feedV2Api = {
  home: () => apiClient.get('/feed/home'),
  verified: () => apiClient.get('/feed/verified'),
  globalPulse: () => apiClient.get('/feed/global-pulse'),
  ghostNotes: () => apiClient.get('/feed/ghost-notes'),
  explore: (tab: 'all' | 'verified' | 'ghost_note' = 'all', category?: string) => {
    const qs = new URLSearchParams({ tab });
    if (category) qs.set('category', category);
    return apiClient.get(`/feed/explore?${qs.toString()}`);
  },
  shorts: () => apiClient.get('/feed/shorts'),
  vision: (category?: string) =>
    apiClient.get(`/feed/vision${category ? `?category=${encodeURIComponent(category)}` : ''}`),
};

export const engagementV2Api = {
  likePost: (postId: string) => apiClient.post(`/engagement/posts/${postId}/like`, {}),
  unlikePost: (postId: string) => apiClient.delete(`/engagement/posts/${postId}/like`),
  getPostLikes: (postId: string) => apiClient.get(`/engagement/posts/${postId}/likes`),
  reactPost: (postId: string, reaction: ReactionType) =>
    apiClient.post(`/engagement/posts/${postId}/react`, { reaction }),
  removeReaction: (postId: string) => apiClient.delete(`/engagement/posts/${postId}/react`),
  savePost: (postId: string) => apiClient.post(`/engagement/posts/${postId}/save`, {}),
  unsavePost: (postId: string) => apiClient.delete(`/engagement/posts/${postId}/save`),
  getSaved: () => apiClient.get('/engagement/saved'),
  sharePost: (postId: string, channel: ShareChannel = 'in_app') =>
    apiClient.post(`/engagement/posts/${postId}/share`, { channel }),
  addComment: (postId: string, body: string, parentId?: string) =>
    apiClient.post(`/engagement/posts/${postId}/comments`, { body, ...(parentId ? { parentId } : {}) }),
  getComments: (postId: string, sort: 'top' | 'newest' = 'top') =>
    apiClient.get(`/engagement/posts/${postId}/comments?sort=${sort}`),
  likeComment: (commentId: string) => apiClient.post(`/engagement/comments/${commentId}/like`, {}),
  unlikeComment: (commentId: string) => apiClient.delete(`/engagement/comments/${commentId}/like`),
  batchMetrics: (postIds: string[]) => apiClient.post('/engagement/posts/metrics', { postIds }),
  getActivity: () => apiClient.get('/engagement/activity'),
  report: (payload: { targetType: 'post' | 'comment' | 'user'; targetId: string; reason: string }) =>
    apiClient.post('/engagement/reports', payload),
};

export const paymentsV2Api = {
  createOrder: (payload: {
    amountMinor: number;
    purpose: 'creator_tip' | 'subscription' | 'boost' | 'badge';
    firstname: string;
    email: string;
    phone: string;
  }) => apiClient.post('/payments/orders', payload),
  listOrders: () => apiClient.get('/payments/orders'),
  getOrder: (id: string) => apiClient.get(`/payments/orders/${id}`),
  verifyOrder: (id: string, payload: Record<string, any>) =>
    apiClient.post(`/payments/orders/${id}/verify`, payload),
  refundOrder: (id: string, reason?: string) =>
    apiClient.post(`/payments/orders/${id}/refund`, { reason }),
  easebuzzWebhook: (payload: Record<string, any>) =>
    apiClient.post('/payments/webhooks/easebuzz', payload),
};

export const adminV2Api = {
  bootstrap: (payload: { email: string; password: string; name?: string }) =>
    apiClient.post('/admin/bootstrap', payload),
  login: (payload: { email: string; password: string }) =>
    apiClient.post('/admin/login', payload),
  getDashboard: () => apiClient.get('/admin/dashboard'),
  listUsers: () => apiClient.get('/admin/users'),
  updateUserStatus: (id: string, status: 'active' | 'suspended' | 'banned') =>
    apiClient.post(`/admin/users/${id}/status`, { status }),
  toggleUserVerification: (id: string, verified: boolean) =>
    apiClient.post(`/admin/users/${id}/verification`, { verified }),
  listVerificationRequests: () => apiClient.get('/admin/verification-requests'),
  reviewVerificationRequest: (id: string, decision: 'approve' | 'reject', note?: string) =>
    apiClient.post(`/admin/verification-requests/${id}/review`, { decision, note }),
  removePost: (id: string, reason?: string) =>
    apiClient.post(`/admin/posts/${id}/remove`, { reason }),
  listReports: () => apiClient.get('/admin/reports'),
  resolveReport: (id: string, action: 'resolve' | 'dismiss', note?: string) =>
    apiClient.post(`/admin/reports/${id}`, { action, note }),
  getAuditLogs: () => apiClient.get('/admin/audit-logs'),
};
