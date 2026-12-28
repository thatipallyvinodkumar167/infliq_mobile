import React, { useEffect } from 'react';
import { Alert, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../hooks/useAuth';
import { UserAvatar } from '../components/ui/UserAvatar';
import { usersV2Api } from '../services/infliqApi';
import { authFonts, fx, infliqFonts } from '../theme';

/* Profile Settings — Figma 4:25142. Numbers are Figma px (430 × 932 frame). */

const A = {
  avatar: require('../assets/figma/settings/avatar.png'),
  back: require('../assets/figma/settings/back.svg'),
  dash: require('../assets/figma/settings/line-dash.svg'),
  full: require('../assets/figma/settings/line-full.svg'),
};

type Item = { label: string; route: string; icon: number; ix: number; iy: number; w: number; h: number; ty: number };

// ix/iy: icon position, w/h: icon size, ty: text top. Text starts at x 58.
const ITEMS: Item[] = [
  { label: 'Personal Information', route: '/settings/personal', icon: require('../assets/figma/settings/i-personal.svg'), ix: 23, iy: 203.18, w: 16.54, h: 20.67, ty: 206 },
  { label: 'Password & Security', route: '/settings/password', icon: require('../assets/figma/settings/i-password.svg'), ix: 23, iy: 245.2, w: 20.68, h: 20.67, ty: 246 },
  { label: 'Notification Preferences', route: '/settings/notifications', icon: require('../assets/figma/settings/i-notif.svg'), ix: 23, iy: 284, w: 20.69, h: 20.7, ty: 286 },
  { label: 'Friends & Social', route: '/settings/friends', icon: require('../assets/figma/settings/i-friends.svg'), ix: 24.04, iy: 399, w: 20.67, h: 18.61, ty: 400 },
  { label: 'Following List', route: '/following-list', icon: require('../assets/figma/settings/i-following.svg'), ix: 24, iy: 440, w: 20.66, h: 19.65, ty: 442 },
  { label: 'FAQ', route: '/settings/faq', icon: require('../assets/figma/settings/i-faq.svg'), ix: 23, iy: 524, w: 18.61, h: 20.68, ty: 527 },
  { label: 'Help', route: '/settings/help', icon: require('../assets/figma/settings/i-help.svg'), ix: 23, iy: 569, w: 24, h: 24, ty: 570 },
  { label: 'About', route: '/settings/about', icon: require('../assets/figma/settings/i-about.svg'), ix: 23, iy: 665, w: 20.69, h: 20.69, ty: 667 },
  { label: 'Verified', route: '/settings/verified', icon: require('../assets/figma/settings/i-verified.svg'), ix: 23, iy: 707, w: 20.68, h: 20.68, ty: 707 },
  { label: 'Tools', route: '/settings/tools', icon: require('../assets/figma/settings/i-tools.svg'), ix: 23, iy: 745, w: 19.64, h: 20.67, ty: 747 },
  { label: 'Language', route: '/settings/language', icon: require('../assets/figma/settings/i-language.svg'), ix: 23, iy: 787, w: 20, h: 20, ty: 787 },
  { label: 'Accessibility', route: '/settings/accessibility', icon: require('../assets/figma/settings/i-access.svg'), ix: 23, iy: 825, w: 20.68, h: 20.68, ty: 827 },
  { label: 'Terms & Conditions', route: '/settings/terms', icon: require('../assets/figma/settings/i-faq.svg'), ix: 23, iy: 865, w: 18.61, h: 20.68, ty: 867 },
  { label: 'Privacy Policy', route: '/settings/privacy', icon: require('../assets/figma/settings/i-password.svg'), ix: 23, iy: 905, w: 20.68, h: 20.67, ty: 907 },
];

const HEADINGS = [
  { label: 'Account Settings', y: 158 },
  { label: 'Community Settings', y: 354 },
  { label: 'Other', y: 494 },
  { label: 'More info & Support', y: 634 },
];

const DASHES = [
  { x: 23, y: 333 },
  { x: 24, y: 481 },
  { x: 20, y: 610 },
  { x: 20, y: 950 },
];

// Old links used /account-settings?section=…; send them to the matching page.
const SECTION_ROUTES: Record<string, string> = {
  personal: '/settings/personal',
  security: '/settings/password',
  notifications: '/settings/notifications',
  social: '/settings/friends',
  faq: '/settings/faq',
  help: '/settings/help',
  about: '/settings/about',
  verified: '/settings/verified',
  tools: '/settings/tools',
  language: '/settings/language',
  accessibility: '/settings/accessibility',
  terms: '/settings/terms',
  privacy: '/settings/privacy',
};

const HEADER_Y = 56; // top of the avatar, the highest header element

export default function ProfileSettings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const params = useLocalSearchParams<{ section?: string }>();
  const shift = Math.max(insets.top + fx(8), fx(HEADER_Y)) - fx(HEADER_Y);
  const y = (fy: number) => shift + fx(fy);

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/login' as never);
        },
      },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Your account will be scheduled for permanent deletion after a 30-day grace period. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Account',
          style: 'destructive',
          onPress: async () => {
            try {
              const res: any = await usersV2Api.requestAccountDeletion('User requested deletion');
              const when = res?.scheduledFor ? ` (${new Date(res.scheduledFor).toLocaleDateString()})` : '';
              Alert.alert('Deletion Scheduled', `Your account deletion is scheduled${when}.`, [
                {
                  text: 'OK',
                  onPress: async () => {
                    await logout();
                    router.replace('/login' as never);
                  },
                },
              ]);
            } catch (err: any) {
              Alert.alert('Delete Request Failed', err?.message || 'Unable to schedule account deletion.');
            }
          },
        },
      ],
    );
  };

  useEffect(() => {
    const target = params.section ? SECTION_ROUTES[params.section] : undefined;
    if (target) router.replace(target as never);
  }, [params.section, router]);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={{ height: y(1134) + insets.bottom }} showsVerticalScrollIndicator={false} bounces={false}>
        {/* Grey header fade: 462 × 329 at (−17, −66), #E4E4E4 30.98% → transparent 93.86%, 90% opacity */}
        <LinearGradient
          colors={['#E4E4E4', 'rgba(255,255,255,0)']}
          locations={[0.30978, 0.93857]}
          style={{ position: 'absolute', left: fx(-17), top: y(-66) - shift, width: fx(462), height: fx(329) + shift, opacity: 0.9 }}
        />

        <Pressable accessibilityLabel="Back" onPress={() => router.back()} style={[styles.abs, { left: fx(24), top: y(61) }]}>
          <Image source={A.back} style={styles.btn48} />
        </Pressable>

        <Pressable onPress={() => router.push('/settings/personal' as never)} style={[styles.abs, { left: fx(146.67), top: y(56), flexDirection: 'row' }]}>
          <UserAvatar uri={user?.avatar} size={fx(57)} />
        </Pressable>
        <Text style={[styles.name, { left: fx(211), top: y(73) }]} numberOfLines={1}>
          {user?.name || (user?.username ? `@${user.username}` : 'My Account')}
        </Text>

        <Image source={A.full} style={{ position: 'absolute', left: fx(-17), top: y(143) - 0.5, width: fx(462), height: 1 }} contentFit="fill" />

        {HEADINGS.map((h) => (
          <Text key={h.label} style={[styles.label, { left: fx(22), top: y(h.y) }]}>
            {h.label}
          </Text>
        ))}

        {ITEMS.map((it) => (
          <Pressable
            key={it.label}
            onPress={() => router.push(it.route as never)}
            style={({ pressed }) => [styles.abs, { left: 0, right: 0, top: y(it.iy - 8), height: fx(Math.max(it.h, 17) + 16), opacity: pressed ? 0.6 : 1 }]}
          >
            <Image source={it.icon} style={{ position: 'absolute', left: fx(it.ix), top: fx(8), width: fx(it.w), height: fx(it.h) }} contentFit="contain" />
            <Text style={[styles.label, { left: fx(58), top: fx(it.ty - it.iy + 8) }]}>{it.label}</Text>
          </Pressable>
        ))}

        {DASHES.map((d) => (
          <Image key={d.y} source={A.dash} style={{ position: 'absolute', left: fx(d.x), top: y(d.y) - 0.5, width: fx(382), height: 1 }} contentFit="fill" />
        ))}

        <Pressable
          accessibilityLabel="Log Out"
          onPress={handleLogout}
          style={({ pressed }) => [styles.logoutBtn, { top: y(968), opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={styles.logoutText}>Log Out</Text>
        </Pressable>

        <Pressable
          accessibilityLabel="Delete Account"
          onPress={handleDeleteAccount}
          style={({ pressed }) => [styles.deleteBtn, { top: y(1028), opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={styles.deleteText}>Delete Account</Text>
        </Pressable>

        <Text style={[styles.label, { left: 0, right: 0, top: y(1092), textAlign: 'center' }]}>Version V.01</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  abs: { position: 'absolute' },
  btn48: { width: fx(48), height: fx(48) },
  // Figma name is centred on x 251.5; at 18px SemiBold "John Doe" is ~81 wide, so it starts at ~211.
  name: { position: 'absolute', width: fx(140), fontFamily: infliqFonts.semiBold, fontSize: fx(18), color: '#000000' },
  // Neue Montreal Medium 14, −2% tracking (Inter substitute)
  label: { position: 'absolute', right: fx(20), fontFamily: authFonts.medium, fontSize: fx(14), letterSpacing: fx(-0.28), color: '#000000' },
  logoutBtn: {
    position: 'absolute',
    left: fx(20),
    right: fx(20),
    height: fx(48),
    borderRadius: fx(12),
    backgroundColor: '#FEF3F2',
    borderWidth: 1,
    borderColor: '#FECDCA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: {
    fontFamily: authFonts.medium,
    fontSize: fx(15),
    color: '#D92D20',
  },
  deleteBtn: {
    position: 'absolute',
    left: fx(20),
    right: fx(20),
    height: fx(48),
    borderRadius: fx(12),
    backgroundColor: '#D92D20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    fontFamily: authFonts.medium,
    fontSize: fx(15),
    color: '#FFFFFF',
  },
});
