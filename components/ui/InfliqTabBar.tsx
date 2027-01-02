import React, { useSyncExternalStore } from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../hooks/useAuth';
import { getCreateAccess } from '../../services/createPermissions';
import { appStore } from '../../store';
import { fx, useTheme } from '../../theme';
import { UserAvatar } from './UserAvatar';

// Figma bottom navigation (e.g. 4:19558 Home, 4:20857 Profile, 4:20552 Videos).
// Bar starts at y=832 in a 932 frame; icons sit at y≈860–891.
const N = {
  globe: require('../../assets/figma/nav/globe.svg'),
  globeActive: require('../../assets/figma/nav/globe-active.svg'),
  feed: require('../../assets/figma/nav/feed.svg'),
  feedActive: require('../../assets/figma/nav/feed-active.svg'),
  plus: require('../../assets/figma/nav/plus.svg'),
  play: require('../../assets/figma/nav/play.svg'),
  avatar: require('../../assets/figma/nav/avatar.png'),
  avatarActive: require('../../assets/figma/nav/avatar-active.png'),
  // White variants used over video (Videos frame 4:20552)
  vGlobe: require('../../assets/figma/nav/video-globe.svg'),
  vFeed: require('../../assets/figma/nav/video-feed.svg'),
  vPlus: require('../../assets/figma/nav/video-plus.svg'),
  vPlayActive: require('../../assets/figma/nav/video-play-active.svg'),
};

export const TAB_BAR_ICON_TOP = 28; // Figma: 860 - 832
export const TAB_BAR_ICON_ROW = 31;

/** Total height of the tab bar, so screens can pad their scroll content. */
export function useTabBarHeight() {
  const insets = useSafeAreaInsets();
  return fx(TAB_BAR_ICON_TOP + TAB_BAR_ICON_ROW) + Math.max(insets.bottom + fx(7), fx(20));
}

// Shorts and Vision share one tab. Shorts is video behind the bar; Vision is an ordinary page and needs the ordinary bar.
let visionOpen = false;
const barListeners = new Set<() => void>();
export function setVisionOpen(open: boolean) {
  if (visionOpen === open) return;
  visionOpen = open;
  barListeners.forEach((f) => f());
}
const subscribeBar = (f: () => void) => {
  barListeners.add(f);
  return () => { barListeners.delete(f); };
};

type Slot = {
  route: string;
  label: string; // read out by screen readers
  left: number; // Figma x of the icon
  top: number; // Figma y offset from the bar top
  icon: (active: boolean, onVideo: boolean) => { src: number; w: number; h: number; dx?: number; dy?: number };
};

const SLOTS: Slot[] = [
  {
    route: 'index',
    label: 'Pulse',
    left: 47,
    top: 31,
    icon: (a, v) =>
      v
        ? { src: N.vGlobe, w: 23.13, h: 25.88 }
        : { src: a ? N.globeActive : N.globe, w: 23.13, h: 25.88 },
  },
  {
    route: 'explore-screen',
    label: 'Home',
    left: 126.1,
    top: 34,
    icon: (a, v) =>
      v
        ? { src: N.vFeed, w: 19.33, h: 19.34 }
        : a
          ? { src: N.feedActive, w: 20.33, h: 20.34, dx: -0.5, dy: -0.5 }
          : { src: N.feed, w: 19.33, h: 19.34 },
  },
  {
    route: 'create',
    label: 'Create',
    left: 201.5,
    top: 32,
    icon: (_a, v) => ({ src: v ? N.vPlus : N.plus, w: 22.17, h: 22.17 }),
  },
  {
    route: 'shorts',
    label: 'Shorts and Vision',
    left: 278.6,
    top: 33,
    icon: (a, v) =>
      a || v
        ? { src: N.vPlayActive, w: 20, h: 22, dx: -0.5, dy: -0.5 }
        : { src: N.play, w: 19, h: 21 },
  },
];

