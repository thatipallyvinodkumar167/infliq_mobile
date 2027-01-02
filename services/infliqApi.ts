import { localize } from '../i18n/app';
import { apiClient, apiOrigin } from './api';

/** Page size the server uses for posts, shorts and home when no limit is sent. */
export const POSTS_PAGE_SIZE = 20;
export const PEOPLE_PAGE_SIZE = 50;
export const COMMENTS_PAGE_SIZE = 30;

/** Adds `offset` for the second page onwards. */
const withOffset = (path: string, offset = 0) =>
  offset > 0 ? `${path}${path.includes('?') ? '&' : '?'}offset=${offset}` : path;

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
    verificationToken?: string;
    firebaseIdToken?: string;
  }) => apiClient.post('/auth/register', payload),

  login: (payload: { identifier: string; password: string; rememberMe?: boolean }) =>
    apiClient.post('/auth/login', { rememberMe: true, ...payload }),

  checkUsername: (username: string) =>
    apiClient.get(`/auth/check-username?username=${encodeURIComponent(username.trim())}`),

  verify2faLogin: (payload: { challengeToken: string; code: string }) =>
    apiClient.post('/auth/login/2fa/verify', payload),

  selectAccount: (payload: { selectionToken: string; userId: string }) =>
    apiClient.post('/auth/login/select-account', payload),

  firebaseVerifyPhone: (
    idToken: string,
    extra?: { username?: string; name?: string; email?: string; password?: string; createNew?: boolean }
  ) => apiClient.post('/auth/firebase/verify-phone', { idToken, ...extra }),

  refresh: (refreshToken: string) => apiClient.post('/auth/refresh', { refreshToken }),

  logout: () => apiClient.post('/auth/logout', {}),

  forgotPassword: (payload: { identifier?: string; target?: string; channel?: OtpChannel }) =>
    apiClient.post('/auth/forgot-password', payload),

  resetPassword: (payload: { target: string; code: string; newPassword: string }) =>
    apiClient.post('/auth/reset-password', payload),

  changePassword: (payload: { currentPassword: string; newPassword: string; confirmPassword?: string }) =>
    apiClient.post('/auth/change-password', { confirmPassword: payload.newPassword, ...payload }),

  getSessions: () => apiClient.get('/auth/sessions'),
  revokeAllOtherSessions: () => apiClient.delete('/auth/sessions'),
  revokeSession: (sessionId: string) => apiClient.delete(`/auth/sessions/${sessionId}`),
  generate2faRecoveryCodes: () => apiClient.post('/auth/2fa/recovery-codes', {}),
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
  getHighlights: (userId: string) => apiClient.get(`/users/${encodeURIComponent(userId)}/highlights`),
  getByUsername: (username: string) =>
    apiClient.get(`/users/by-username/${encodeURIComponent(username.replace(/^@/, '').trim())}`),
  search: (q: string) => apiClient.get(`/users/search?q=${encodeURIComponent(q.trim())}`),

  getSecurity: () => apiClient.get('/users/me/security'),
  getSecurityEmails: () => apiClient.get('/users/me/security/emails'),
  updateSecurity: (payload: {
    twoFactorEnabled?: boolean;
    loginAlertsEnabled?: boolean;
    recoveryEmail?: string;
    recoveryPhone?: string;
  }) => apiClient.patch('/users/me/security', payload),

  getTimeSpent: () => apiClient.get('/users/me/time-spent'),
  logTimeSpent: (seconds: number) => apiClient.post('/users/me/time-spent', { seconds }),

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
    > & { textSize?: 'small' | 'medium' | 'large' | 'xlarge' },
  ) => apiClient.patch('/users/me/preferences/accessibility', payload),
  updateDataSaver: (dataSaver: boolean) =>
    apiClient.patch('/users/me/preferences/data-saver', { dataSaver }),

  getVerificationRequest: () => apiClient.get('/users/me/verification-request'),
  submitVerificationRequest: (payload: {
    category?: string;
    documentUrl?: string;
    reason?: string;
    socialLinks?: string[];
  }) => apiClient.post('/users/me/verification-request', payload),
  updateVerificationVisibility: (showVerifiedBadge: boolean) =>
    apiClient.patch('/users/me/verification-visibility', { showVerifiedBadge }),

  updateAccountType: (accountType: AccountType) =>
    apiClient.patch('/users/me/account-type', { accountType }),
  requestDataExport: () => apiClient.post('/users/me/data-export', {}),
  getDataExports: () => apiClient.get('/users/me/data-export'),
  deactivateAccount: () => apiClient.post('/users/me/deactivate', {}),
  requestAccountDeletion: (reason?: string) =>
    apiClient.post('/users/me/delete-request', { reason }),
  cancelAccountDeletion: () => apiClient.delete('/users/me/delete-request'),
};

