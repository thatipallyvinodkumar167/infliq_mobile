import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { messagingAPI } from './realtimeClient';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function voipToken(): Promise<string | undefined> {
  try {
    const Calls = require('expo-callkit-telecom');
    if (Platform.OS !== 'ios' || !Calls.getVoIPPushToken) return undefined;
    await Calls.registerVoIPPush?.();
    const token = await Calls.getVoIPPushToken();
    return typeof token === 'string' ? token : undefined;
  } catch {
    return undefined;
  }
}

/** Registers this install for message alerts and, in a dev build, incoming-call pushes. */
export async function registerPush(): Promise<void> {
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('messages', { name: 'Messages', importance: Notifications.AndroidImportance.HIGH });
    await Notifications.setNotificationChannelAsync('calls', { name: 'Calls', importance: Notifications.AndroidImportance.MAX, sound: 'default' });
  }
  const projectId = Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
  let expoPushToken: string | undefined;
  try {
    const token = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    expoPushToken = token.data;
  } catch {
    expoPushToken = undefined;
  }
  await messagingAPI.registerDevice({
    platform: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
    ...(expoPushToken ? { expoPushToken } : {}),
    ...(await voipToken().then((token) => (token ? { voipToken: token } : {}))),
    appVersion: Constants.expoConfig?.version,
  });
}

export function notificationConversationId(response: Notifications.NotificationResponse): string | null {
  const data = response.notification.request.content.data as { conversationId?: string; type?: string } | undefined;
  return data?.conversationId || null;
}
