/**
 * Push notification registration helper.
 * Note: Android push notifications via FCM require google-services.json.
 * Keeping this safe no-op until FCM credentials are configured so local dev builds never crash.
 */
export async function registerPush(): Promise<void> {
  return;
}

export function addNotificationOpenedListener(_onConversation: (conversationId: string) => void): () => void {
  return () => {};
}

export function notificationConversationId(
  response: { notification?: { request?: { content?: { data?: unknown } } } }
): string | null {
  const data = response?.notification?.request?.content?.data as { conversationId?: string } | undefined;
  return data?.conversationId || null;
}
