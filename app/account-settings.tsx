import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  BadgeCheck,
  Bell,
  BellOff,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Globe,
  Heart,
  HelpCircle,
  Info,
  LifeBuoy,
  Lock,
  LogOut,
  MessageCircle,
  Moon,
  Repeat2,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  User,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../hooks/useAuth';
import { LogoutConfirmModal } from '../components/ui/LogoutConfirmModal';
import { SettingsListSkeleton } from '../components/ui/Skeleton';
import { UserAvatar } from '../components/ui/UserAvatar';
import { usersV2Api } from '../services/infliqApi';
import { fx, infliqFonts, useTheme } from '../theme';

type SettingRowItem = {
  label: string;
  subtitle?: string;
  route: string;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  tint: string;
  bg: string;
};

type SettingSection = {
  title: string;
  items: SettingRowItem[];
};

const SECTIONS: SettingSection[] = [
  {
    title: 'Account Settings',
    items: [
      {
        label: 'Personal Information',
        subtitle: 'Name, email, phone & profile details',
        route: '/settings/personal',
        Icon: User,
        tint: '#5F03FF',
        bg: '#F3EEFF',
      },
      {
        label: 'Password & Security',
        subtitle: 'Password, 2FA & active sessions',
        route: '/settings/password',
        Icon: ShieldCheck,
        tint: '#2563EB',
        bg: '#EFF6FF',
      },
      {
        label: 'Notification Preferences',
        subtitle: 'Push, email & activity alerts',
        route: '/settings/notifications',
        Icon: Bell,
        tint: '#EA580C',
        bg: '#FFF7ED',
      },
      {
        label: 'Do Not Disturb (DND)',
        subtitle: 'Quiet hours & pause notifications',
        route: '/settings/dnd',
        Icon: BellOff,
        tint: '#7C3AED',
        bg: '#F5F3FF',
      },
      {
        label: 'Light & Dark Mode',
        subtitle: 'Customize app appearance',
        route: '/settings/appearance',
        Icon: Moon,
        tint: '#0F172A',
        bg: '#F1F5F9',
      },
    ],
  },
  {
    title: 'Your Activity',
    items: [
      {
        label: 'Likes',
        subtitle: 'Posts, Shorts & Vision videos you liked',
        route: '/settings/activity?tab=likes',
        Icon: Heart,
        tint: '#E11D48',
        bg: '#FFF1F2',
      },
      {
        label: 'Comments',
        subtitle: 'Your comments and replies',
        route: '/settings/activity?tab=comments',
        Icon: MessageCircle,
        tint: '#0284C7',
        bg: '#F0F9FF',
      },
      {
        label: 'Tags',
        subtitle: 'Posts where you were tagged',
        route: '/settings/activity?tab=tags',
        Icon: Tag,
        tint: '#059669',
        bg: '#ECFDF5',
      },
      {
        label: 'Reposts',
        subtitle: 'Content you reposted to your profile',
        route: '/settings/activity?tab=reposts',
        Icon: Repeat2,
        tint: '#16A34A',
        bg: '#F0FDF4',
      },
    ],
  },
  {
    title: 'Community & Social',
    items: [
      {
        label: 'Friends & Social',
        subtitle: 'Private account, close friends & blocked',
        route: '/settings/friends',
        Icon: Users,
        tint: '#5F03FF',
        bg: '#F3EEFF',
      },
      {
        label: 'Following List',
        subtitle: 'Manage accounts you follow',
        route: '/following-list',
        Icon: UserPlus,
        tint: '#4F46E5',
        bg: '#EEF2FF',
      },
    ],
  },
  {
    title: 'Support & Tools',
    items: [
      {
        label: 'FAQ',
        subtitle: 'Quick answers to common questions',
        route: '/settings/faq',
        Icon: HelpCircle,
        tint: '#0891B2',
        bg: '#ECFEFF',
      },
      {
        label: 'Help Center',
        subtitle: 'Support tickets & contact us',
        route: '/settings/help',
        Icon: LifeBuoy,
        tint: '#0D9488',
        bg: '#F0FDFA',
      },
      {
        label: 'Verified',
        subtitle: 'Verification badge & eligibility',
        route: '/settings/verified',
        Icon: BadgeCheck,
        tint: '#2563EB',
        bg: '#EFF6FF',
      },
      {
        label: 'Tools & Data',
        subtitle: 'Download your data & account tools',
        route: '/settings/tools',
        Icon: Wrench,
        tint: '#475569',
        bg: '#F1F5F9',
      },
      {
        label: 'Language',
        subtitle: 'App display language',
        route: '/settings/language',
        Icon: Globe,
        tint: '#0369A1',
        bg: '#F0F9FF',
      },
      {
        label: 'Accessibility',
        subtitle: 'Text size, contrast & captions',
        route: '/settings/accessibility',
        Icon: Eye,
        tint: '#9333EA',
        bg: '#FAF5FF',
      },
    ],
  },
  {
    title: 'More Info & Legal',
    items: [
      {
        label: 'About INFLIQ',
        subtitle: 'App info, website & contact',
        route: '/settings/about',
        Icon: Info,
        tint: '#334155',
        bg: '#F1F5F9',
      },
      {
        label: 'Terms & Conditions',
        subtitle: 'Terms of use & community rules',
        route: '/settings/terms',
        Icon: FileText,
        tint: '#475569',
        bg: '#F8FAFC',
      },
      {
        label: 'Privacy Policy',
        subtitle: 'How your information is protected',
        route: '/settings/privacy',
        Icon: Lock,
        tint: '#475569',
        bg: '#F8FAFC',
      },
      {
        label: 'Child Safety Standards',
        subtitle: 'CSAE prevention & safety reporting',
        route: '/settings/child-safety',
        Icon: ShieldCheck,
        tint: '#DC2626',
        bg: '#FEF2F2',
      },
    ],
  },
];

