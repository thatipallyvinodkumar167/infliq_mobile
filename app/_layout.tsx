import React, { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts, Inter_400Regular, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { SplashScreen } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet, LogBox } from 'react-native';

LogBox.ignoreLogs(['expo-notifications: Custom sound']);
import { AuthProvider, useAuth } from '../hooks/useAuth';
import { backgroundService } from '../services/backgroundService';
import { realtime } from '../services/realtimeClient';
import { registerPush, notificationConversationId } from '../services/pushRegistration';
import CallService from '../services/callService';
import CallManager from '../components/CallManager';
import * as Notifications from 'expo-notifications';
import initI18n from '../i18n/config';
import LanguageService from '../services/languageService';
import * as ScreenOrientation from 'expo-screen-orientation';

ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => undefined);

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootLayoutInner />
    </AuthProvider>
  );
}

function RootLayoutInner() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const router = useRouter();
  const [i18nInitialized, setI18nInitialized] = useState(false);

  // Initialize i18n
  useEffect(() => {
    const initializeI18n = async () => {
      try {
        await initI18n();
        await LanguageService.initialize();
        setI18nInitialized(true);
        console.log('[App] i18n initialized');
      } catch (error) {
        console.error('[App] Failed to initialize i18n:', error);
        setI18nInitialized(true); // Continue even if i18n fails
      }
    };
    initializeI18n();
  }, []);

  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_600SemiBold,
  });

  const navigationReady = Boolean(fontsLoaded || fontError) && !isLoading && i18nInitialized;

  useEffect(() => {
    if (navigationReady) {
      SplashScreen.hideAsync();
    }
  }, [navigationReady]);

  // Initialize background services
  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => undefined);
  }, []);

  useEffect(() => {
    backgroundService.start();
    return () => {
      backgroundService.stop();
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated || isLoading || !user?.id) {
      realtime.disconnect();
      return;
    }
    realtime.connect(user.id).catch(() => {});
    CallService.getInstance().initialize(user.id).catch(() => {});
    registerPush().catch(() => {});
    const opened = Notifications.addNotificationResponseReceivedListener((response) => {
      const conversationId = notificationConversationId(response);
      if (conversationId) router.push(`/chat/${conversationId}`);
    });
    return () => opened.remove();
  }, [isAuthenticated, isLoading, user?.id, router]);

  const segments = useSegments();

  useEffect(() => {
    if (isLoading || !navigationReady) return;
    const inAuthGroup = segments[0] === 'login' || segments[0] === 'register' || segments[0] === 'forgot-password';
    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/login');
    } else if (isAuthenticated && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, isLoading, navigationReady, segments, router]);

  if (!navigationReady) {
    return null;
  }

  return (
    <GestureHandlerRootView style={styles.container}>
      <CallManager>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="signup" options={{ headerShown: false }} />
        <Stack.Screen name="chat" options={{ headerShown: false }} />
        <Stack.Screen name="chat/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="calls" options={{ headerShown: false }} />
        <Stack.Screen name="map-feed" options={{ headerShown: false }} />
        <Stack.Screen name="explore" options={{ headerShown: false }} />
        <Stack.Screen name="hashtag/[tag]" options={{ headerShown: false }} />
        <Stack.Screen name="search" options={{ headerShown: false }} />
        <Stack.Screen name="vision/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="vision/upload" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="otp/MobileInputScreen" options={{ headerShown: false }} />
        <Stack.Screen name="otp/OtpVerificationScreen" options={{ headerShown: false }} />
        <Stack.Screen name="otp/ForgotPasswordScreen" options={{ headerShown: false }} />
        <Stack.Screen name="otp/ResetPasswordScreen" options={{ headerShown: false }} />
      </Stack>
      </CallManager>
      <StatusBar style="auto" />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