export const socialV2Api = {
  follow: (targetUserId: string) => apiClient.post(`/social/follow/${targetUserId}`, {}),
  unfollow: (targetUserId: string) => apiClient.delete(`/social/follow/${targetUserId}`),
  getFollowers: (userId: string, offset = 0) => apiClient.get(withOffset(`/social/followers/${userId}`, offset)),
  getFollowing: (userId: string, offset = 0) => apiClient.get(withOffset(`/social/following/${userId}`, offset)),
  getStats: (userId: string) => apiClient.get(`/social/stats/${userId}`),

  sendRequest: (targetUserId: string) => apiClient.post(`/social/requests/${targetUserId}`, {}),
  getIncomingRequests: () => apiClient.get('/social/requests/incoming'),
  getNewRequests: () => apiClient.get('/social/requests/new'),
  getOutgoingRequests: () => apiClient.get('/social/requests/outgoing'),
  acceptRequest: (requestId: string) => apiClient.post(`/social/requests/${requestId}/accept`, {}),
  rejectRequest: (requestId: string) => apiClient.post(`/social/requests/${requestId}/reject`, {}),

  getSuggestions: () => apiClient.get('/social/suggestions'),

  getPrivacy: () => apiClient.get('/social/privacy'),
  updatePrivacy: (payload: Record<string, any>) => apiClient.patch('/social/privacy', payload),

  getBlocked: () => apiClient.get('/social/blocked'),
  blockUser: (targetUserId: string) => apiClient.post(`/social/block/${targetUserId}`, {}),
  unblockUser: (targetUserId: string) => apiClient.delete(`/social/block/${targetUserId}`),
  getMuted: () => apiClient.get('/social/muted'),
  muteUser: (targetUserId: string) => apiClient.post(`/social/mute/${targetUserId}`, {}),
  unmuteUser: (targetUserId: string) => apiClient.delete(`/social/mute/${targetUserId}`),
  getCloseFriends: () => apiClient.get('/social/close-friends'),
  addCloseFriend: (targetUserId: string) => apiClient.post(`/social/close-friends/${targetUserId}`, {}),
  removeCloseFriend: (targetUserId: string) => apiClient.delete(`/social/close-friends/${targetUserId}`),
  getRestricted: () => apiClient.get('/social/restricted'),
  restrictUser: (targetUserId: string) => apiClient.post(`/social/restrict/${targetUserId}`, {}),
  unrestrictUser: (targetUserId: string) => apiClient.delete(`/social/restrict/${targetUserId}`),

  createCommunity: (payload: {
    name: string;
    description?: string;
    category?: string;
    iconUrl?: string;
    coverUrl?: string;
    isPrivate?: boolean;
  }) => apiClient.post('/social/communities', payload),
  listCommunities: () => apiClient.get('/social/communities'),
  listMyCommunities: () => apiClient.get('/social/communities/mine'),
  listBookmarkedCommunities: () => apiClient.get('/social/communities/bookmarked'),
  bookmarkCommunity: (id: string) => apiClient.post(`/social/communities/${id}/bookmark`, {}),
  unbookmarkCommunity: (id: string) => apiClient.delete(`/social/communities/${id}/bookmark`),
  joinCommunity: (id: string) => apiClient.post(`/social/communities/${id}/join`, {}),
  leaveCommunity: (id: string) => apiClient.delete(`/social/communities/${id}/leave`),
  getCommunityMembers: (id: string) => apiClient.get(`/social/communities/${id}/members`),
  updateCommunityMemberRole: (id: string, userId: string, role: string) =>
    apiClient.patch(`/social/communities/${id}/members/${userId}/role`, { role }),
  removeCommunityMember: (id: string, userId: string) =>
    apiClient.delete(`/social/communities/${id}/members/${userId}`),
  getCommunityRequests: (id: string) => apiClient.get(`/social/communities/${id}/requests`),
  requestJoinCommunity: (id: string) => apiClient.post(`/social/communities/${id}/requests`, {}),
  approveCommunityRequest: (id: string, reqId: string) =>
    apiClient.post(`/social/communities/${id}/requests/${reqId}/approve`, {}),
};

