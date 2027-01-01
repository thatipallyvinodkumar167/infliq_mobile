import { apiRequest } from './client';

export const engagementApi = {
  likePost(postId: string) {
    return apiRequest<{ success: boolean; liked: boolean; likesCount: number }>(`/engagement/posts/${postId}/like`, { method: 'POST' });
  },
  unlikePost(postId: string) {
    return apiRequest<{ success: boolean; liked: boolean; likesCount: number }>(`/engagement/posts/${postId}/like`, { method: 'DELETE' });
  },
  savePost(postId: string) {
    return apiRequest<{ success: boolean; saved: boolean }>(`/engagement/posts/${postId}/save`, { method: 'POST' });
  },
  unsavePost(postId: string) {
    return apiRequest<{ success: boolean; saved: boolean }>(`/engagement/posts/${postId}/save`, { method: 'DELETE' });
  },
  listSaved() {
    return apiRequest<{ success: boolean; saved: Array<Record<string, unknown>> }>('/engagement/saved');
  },
  sharePost(postId: string, channel: 'in_app' | 'copy_link' | 'whatsapp' | 'external' = 'in_app', recipientIds: string[] = []) {
    return apiRequest<{ success: boolean; sharesCount: number }>(`/engagement/posts/${postId}/share`, {
      method: 'POST',
      body: { channel, recipientIds },
    });
  },
  addComment(postId: string, body: string, parentId?: string) {
    return apiRequest<{ success: boolean; comment: Record<string, unknown> }>(`/engagement/posts/${postId}/comments`, {
      method: 'POST',
      body: { body, parentId },
    });
  },
  listComments(postId: string, sort: 'top' | 'newest' = 'newest', limit = 30, offset = 0) {
    return apiRequest<{ success: boolean; comments: Array<Record<string, unknown>> }>(`/engagement/posts/${postId}/comments?sort=${sort}&limit=${limit}&offset=${offset}`);
  },
  likeComment(commentId: string) {
    return apiRequest<{ success: boolean }>(`/engagement/comments/${commentId}/like`, { method: 'POST' });
  },
  batchMetrics(postIds: string[]) {
    return apiRequest<{
      success: boolean;
      metrics: Record<string, { likesCount: number; commentsCount: number; sharesCount: number; savesCount: number; isLiked: boolean; isSaved: boolean }>;
    }>('/engagement/posts/metrics', { method: 'POST', body: { postIds } });
  },
  myActivity() {
    return apiRequest<{ success: boolean; activity: Record<string, unknown[]> }>('/engagement/activity');
  },
  report(input: {
    targetType: 'post' | 'comment' | 'user' | 'short' | 'story' | 'live' | 'chat';
    targetId: string;
    reason: string;
    details?: string;
  }) {
    return apiRequest<{ success: boolean }>('/engagement/reports', { method: 'POST', body: input });
  },
};

export const paymentApi = {
  createOrder(input: {
    amountMinor: number;
    purpose: 'creator_tip' | 'subscription' | 'boost' | 'badge';
    firstname: string;
    email: string;
    phone: string;
  }) {
    return apiRequest<{
      success: boolean;
      order: Record<string, unknown>;
      checkout: { provider: 'easebuzz'; txnid: string; accessKey: string; paymentUrl: string; live: boolean };
    }>('/payments/orders', { method: 'POST', body: input });
  },
  listOrders() {
    return apiRequest<{ success: boolean; orders: Array<Record<string, unknown>> }>('/payments/orders');
  },
  getOrder(orderId: string) {
    return apiRequest<{ success: boolean; order: Record<string, unknown> }>(`/payments/orders/${orderId}`);
  },
  verifyOrder(orderId: string, easepayid: string, status: 'success' | 'failure' | 'userCancelled' = 'success') {
    return apiRequest<{ success: boolean; order: Record<string, unknown> }>(`/payments/orders/${orderId}/verify`, {
      method: 'POST',
      body: { easepayid, status },
    });
  },
  refundOrder(orderId: string, reason?: string) {
    return apiRequest<{ success: boolean; order: Record<string, unknown> }>(`/payments/orders/${orderId}/refund`, {
      method: 'POST',
      body: { reason },
    });
  },
  easebuzzWebhook(payload: Record<string, unknown>) {
    return apiRequest<{ success: boolean }>('/payments/webhooks/easebuzz', {
      method: 'POST',
      auth: false,
      body: payload,
    });
  },
};
