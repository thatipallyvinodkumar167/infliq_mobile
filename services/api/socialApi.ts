import { apiRequest } from './client';
import type { UserSummary } from './authApi';

export const socialApi = {
  follow(targetUserId: string) {
    return apiRequest<{ success: boolean; following: boolean }>(`/social/follow/${targetUserId}`, { method: 'POST' });
  },
  unfollow(targetUserId: string) {
    return apiRequest<{ success: boolean; following: boolean }>(`/social/follow/${targetUserId}`, { method: 'DELETE' });
  },
  getFollowers(userId: string, limit = 50, offset = 0) {
    return apiRequest<{ success: boolean; followers: UserSummary[] }>(`/social/followers/${userId}?limit=${limit}&offset=${offset}`);
  },
  getFollowing(userId: string, limit = 50, offset = 0) {
    return apiRequest<{ success: boolean; following: UserSummary[] }>(`/social/following/${userId}?limit=${limit}&offset=${offset}`);
  },
  getStats(userId: string) {
    return apiRequest<{ success: boolean; followersCount: number; followingCount: number }>(`/social/stats/${userId}`);
  },
  sendRequest(targetUserId: string) {
    return apiRequest<{ success: boolean; request: Record<string, unknown> }>(`/social/requests/${targetUserId}`, { method: 'POST' });
  },
  getIncomingRequests() {
    return apiRequest<{ success: boolean; count: number; requests: Array<Record<string, unknown>> }>('/social/requests/incoming');
  },
  acceptRequest(requestId: string) {
    return apiRequest<{ success: boolean }>(`/social/requests/${requestId}/accept`, { method: 'POST' });
  },
  rejectRequest(requestId: string) {
    return apiRequest<{ success: boolean }>(`/social/requests/${requestId}/reject`, { method: 'POST' });
  },
  getPrivacy() {
    return apiRequest<{ success: boolean; privacy: Record<string, unknown> }>('/social/privacy');
  },
  updatePrivacy(patch: Record<string, unknown>) {
    return apiRequest<{ success: boolean; privacy: Record<string, unknown> }>('/social/privacy', { method: 'PATCH', body: patch });
  },
  listCommunities(params?: { category?: string; q?: string }) {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.q) qs.set('q', params.q);
    return apiRequest<{ success: boolean; communities: Array<Record<string, unknown>> }>(`/social/communities?${qs.toString()}`);
  },
  joinCommunity(communityId: string) {
    return apiRequest<{ success: boolean }>(`/social/communities/${communityId}/join`, { method: 'POST' });
  },
  leaveCommunity(communityId: string) {
    return apiRequest<{ success: boolean }>(`/social/communities/${communityId}/leave`, { method: 'DELETE' });
  },
  block(targetUserId: string) {
    return apiRequest<{ success: boolean }>(`/social/block/${targetUserId}`, { method: 'POST' });
  },
  mute(targetUserId: string) {
    return apiRequest<{ success: boolean }>(`/social/mute/${targetUserId}`, { method: 'POST' });
  },
};