export const mediaV2Api = {
  presign: (payload: { kind: 'image' | 'video'; mimeType: string; sizeBytes: number }) =>
    apiClient.post('/media/presign', payload),
  complete: (mediaId: string) => apiClient.post(`/media/${mediaId}/complete`, {}),
  getStatus: (mediaId: string) => apiClient.get(`/media/${mediaId}`),
  initMultipart: (payload: { mimeType: string; sizeBytes: number; partSizeBytes?: number }) =>
    apiClient.post('/media/multipart/init', payload),
  getMultipartPartUrl: (mediaId: string, partNumber: number) =>
    apiClient.post(`/media/multipart/${mediaId}/part-url`, { partNumber }),
  completeMultipart: (mediaId: string, parts: Array<{ partNumber: number; eTag: string }>) =>
    apiClient.post(`/media/multipart/${mediaId}/complete`, { parts }),
  abortMultipart: (mediaId: string) => apiClient.post(`/media/multipart/${mediaId}/abort`, {}),
  listAudioTracks: (q?: string) =>
    apiClient.get(`/media/audio-tracks${q ? `?q=${encodeURIComponent(q.trim())}` : ''}`),
  listTrendingAudioTracks: () => apiClient.get('/media/audio-tracks/trending'),
};

export const postsV2Api = {
  create: (payload: {
    type: PostType;
    caption?: string;
    visibility?: PostVisibility;
    mediaIds?: string[];
  }) => apiClient.post('/posts', payload),

  list: (query?: { type?: PostType; authorId?: string; category?: string; offset?: number }) => {
    const qs = new URLSearchParams();
    if (query?.type) qs.set('type', query.type);
    if (query?.authorId) qs.set('authorId', query.authorId);
    if (query?.category) qs.set('category', query.category);
    const s = qs.toString();
    return apiClient.get(withOffset(`/posts${s ? `?${s}` : ''}`, query?.offset));
  },
  listStories: () => apiClient.get('/posts/stories'),
  listStoriesArchive: () => apiClient.get('/posts/stories/archive'),
  search: (q: string) => apiClient.get(`/posts/search?q=${encodeURIComponent(q.trim())}`),
  listShorts: () => apiClient.get('/posts/shorts'),
  listVision: () => apiClient.get('/posts/vision'),
  listGhostNotes: () => apiClient.get('/posts/ghost-notes'),
  listArchived: () => apiClient.get('/posts/archived'),
  getById: (id: string) => apiClient.get(`/posts/${id}`),
  update: (
    id: string,
    payload: {
      caption?: string;
      archived?: boolean;
      visibility?: PostVisibility;
      hideLikeCount?: boolean;
      hideShareCount?: boolean;
      commentsDisabled?: boolean;
    },
  ) => apiClient.patch(`/posts/${id}`, payload),
  remove: (id: string) => apiClient.delete(`/posts/${id}`),
  incrementView: (id: string) => apiClient.post(`/posts/${id}/view`, {}),
  getViewers: (id: string) => apiClient.get(`/posts/${id}/viewers`),
  createHighlight: (payload: { title: string; storyIds: string[]; coverUrl?: string }) =>
    apiClient.post('/posts/highlights', payload),
  updateHighlight: (id: string, payload: { title?: string; storyIds?: string[]; coverUrl?: string }) =>
    apiClient.patch(`/posts/highlights/${id}`, payload),
  deleteHighlight: (id: string) => apiClient.delete(`/posts/highlights/${id}`),
  listDrafts: () => apiClient.get('/posts/drafts'),
  createDraft: (payload: Record<string, any>) => apiClient.post('/posts/drafts', payload),
  updateDraft: (id: string, payload: Record<string, any>) => apiClient.patch(`/posts/drafts/${id}`, payload),
  deleteDraft: (id: string) => apiClient.delete(`/posts/drafts/${id}`),
  listScheduled: () => apiClient.get('/posts/scheduled'),
  createScheduled: (payload: Record<string, any>) => apiClient.post('/posts/scheduled', payload),
  deleteScheduled: (id: string) => apiClient.delete(`/posts/scheduled/${id}`),
};