// Old links used /account-settings?section=…; send them to the matching page.
const SECTION_ROUTES: Record<string, string> = {
  personal: '/settings/personal',
  security: '/settings/password',
  notifications: '/settings/notifications',
  dnd: '/settings/dnd',
  appearance: '/settings/appearance',
  activity: '/settings/activity',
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
  'child-safety': '/settings/child-safety',
};

export default function ProfileSettings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const isDark = theme.isDark;
  const { user, isLoading: authLoading, logout } = useAuth();
  const params = useLocalSearchParams<{ section?: string }>();
  const [query, setQuery] = useState('');
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const colors = useMemo(
    () => ({
      bg: isDark ? '#0B0F17' : '#F6F7FB',
      card: isDark ? '#151B26' : '#FFFFFF',
      border: isDark ? '#242C3A' : '#EAECF0',
      text: isDark ? '#F8FAFC' : '#101828',
      muted: isDark ? '#94A3B8' : '#667085',
      searchBg: isDark ? '#1C2432' : '#EEF0F5',
      backBg: isDark ? '#1C2432' : '#FFFFFF',
      divider: isDark ? '#202836' : '#F2F4F7',
    }),
    [isDark],
  );

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SECTIONS;
    return SECTIONS.map((sec) => ({
      ...sec,
      items: sec.items.filter(
        (it) =>
          it.label.toLowerCase().includes(q) ||
          (it.subtitle && it.subtitle.toLowerCase().includes(q)) ||
          sec.title.toLowerCase().includes(q),
      ),
    })).filter((sec) => sec.items.length > 0);
  }, [query]);

  const handleLogout = () => {
    setLogoutModalOpen(true);
  };

  const confirmLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      setLogoutModalOpen(false);
      router.replace('/login' as never);
    } finally {
      setLoggingOut(false);
    }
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
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Top Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top + fx(8), fx(16)),
            backgroundColor: colors.bg,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Pressable
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={({ pressed }) => [
            styles.backBtn,
            { backgroundColor: colors.backBg, borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <ChevronLeft size={fx(22)} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Settings & Activity</Text>
        <View style={{ width: fx(40) }} />
      </View>

      {authLoading && !user ? (
        <SettingsListSkeleton />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: fx(16),
            paddingTop: fx(14),
            paddingBottom: insets.bottom + fx(32),
            gap: fx(18),
          }}
        >
          {/* Search Bar */}
          <View style={[styles.searchBox, { backgroundColor: colors.searchBg }]}>
            <Search size={fx(18)} color={colors.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search settings, privacy, activity..."
              placeholderTextColor={colors.muted}
              style={[styles.searchInput, { color: colors.text }]}
              returnKeyType="search"
              autoCapitalize="none"
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Clear search">
                <X size={fx(16)} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>

          {/* Account Summary Card */}
          {!query.trim() ? (
            <Pressable
              onPress={() => router.push('/settings/personal' as never)}
              style={({ pressed }) => [
                styles.accountCard,
                {
                  backgroundColor: colors.card,
                  borderColor: isDark ? '#3B2D66' : '#E9D7FE',
                  opacity: pressed ? 0.88 : 1,
                },
              ]}
            >
              <View style={{ padding: fx(2), borderRadius: fx(30), borderWidth: 2, borderColor: '#5F03FF' }}>
                <UserAvatar uri={user?.avatar} size={fx(50)} />
              </View>
              <View style={{ flex: 1, marginLeft: fx(12) }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(5) }}>
                  <Text style={[styles.accountName, { color: colors.text }]} numberOfLines={1}>
                    {user?.name || user?.username || 'My Account'}
                  </Text>
                  {user?.isVerified ? <BadgeCheck size={fx(16)} color="#5F03FF" /> : null}
                </View>
                <Text style={[styles.accountSub, { color: colors.muted }]} numberOfLines={1}>
                  {user?.username ? `@${user.username} · Accounts Center` : 'Manage personal information'}
                </Text>
              </View>
              <View style={[styles.managePill, { backgroundColor: '#5F03FF' }]}>
                <Text style={[styles.managePillText, { color: '#FFFFFF' }]}>Manage</Text>
              </View>
            </Pressable>
          ) : null}

          {/* Grouped Settings Cards */}
          {filteredSections.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.emptyText, { color: colors.muted }]}>
                No settings match "{query.trim()}".
              </Text>
            </View>
          ) : (
            filteredSections.map((section) => (
              <View key={section.title} style={{ gap: fx(8) }}>
                <Text style={[styles.sectionTitle, { color: colors.muted }]}>{section.title}</Text>
                <View style={[styles.cardGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  {section.items.map((item, idx) => {
                    const Icon = item.Icon;
                    const isLast = idx === section.items.length - 1;
                    return (
                      <React.Fragment key={item.label}>
                        <Pressable
                          onPress={() => router.push(item.route as never)}
                          style={({ pressed }) => [
                            styles.row,
                            { backgroundColor: pressed ? (isDark ? '#1E2634' : '#F9FAFB') : 'transparent' },
                          ]}
                        >
                          <View
                            style={[
                              styles.iconBadge,
                              { backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : item.bg },
                            ]}
                          >
                            <Icon size={fx(18)} color={isDark && item.tint === '#0F172A' ? '#E2E8F0' : item.tint} strokeWidth={2} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
                              {item.label}
                            </Text>
                            {item.subtitle ? (
                              <Text style={[styles.rowSub, { color: colors.muted }]} numberOfLines={1}>
                                {item.subtitle}
                              </Text>
                            ) : null}
                          </View>
                          <ChevronRight size={fx(18)} color={colors.muted} />
                        </Pressable>
                        {!isLast ? <View style={[styles.divider, { backgroundColor: colors.divider }]} /> : null}
                      </React.Fragment>
                    );
                  })}
                </View>
              </View>
            ))
          )}

          {/* Session & Danger Zone */}
          {!query.trim() ? (
            <View style={{ gap: fx(8), marginTop: fx(4) }}>
              <Text style={[styles.sectionTitle, { color: colors.muted }]}>Login & Account</Text>
              <View style={[styles.cardGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Pressable
                  accessibilityLabel="Log Out"
                  onPress={handleLogout}
                  style={({ pressed }) => [
                    styles.row,
                    { backgroundColor: pressed ? (isDark ? '#1E2634' : '#F9FAFB') : 'transparent' },
                  ]}
                >
                  <View style={[styles.iconBadge, { backgroundColor: isDark ? 'rgba(95,3,255,0.18)' : '#F3EEFF' }]}>
                    <LogOut size={fx(18)} color="#5F03FF" strokeWidth={2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: '#5F03FF' }]}>Log Out</Text>
                    <Text style={[styles.rowSub, { color: colors.muted }]}>
                      Sign out of {user?.username ? `@${user.username}` : 'this account'}
                    </Text>
                  </View>
                  <ChevronRight size={fx(18)} color={colors.muted} />
                </Pressable>

                <View style={[styles.divider, { backgroundColor: colors.divider }]} />

                <Pressable
                  accessibilityLabel="Delete Account"
                  onPress={handleDeleteAccount}
                  style={({ pressed }) => [
                    styles.row,
                    { backgroundColor: pressed ? (isDark ? '#2A181D' : '#FFF1F2') : 'transparent' },
                  ]}
                >
                  <View style={[styles.iconBadge, { backgroundColor: isDark ? 'rgba(225,29,72,0.18)' : '#FFF1F2' }]}>
                    <Trash2 size={fx(18)} color="#E11D48" strokeWidth={2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: '#E11D48' }]}>Delete Account</Text>
                    <Text style={[styles.rowSub, { color: colors.muted }]}>
                      Schedule permanent account deletion
                    </Text>
                  </View>
                  <ChevronRight size={fx(18)} color="#E11D48" />
                </Pressable>
              </View>
            </View>
          ) : null}

          <Text style={[styles.footerVersion, { color: colors.muted }]}>INFLIQ · Version V.01</Text>
        </ScrollView>
      )}

      <LogoutConfirmModal
        visible={logoutModalOpen}
        username={user?.username || user?.name}
        loading={loggingOut}
        onCancel={() => setLogoutModalOpen(false)}
        onConfirm={confirmLogout}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: fx(16),
    paddingBottom: fx(12),
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: fx(40),
    height: fx(40),
    borderRadius: fx(20),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(18),
    letterSpacing: -0.2,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: fx(12),
    paddingHorizontal: fx(12),
    height: fx(44),
    gap: fx(8),
  },
  searchInput: {
    flex: 1,
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
    paddingVertical: 0,
  },
  accountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: fx(14),
    borderRadius: fx(16),
    borderWidth: 1,
  },
  accountName: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(16),
  },
  accountSub: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(13),
    marginTop: fx(2),
  },
  managePill: {
    paddingHorizontal: fx(12),
    paddingVertical: fx(6),
    borderRadius: fx(20),
  },
  managePillText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(12.5),
    color: '#5F03FF',
  },
  sectionTitle: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(12.5),
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingHorizontal: fx(4),
  },
  cardGroup: {
    borderRadius: fx(16),
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: fx(14),
    paddingVertical: fx(12),
    gap: fx(12),
  },
  iconBadge: {
    width: fx(36),
    height: fx(36),
    borderRadius: fx(10),
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(14.5),
  },
  rowSub: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(12),
    marginTop: fx(1),
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: fx(62),
  },
  emptyCard: {
    padding: fx(24),
    borderRadius: fx(16),
    borderWidth: 1,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
  },
  footerVersion: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(12),
    textAlign: 'center',
    marginTop: fx(4),
  },
});