export default function InfliqTabBar({ state, navigation }: BottomTabBarProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const height = useTabBarHeight();
  const current = state.routes[state.index]?.name;
  const vision = useSyncExternalStore(subscribeBar, () => visionOpen);
  const onVideo = current === 'shorts' && !vision;
  const onHome = current === 'index';

  const go = (routeName: string) => {
    if (routeName === 'create') {
      openCreate();
      return;
    }
    const route = state?.routes?.find((r: { name: string }) => r.name === routeName);
    if (!route) {
      if (current !== routeName) {
        router.navigate((routeName === 'index' ? '/(tabs)' : `/(tabs)/${routeName}`) as never);
      }
      return;
    }
    const event = navigation?.emit?.({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (current !== routeName && !event?.defaultPrevented) {
      if (navigation?.navigate) {
        navigation.navigate(routeName as never);
      } else {
        router.navigate((routeName === 'index' ? '/(tabs)' : `/(tabs)/${routeName}`) as never);
      }
    }
  };

  // "+" follows Figma: Access screen (4:20802) until gallery, camera and mic are allowed, then the create menu (4:21321).
  const openCreate = async () => {
    if (current && current !== 'create') {
      appStore.getState().setLastNonCreateTab(current);
    }
    const access = await getCreateAccess();
    router.push((access === 'granted' ? '/create-menu' : '/access') as never);
  };

  const profileActive = current === 'profile';

  // Figma "Create Post" (4:21365) is full-screen with its own mode pill — no tab bar.
  if (current === 'create') return null;

  return (
    <View style={[styles.bar, { height }, onHome && styles.homeShadow]} pointerEvents="box-none">
      {/* Background per Figma frame */}
      {onHome ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.surfaceDefault }]} />
      ) : onVideo ? (
        <View style={[StyleSheet.absoluteFill, styles.videoBg]} />
      ) : Platform.OS === 'android' ? (
        <View
          style={[
            StyleSheet.absoluteFill,
            // Android has no blur here, so the bar is nearly solid: text behind it must not show through the icons.
            { backgroundColor: theme.isDark ? 'rgba(11,13,24,0.97)' : 'rgba(255,255,255,0.97)' },
          ]}
        />
      ) : (
        <BlurView intensity={30} tint={theme.isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill}>
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: theme.isDark ? 'rgba(11,13,24,0.45)' : 'rgba(255,255,255,0.1)' },
            ]}
          />
        </BlurView>
      )}
      {!onVideo && (
        <View
          style={[
            styles.topBorder,
            { backgroundColor: theme.isDark ? theme.colors.borderSubtle : '#DFDFDF' },
          ]}
        />
      )}

      {SLOTS.map((slot) => {
        const active = current === slot.route;
        const darkIcons = onVideo || theme.isDark;
        const ic = slot.icon(active, darkIcons);
        return (
          <TouchableOpacity
            key={slot.route}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={slot.label}
            onPress={() => go(slot.route)}
            style={[styles.hit, { left: fx(slot.left + ic.w / 2 - 30) }]}
          >
            <View style={{ marginTop: fx(slot.top - 22 + (ic.dy ?? 0)), marginLeft: fx(ic.dx ?? 0) }}>
              <Image
                source={ic.src}
                tintColor={active ? '#5F03FF' : undefined}
                style={{ width: fx(ic.w), height: fx(ic.h) }}
                contentFit="contain"
              />
              {/* Home active state adds a 14px dot over the globe (4:19568) */}
              {slot.route === 'index' && active && !darkIcons ? (
                <View style={[styles.globeDot, { backgroundColor: '#5F03FF' }]} />
              ) : null}
            </View>
          </TouchableOpacity>
        );
      })}

      {/* Profile photo: 31px, or 35px with ring when active (4:20866) */}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ selected: profileActive }}
        accessibilityLabel="Profile"
        onPress={() => go('profile')}
        style={[styles.hit, { left: fx(352.6 + 15.5 - 30) }]}
      >
        <View style={{ marginTop: profileActive ? fx(28 - 22 - 2) : fx(28 - 22) }}>
          <UserAvatar
            uri={user?.avatar}
            size={profileActive ? fx(35) : fx(31)}
            ringColor={profileActive ? '#5F03FF' : undefined}
            ringWidth={profileActive ? 2 : 0}
          />
        </View>
      </TouchableOpacity>
      <View style={{ height: insets.bottom }} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 50, elevation: 12 },
  homeShadow: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.1,
    shadowRadius: 37,
    elevation: 12,
  },
  homeBg: { backgroundColor: '#FFFFFF' },
  videoBg: { backgroundColor: 'rgba(0,0,0,0.1)' },
  frostTint: { backgroundColor: 'rgba(255,255,255,0.1)' },
  frostFallback: { backgroundColor: 'rgba(255,255,255,0.85)' },
  topBorder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 0.6,
    backgroundColor: '#DFDFDF',
  },
  hit: {
    position: 'absolute',
    top: fx(22),
    width: fx(60),
    height: fx(44),
    alignItems: 'center',
  },
  globeDot: {
    position: 'absolute',
    left: fx(4),
    top: fx(3),
    width: fx(14),
    height: fx(14),
    borderRadius: fx(6.5),
    backgroundColor: '#000000',
  },
});
