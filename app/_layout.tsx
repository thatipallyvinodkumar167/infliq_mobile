import React, { Component, type ReactNode, useEffect, useRef, useState } from 'react';
import { Stack, useRouter, useSegments, useRootNavigationState, SplashScreen } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  useFonts,
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
  DMSans_800ExtraBold,
  DMSans_900Black,
} from '@expo-google-fonts/dm-sans';
import {
  Inter_300Light,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet, LogBox, View, Text, TouchableOpacity } from 'react-native';
import { AuthProvider, useAuth } from '../hooks/useAuth';
import { PulseEventsProvider } from '../hooks/usePulseEvents';
import { FollowingProvider } from '../hooks/useFollowing';
import { PostAudioProvider } from '../hooks/usePostAudio';
import { StoriesProvider } from '../hooks/useStories';
import { ScreenBoundary } from '../components/ui/ScreenBoundary';
import { ThemeProvider, useTheme } from '../theme';
import { MotionHost } from '../components/ui/Motion';
import { InfliqToastHost } from '../components/ui/InfliqToast';
import { CommentsHost } from '../components/comments/CommentsHost';
import { InfliqAlertHost } from '../components/ui/InfliqAlert';
import { backgroundService } from '../services/backgroundService';
import { realtime } from '../services/realtimeClient';
import { registerPush, addNotificationOpenedListener } from '../services/pushRegistration';
import CallService from '../services/callService';
import CallManager from '../components/CallManager';
import { applyLanguage, chosen, matchLanguage } from '../i18n/app';
import { usersV2Api } from '../services/infliqApi';
import { preloadSettingsContent } from '../services/content/settingsContentCache';
import * as ScreenOrientation from 'expo-screen-orientation';

LogBox.ignoreLogs(['expo-notifications: Custom sound']);
SplashScreen.preventAutoHideAsync().catch(() => undefined);
ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => undefined);
void preloadSettingsContent();

// In the released app, an error inside a button or timer should not close the whole app.
// Errors while drawing a screen are handled by the boundaries below.
const errorUtils = (globalThis as any).ErrorUtils;
if (!__DEV__ && errorUtils?.setGlobalHandler) {
  errorUtils.setGlobalHandler((error: Error) => console.error('[uncaught]', error?.message, error?.stack));
}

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

  componentDidCatch(error: Error) {
    console.error('[app]', error?.message, error?.stack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Something went wrong</Text>
          <Text style={styles.errorBody}>
            {__DEV__ ? this.state.message : 'Please try again. Your account and posts are not affected.'}
          </Text>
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
          <PulseEventsProvider>
            <StoriesProvider>
              <PostAudioProvider>
                <FollowingProvider>
                  <RootLayoutInner />
                </FollowingProvider>
              </PostAudioProvider>
            </StoriesProvider>
          </PulseEventsProvider>
        </AuthProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  );
}

