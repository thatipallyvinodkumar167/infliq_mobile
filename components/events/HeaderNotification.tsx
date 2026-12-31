import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { useAuth } from '../../hooks/useAuth';
import { useEventsBooking } from '../../hooks/useEventsBooking';
import { notificationsV2Api } from '../../services/infliqApi';
import { appStore, useAppStore } from '../../store';
import { infliqFonts, useTheme } from '../../theme';

interface Props {
  size?: number;
}

export function HeaderNotification({ size = 44 }: Props) {
  const router = useRouter();
  const { theme } = useTheme();
  const { isAuthenticated } = useAuth();
  const { unreadCount: eventsUnread } = useEventsBooking();
  const apiUnread = useAppStore((s) => s.unreadNotificationsCount);
  const unreadCount = Math.max(apiUnread, eventsUnread);

  useEffect(() => {
    if (!isAuthenticated) return;
    const fetchCount = () => {
      notificationsV2Api
        .unreadCount()
        .then((res: any) => {
          const cnt = Number(res?.unreadCount ?? res?.count ?? res?.unread ?? 0);
          if (Number.isFinite(cnt)) appStore.getState().setUnreadNotificationsCount(cnt);
        })
        .catch(() => {});
    };
    fetchCount();
    const timer = setInterval(fetchCount, 15000);
    return () => clearInterval(timer);
  }, [isAuthenticated]);

  const prevCount = useRef(unreadCount);
  const bellRotate = useRef(new Animated.Value(0)).current;
  const badgeScale = useRef(new Animated.Value(unreadCount > 0 ? 1 : 0)).current;

  useEffect(() => {
    if (unreadCount > prevCount.current) {
      Animated.sequence([
        Animated.timing(bellRotate, { toValue: 1, duration: 80, useNativeDriver: true }),
        Animated.timing(bellRotate, { toValue: -1, duration: 90, useNativeDriver: true }),
        Animated.timing(bellRotate, { toValue: 0.7, duration: 80, useNativeDriver: true }),
        Animated.timing(bellRotate, { toValue: -0.7, duration: 80, useNativeDriver: true }),
        Animated.timing(bellRotate, { toValue: 0, duration: 80, useNativeDriver: true }),
      ]).start();

      badgeScale.setValue(0.4);
      Animated.spring(badgeScale, { toValue: 1, friction: 4, tension: 140, useNativeDriver: true }).start();
    } else if (unreadCount > 0) {
      Animated.spring(badgeScale, { toValue: 1, friction: 6, useNativeDriver: true }).start();
    } else {
      badgeScale.setValue(0);
    }
    prevCount.current = unreadCount;
  }, [unreadCount, bellRotate, badgeScale]);

  const rotate = bellRotate.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-18deg', '18deg'],
  });

  const bg = theme.isDark ? 'rgba(28,34,55,0.9)' : 'rgba(255,255,255,0.92)';
  const iconColor = theme.isDark ? theme.colors.textPrimary : '#101828';

  return (
    <Pressable
      onPress={() => router.push('/notifications' as never)}
      accessibilityLabel="Notifications"
      style={({ pressed }) => [
        styles.btn,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
          borderColor: theme.isDark ? theme.colors.borderDefault : '#EAECF0',
          opacity: pressed ? 0.75 : 1,
        },
      ]}
    >
      <Animated.View style={{ transform: [{ rotate }] }}>
        <Bell size={20} color={iconColor} strokeWidth={2.1} />
      </Animated.View>
      {unreadCount > 0 && (
        <Animated.View style={[styles.badge, { transform: [{ scale: badgeScale }] }]}>
          <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
        </Animated.View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: '#5F03FF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: infliqFonts.bold,
    fontSize: 10,
    color: '#FFFFFF',
    lineHeight: 12,
  },
});
