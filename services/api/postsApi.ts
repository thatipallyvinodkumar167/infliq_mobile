import { apiRequest } from './client';

export const postsApi = {
  presignUpload(input: { kind: 'image' | 'video'; mimeType: string; sizeBytes: number }) {
    return apiRequest<{ success: boolean; mediaId: string; s3Key: string; uploadUrl: string; cdnUrl: string }>('/media/presign', {
      method: 'POST',
      body: input,
    });
  },
  completeUpload(mediaId: string) {
    return apiRequest<{ success: boolean; mediaId: string; status: string }>(`/media/${mediaId}/complete`, { method: 'POST' });
  },
  getMediaStatus(mediaId: string) {
    return apiRequest<{ success: boolean; media: Record<string, unknown> }>(`/media/${mediaId}`);
  },
  createPost(input: Record<string, unknown>) {
    return apiRequest<{ success: boolean; post: Record<string, unknown> }>('/posts', { method: 'POST', body: input });
  },
  listStories() {
    return apiRequest<{ success: boolean; stories: Array<Record<string, unknown>> }>('/posts/stories');
  },
  listShorts(limit = 20, offset = 0) {
    return apiRequest<{ success: boolean; shorts: Array<Record<string, unknown>> }>(`/posts/shorts?limit=${limit}&offset=${offset}`);
  },
  listVision(category?: string, limit = 20, offset = 0) {
    const qs = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (category) qs.set('category', category);
    return apiRequest<{ success: boolean; videos: Array<Record<string, unknown>> }>(`/posts/vision?${qs.toString()}`);
  },
  listGhostNotes(limit = 20, offset = 0) {
    return apiRequest<{ success: boolean; ghostNotes: Array<Record<string, unknown>> }>(`/posts/ghost-notes?limit=${limit}&offset=${offset}`);
  },
  listArchived() {
    return apiRequest<{ success: boolean; posts: Array<Record<string, unknown>> }>('/posts/archived');
  },
  getPost(postId: string) {
    return apiRequest<{ success: boolean; post: Record<string, unknown> }>(`/posts/${postId}`);
  },
  recordView(postId: string) {
    return apiRequest<{ success: boolean }>(`/posts/${postId}/view`, { method: 'POST', auth: false });
  },
  deletePost(postId: string) {
    return apiRequest<{ success: boolean }>(`/posts/${postId}`, { method: 'DELETE' });
  },
};

export const feedApi = {
  getHome(limit = 20, offset = 0) {
    return apiRequest<{ success: boolean; source: string; posts: Array<Record<string, unknown>> }>(`/feed/home?limit=${limit}&offset=${offset}`);
  },
  getVerified(limit = 20, offset = 0) {
    return apiRequest<{ success: boolean; posts: Array<Record<string, unknown>> }>(`/feed/verified?limit=${limit}&offset=${offset}`);
  },
  getGlobalPulse(limit = 20, offset = 0) {
    return apiRequest<{ success: boolean; posts: Array<Record<string, unknown>> }>(`/feed/global-pulse?limit=${limit}&offset=${offset}`);
  },
  getGhostNotes(limit = 20, offset = 0) {
    return apiRequest<{ success: boolean; posts: Array<Record<string, unknown>> }>(`/feed/ghost-notes?limit=${limit}&offset=${offset}`);
  },
  getExplore(tab?: string, category?: string, limit = 24, offset = 0) {
    const qs = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (tab) qs.set('tab', tab);
    if (category) qs.set('category', category);
    return apiRequest<{ success: boolean; posts: Array<Record<string, unknown>> }>(`/feed/explore?${qs.toString()}`);
  },
  getShorts(limit = 20, offset = 0) {
    return apiRequest<{ success: boolean; shorts: Array<Record<string, unknown>> }>(`/feed/shorts?limit=${limit}&offset=${offset}`);
  },
  getVision(category?: string, limit = 20, offset = 0) {
    const qs = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (category) qs.set('category', category);
    return apiRequest<{ success: boolean; videos: Array<Record<string, unknown>> }>(`/feed/vision?${qs.toString()}`);
  },
};