function RootLayoutInner() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const { theme } = useTheme();
  const router = useRouter();
  // On a new phone, take the language saved in the account. A choice made on this phone always wins.
  useEffect(() => {
    if (!isAuthenticated || isLoading || chosen()) return;
    usersV2Api
      .getPreferences()
      .then((res: any) => {
        if (!chosen()) void applyLanguage(matchLanguage(res?.preferences?.language?.appLanguage) ?? 'en').catch(() => undefined);
      })
      .catch(() => undefined);
  }, [isAuthenticated, isLoading]);

  const [fontsLoaded, fontError] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    DMSans_800ExtraBold,
  DMSans_900Black,
    Inter_300Light,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if ((fontsLoaded || fontError) && !isLoading) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError, isLoading]);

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
    return addNotificationOpenedListener((conversationId) => {
      router.push(`/chat/${conversationId}` as never);
    });
  }, [isAuthenticated, isLoading, user?.id, router]);

  const segments = useSegments();
  const rootNavState = useRootNavigationState();
  const didInitialHomeRedirectRef = useRef(false);

  // Require sign-in on launch: show Splash -> Login when not authenticated, and Home Feed once signed in.
  useEffect(() => {
    if (isLoading || !rootNavState?.key) return;
    const first = segments[0];
    const inAuthGroup =
      first === 'login' ||
      first === 'signup' ||
      first === 'otp';
    // Help and legal pages are public.
    if (!isAuthenticated && !inAuthGroup && first !== 'legal') {
      didInitialHomeRedirectRef.current = false;
      router.replace('/login' as never);
    } else if (isAuthenticated && inAuthGroup) {
      didInitialHomeRedirectRef.current = true;
      router.replace('/(tabs)/explore-screen' as never);
    } else if (isAuthenticated && !didInitialHomeRedirectRef.current) {
      didInitialHomeRedirectRef.current = true;
      if (first === '(tabs)' && (segments.length <= 1 || segments[1] === 'index')) {
        router.replace('/(tabs)/explore-screen' as never);
      }
    }
  }, [isAuthenticated, isLoading, rootNavState?.key, segments, router]);

  return (
    <GestureHandlerRootView style={[styles.container, { backgroundColor: theme.colors.surfaceDefault }]}>
      <CallManager>
        <Stack screenLayout={({ children }) => <ScreenBoundary>{children}</ScreenBoundary>}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="signup" options={{ headerShown: false }} />
          <Stack.Screen name="legal" options={{ headerShown: false }} />
          <Stack.Screen name="account-settings" options={{ headerShown: false }} />
          <Stack.Screen name="edit-profile" options={{ headerShown: false }} />
          <Stack.Screen name="settings" options={{ headerShown: false }} />
          <Stack.Screen name="following-list" options={{ headerShown: false }} />
          <Stack.Screen name="followers-list" options={{ headerShown: false }} />
          <Stack.Screen name="communities" options={{ headerShown: false }} />
          <Stack.Screen name="payments" options={{ headerShown: false }} />
          <Stack.Screen name="notifications" options={{ headerShown: false }} />
          <Stack.Screen name="chat" options={{ headerShown: false }} />
          <Stack.Screen name="chat/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="calls" options={{ headerShown: false }} />
          <Stack.Screen name="live" options={{ headerShown: false }} />
          <Stack.Screen name="live-studio" options={{ headerShown: false }} />
          <Stack.Screen name="map-feed" options={{ headerShown: false }} />
          <Stack.Screen name="explore" options={{ headerShown: false }} />
          <Stack.Screen name="hashtag/[tag]" options={{ headerShown: false }} />
          <Stack.Screen name="search" options={{ headerShown: false }} />
          <Stack.Screen name="search-advanced" options={{ headerShown: false }} />
          <Stack.Screen
            name="comments"
            options={{ headerShown: false, presentation: "transparentModal", animation: "fade", contentStyle: { backgroundColor: "transparent" } }}
          />
          <Stack.Screen name="access" options={{ headerShown: false, animation: "fade" }} />
          <Stack.Screen
            name="create-menu"
            options={{ headerShown: false, presentation: "transparentModal", animation: "none", contentStyle: { backgroundColor: "transparent" } }}
          />
          <Stack.Screen name="vision/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="debate/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="user/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="vision/upload" options={{ headerShown: false, presentation: 'modal' }} />
          <Stack.Screen name="otp/MobileInputScreen" options={{ headerShown: false }} />
          <Stack.Screen name="otp/OtpVerificationScreen" options={{ headerShown: false }} />
          <Stack.Screen name="otp/ForgotPasswordScreen" options={{ headerShown: false }} />
          <Stack.Screen name="otp/ResetPasswordScreen" options={{ headerShown: false }} />
        </Stack>
      </CallManager>
      <CommentsHost />
      <MotionHost />
      <InfliqToastHost />
      <InfliqAlertHost />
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
