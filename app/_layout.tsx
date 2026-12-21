import React, { Component, type ReactNode, useEffect, useState } from 'react';
import { Stack, useRouter, useSegments, SplashScreen } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts, Inter_400Regular, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet, LogBox, View, Text, TouchableOpacity } from 'react-native';
import { AuthProvider, useAuth } from '../hooks/useAuth';
import { ThemeProvider, useTheme } from '../theme';
import { backgroundService } from '../services/backgroundService';
import { realtime } from '../services/realtimeClient';
import { registerPush, notificationConversationId } from '../services/pushRegistration';
import CallService from '../services/callService';
import CallManager from '../components/CallManager';
import * as Notifications from 'expo-notifications';
import initI18n from '../i18n/config';
import LanguageService from '../services/languageService';
import * as ScreenOrientation from 'expo-screen-orientation';

LogBox.ignoreLogs(['expo-notifications: Custom sound']);
ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => undefined);

export const unstable_settings = {
  anchor: '(tabs)',
};

class AppErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; message: string }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Something went wrong</Text>
          <Text style={styles.errorBody}>{this.state.message}</Text>
          <TouchableOpacity
            style={styles.errorBtn}
            onPress={() => this.setState({ hasError: false, message: '' })}
          >
            <Text style={styles.errorBtnText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function RootLayout() {
  return (
    <AppErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <RootLayoutInner />
        </AuthProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  );
}

function RootLayoutInner() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const { theme } = useTheme();
  const router = useRouter();
  const [i18nInitialized, setI18nInitialized] = useState(false);

  useEffect(() => {
    const initializeI18n = async () => {
      try {
        await initI18n();
        await LanguageService.initialize();
        setI18nInitialized(true);
      } catch {
        setI18nInitialized(true);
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
      if (conversationId) router.push(`/chat/${conversationId}` as never);
    });
    return () => opened.remove();
  }, [isAuthenticated, isLoading, user?.id, router]);

  const segments = useSegments();

  useEffect(() => {
    if (isLoading || !navigationReady) return;
    const first = segments[0];
    const inAuthGroup =
      first === 'login' ||
      first === 'signup' ||
      first === 'register' ||
      first === 'forgot-password' ||
      first === 'otp';
    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/login' as never);
    } else if (isAuthenticated && inAuthGroup) {
      router.replace('/(tabs)' as never);
    }
  }, [isAuthenticated, isLoading, navigationReady, segments, router]);

  if (!navigationReady) {
    return null;
  }

  return (
    <GestureHandlerRootView style={[styles.container, { backgroundColor: theme.colors.surfaceDefault }]}>
      <CallManager>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="signup" options={{ headerShown: false }} />
          <Stack.Screen name="account-settings" options={{ headerShown: false }} />
          <Stack.Screen name="following-list" options={{ headerShown: false }} />
          <Stack.Screen name="notifications" options={{ headerShown: false }} />
          <Stack.Screen name="chat" options={{ headerShown: false }} />
          <Stack.Screen name="chat/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="calls" options={{ headerShown: false }} />
          <Stack.Screen name="live" options={{ headerShown: false }} />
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
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    backgroundColor: '#0B0F1A',
    gap: 12,
  },
  errorTitle: { color: '#F8FAFC', fontSize: 20, fontWeight: '700' },
  errorBody: { color: '#9CA3AF', fontSize: 14, textAlign: 'center' },
  errorBtn: {
    backgroundColor: '#5F03FF',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 6,
  },
  errorBtnText: { color: '#FFFFFF', fontWeight: '700' },
});