export const feedV2Api = {
  home: (offset = 0) => apiClient.get(withOffset('/feed/home', offset)),
  verified: () => apiClient.get('/feed/verified'),
  globalPulse: () => apiClient.get('/feed/global-pulse'),
  ghostNotes: () => apiClient.get('/feed/ghost-notes'),
  explore: (tab: 'all' | 'verified' | 'ghost_note' = 'all', category?: string) => {
    const qs = new URLSearchParams({ tab });
    if (category) qs.set('category', category);
    return apiClient.get(`/feed/explore?${qs.toString()}`);
  },
  shorts: (offset = 0) => apiClient.get(withOffset('/feed/shorts', offset)),
  vision: (category?: string) =>
    apiClient.get(`/feed/vision${category ? `?category=${encodeURIComponent(category)}` : ''}`),
};

export const engagementV2Api = {
  likePost: (postId: string) => apiClient.post(`/engagement/posts/${postId}/like`, {}),
  unlikePost: (postId: string) => apiClient.delete(`/engagement/posts/${postId}/like`),
  repostPost: (postId: string) => apiClient.post(`/engagement/posts/${postId}/repost`, {}),
  unrepostPost: (postId: string) => apiClient.delete(`/engagement/posts/${postId}/repost`),
  getPostLikes: (postId: string) => apiClient.get(`/engagement/posts/${postId}/likes`),
  reactPost: (postId: string, reaction: ReactionType) =>
    apiClient.post(`/engagement/posts/${postId}/react`, { reaction }),
  removeReaction: (postId: string) => apiClient.delete(`/engagement/posts/${postId}/react`),
  savePost: (postId: string) => apiClient.post(`/engagement/posts/${postId}/save`, {}),
  unsavePost: (postId: string) => apiClient.delete(`/engagement/posts/${postId}/save`),
  getSaved: () => apiClient.get('/engagement/saved'),
  getLiked: () => apiClient.get('/engagement/liked'),
  sharePost: (postId: string, channel: ShareChannel = 'in_app') =>
    apiClient.post(`/engagement/posts/${postId}/share`, { channel }),
  addComment: (postId: string, body: string, parentId?: string) =>
    apiClient.post(`/engagement/posts/${postId}/comments`, { body, ...(parentId ? { parentId } : {}) }),
  getComments: (postId: string, sort: 'top' | 'newest' = 'top', parentId?: string, offset = 0) =>
    apiClient.get(
      withOffset(
        `/engagement/posts/${postId}/comments?sort=${sort}${parentId ? `&parentId=${encodeURIComponent(parentId)}` : ''}`,
        offset,
      ),
    ),
  deleteComment: (commentId: string) => apiClient.delete(`/engagement/comments/${commentId}`),
  addStoryComment: (storyId: string, body: string, parentId?: string) =>
    apiClient.post(`/engagement/stories/${storyId}/comments`, { body, ...(parentId ? { parentId } : {}) }),
  getStoryComments: (storyId: string) => apiClient.get(`/engagement/stories/${storyId}/comments`),
  deleteStoryComment: (storyId: string, commentId: string) =>
    apiClient.delete(`/engagement/stories/${storyId}/comments/${commentId}`),
  likeComment: (commentId: string) => apiClient.post(`/engagement/comments/${commentId}/like`, {}),
  unlikeComment: (commentId: string) => apiClient.delete(`/engagement/comments/${commentId}/like`),
  batchMetrics: (postIds: string[]) => apiClient.post('/engagement/posts/metrics', { postIds }),
  getActivity: () => apiClient.get('/engagement/activity'),
  report: (payload: {
    targetType: 'post' | 'comment' | 'user' | 'short' | 'story' | 'live' | 'chat';
    targetId: string;
    reason: string;
    details?: string;
  }) => apiClient.post('/engagement/reports', payload),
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

export const searchV2Api = {
  global: (q: string, type: 'all' | 'users' | 'posts' | 'communities' = 'all') =>
    apiClient.get(`/search?q=${encodeURIComponent(q.trim())}&type=${encodeURIComponent(type)}`),
};

export const notificationsV2Api = {
  list: (offset = 0, limit = 30) => {
    const qs = new URLSearchParams({ limit: String(limit) });
    if (offset) qs.set('offset', String(offset));
    return apiClient.get(`/notifications?${qs.toString()}`);
  },
  unreadCount: () => apiClient.get('/notifications/unread-count'),
  markRead: (id: string) => apiClient.patch(`/notifications/${id}/read`, {}),
  markAllRead: () => apiClient.patch('/notifications/read-all', {}),
  remove: (id: string) => apiClient.delete(`/notifications/${id}`),
  streamUrl: () => `${apiOrigin()}/api/notifications/stream`,
  registerDevice: (payload: { token: string; platform: 'android' | 'ios' | 'web' }) =>
    apiClient.post('/notifications/devices', payload),
  unregisterDevice: (token: string) => apiClient.delete('/notifications/devices', { token }),
  sendTestPush: () => apiClient.post('/notifications/test-push', {}),
};

export const supportV2Api = {
  createTicket: (payload: { subject: string; description: string; category?: string }) =>
    apiClient.post('/support/tickets', payload),
  listTickets: () => apiClient.get('/support/tickets'),
  getTicket: (id: string) => apiClient.get(`/support/tickets/${id}`),
};

export const eventsV2Api = {
  list: (query?: { city?: string; category?: string; q?: string; fromDate?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (query?.city) qs.set('city', query.city);
    if (query?.category) qs.set('category', query.category);
    if (query?.q) qs.set('q', query.q);
    if (query?.fromDate) qs.set('fromDate', query.fromDate);
    if (query?.limit) qs.set('limit', String(query.limit));
    const s = qs.toString();
    return apiClient.get(`/events${s ? `?${s}` : ''}`);
  },
  create: (payload: Record<string, any>) => apiClient.post('/events', payload),
  getById: (id: string) => apiClient.get(`/events/${id}`),
  book: (id: string) => apiClient.post(`/events/${id}/book`, {}),
  cancelBooking: (id: string) => apiClient.delete(`/events/${id}/book`),
};

export const hashtagsV2Api = {
  trending: () => apiClient.get('/hashtags/trending'),
  posts: (tag: string) => apiClient.get(`/hashtags/${encodeURIComponent(tag.replace(/^#/, ''))}/posts`),
  follow: (tag: string) => apiClient.post(`/hashtags/${encodeURIComponent(tag.replace(/^#/, ''))}/follow`, {}),
  unfollow: (tag: string) => apiClient.delete(`/hashtags/${encodeURIComponent(tag.replace(/^#/, ''))}/follow`),
};

export const analyticsV2Api = {
  overview: () => apiClient.get('/analytics/overview'),
  postAnalytics: (postId: string) => apiClient.get(`/analytics/posts/${postId}`),
};

export const debatesV2Api = {
  list: () => apiClient.get('/debates'),
  create: (payload: { topic?: string; title?: string; description?: string; options: string[]; category?: string; closesAt?: string }) =>
    apiClient.post('/debates', {
      ...payload,
      topic: payload.topic ?? payload.title,
    }),
  getById: (id: string) => apiClient.get(`/debates/${id}`),
  vote: (id: string, optionIndexOrId: number | string) =>
    apiClient.post(
      `/debates/${id}/vote`,
      typeof optionIndexOrId === 'number' || /^\d+$/.test(String(optionIndexOrId))
        ? { optionIndex: Number(optionIndexOrId) }
        : { optionId: optionIndexOrId },
    ),
  addComment: (id: string, body: string) => apiClient.post(`/debates/${id}/comments`, { body }),
};

export const visionV2Api = {
  publish: (payload: {
    title: string;
    description?: string;
    mediaId: string;
    thumbnailMediaId?: string;
    category?: string;
    durationSeconds?: number;
    chapters?: Array<{ title: string; startSeconds: number }>;
  }) => apiClient.post('/vision', payload),
  list: (params?: {
    category?: string;
    hashtag?: string;
    authorId?: string;
    q?: string;
    sort?: 'newest' | 'most_viewed';
    limit?: number;
    offset?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.hashtag) qs.set('hashtag', params.hashtag);
    if (params?.authorId) qs.set('authorId', params.authorId);
    if (params?.q) qs.set('q', params.q);
    if (params?.sort) qs.set('sort', params.sort);
    if (params?.limit != null) qs.set('limit', String(params.limit));
    if (params?.offset != null) qs.set('offset', String(params.offset));
    const s = qs.toString();
    return apiClient.get(`/vision${s ? `?${s}` : ''}`);
  },
  continueWatching: () => apiClient.get('/vision/continue-watching'),
  getById: (id: string) => apiClient.get(`/vision/${id}`),
  saveProgress: (id: string, payload: { positionSeconds: number; watchedSeconds?: number; durationSeconds?: number }) =>
    apiClient.post(`/vision/${id}/progress`, {
      positionSeconds: payload.positionSeconds,
      ...(payload.durationSeconds != null ? { durationSeconds: payload.durationSeconds } : {}),
    }),
};

export const contentV2Api = {
  getAppConfig: (platform: 'android' | 'ios', version: string) =>
    apiClient.get(`/content/app-config?platform=${encodeURIComponent(platform)}&version=${encodeURIComponent(version)}`),
  getBanners: (platform: 'mobile' | 'web' = 'mobile') =>
    apiClient.get(`/content/banners?platform=${encodeURIComponent(platform)}`),
  getSettingsBundle: () => apiClient.get('/content/settings'),
  getPolicies: () => apiClient.get('/content/policies').then(localize),
  getPolicy: (slug: string) => apiClient.get(`/content/policies/${encodeURIComponent(slug)}`).then(localize),
  getFaqs: (params?: { q?: string; category?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.category) qs.set('category', params.category);
    const s = qs.toString();
    return apiClient.get(`/content/faqs${s ? `?${s}` : ''}`).then(localize);
  },
  getHelpTopics: (q?: string) =>
    apiClient.get(`/content/help-topics${q ? `?q=${encodeURIComponent(q)}` : ''}`).then(localize),
  getHelpTopic: (slug: string) => apiClient.get(`/content/help-topics/${encodeURIComponent(slug)}`).then(localize),
  getAbout: () => apiClient.get('/content/about').then(localize),
  legalUrl: (slug?: string) => `https://16.112.220.169.sslip.io/legal${slug ? `/${encodeURIComponent(slug)}` : ''}`,
  deleteAccountWebUrl: () => 'https://16.112.220.169.sslip.io/delete-account',
};
