import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  RefreshControl,
  SafeAreaView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '../../theme';
import { authApi, engagementApi, feedApi, postsApi, socialApi, type FullUserProfile } from '../../services/api';
import { FigmaPostCard, type FeedPostItem } from '../../components/ui/FigmaPostCard';

type ProfileTab = 'posts' | 'saved' | 'archived';

export default function ProfileScreen() {
  const { theme, setMode } = useTheme();
  const router = useRouter();

  const [user, setUser] = useState<FullUserProfile | null>(null);
  const [stats, setStats] = useState({ followersCount: 0, followingCount: 0 });
  const [activeTab, setActiveTab] = useState<ProfileTab>('posts');
  const [items, setItems] = useState<FeedPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tabLoading, setTabLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      const meRes = await authApi.getMe();
      setUser(meRes.user);
      const statsRes = await socialApi.getStats(meRes.user.id).catch(() => ({
        success: true,
        followersCount: 0,
        followingCount: 0,
      }));
      setStats({
        followersCount: statsRes.followersCount ?? 0,
        followingCount: statsRes.followingCount ?? 0,
      });
      return meRes.user;
    } catch {
      return null;
    }
  }, []);

  const loadTabItems = useCallback(async (tab: ProfileTab, currentUserId?: string) => {
    setTabLoading(true);
    try {
      let raw: Array<Record<string, unknown>> = [];
      if (tab === 'posts') {
        const res = await feedApi.getHome(40, 0).catch(() => ({ posts: [] as Array<Record<string, unknown>> }));
        raw = currentUserId
          ? (res.posts || []).filter((p) => String(p.authorId ?? p.author_id ?? '') === currentUserId)
          : res.posts || [];
      } else if (tab === 'saved') {
        const res = await engagementApi.listSaved().catch(() => ({ saved: [] as Array<Record<string, unknown>> }));
        raw = (res.saved || []).map((s) => (s.post as Record<string, unknown>) || s);
      } else {
        const res = await postsApi.listArchived().catch(() => ({ posts: [] as Array<Record<string, unknown>> }));
        raw = res.posts || [];
      }

      const normalized: FeedPostItem[] = raw.map((p, idx) => {
        const author = (p.author as Record<string, unknown> | undefined) || {};
        const mediaArr = Array.isArray(p.media)
          ? (p.media as Array<{ cdn_url?: string; thumbnail_url?: string; kind?: string }>)
          : p.mediaUrl || p.media_url
            ? [{ cdn_url: String(p.mediaUrl ?? p.media_url), thumbnail_url: p.thumbnailUrl ? String(p.thumbnailUrl) : undefined }]
            : [];
        return {
          id: String(p.id ?? p.postId ?? p.post_id ?? `profile-item-${idx}`),
          author_id: String(author.id ?? p.authorId ?? p.author_id ?? user?.id ?? ''),
          type: String(p.type ?? p.postType ?? p.post_type ?? 'photo'),
          caption: String(p.caption ?? ''),
          location: p.location ? String(p.location) : undefined,
          hashtags: Array.isArray(p.hashtags) ? (p.hashtags as string[]) : [],
          is_anonymous: Boolean(p.isAnonymous ?? p.is_anonymous),
          created_at: String(p.createdAt ?? p.created_at ?? ''),
          media: mediaArr,
          author: {
            id: String(author.id ?? p.authorId ?? p.author_id ?? user?.id ?? ''),
            username: String(author.username ?? user?.username ?? 'infliq_user'),
            name: String(author.name ?? user?.name ?? 'INFLIQ User'),
            avatar: (author.avatar ?? user?.avatar ?? null) as string | null,
            isVerified: Boolean(author.isVerified ?? user?.isVerified),
          },
        };
      });
      setItems(normalized);
    } finally {
      setTabLoading(false);
    }
  }, [user?.avatar, user?.id, user?.isVerified, user?.name, user?.username]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const loadedUser = await loadProfile();
    await loadTabItems(activeTab, loadedUser?.id);
    setLoading(false);
  }, [activeTab, loadProfile, loadTabItems]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const onSelectTab = (tab: ProfileTab) => {
    setActiveTab(tab);
    loadTabItems(tab, user?.id);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    const loadedUser = await loadProfile();
    await loadTabItems(activeTab, loadedUser?.id);
    setRefreshing(false);
  };

  const handleShareProfile = async () => {
    if (!user) return;
    try {
      await Share.share({
        message: `Check out @${user.username} on INFLIQ!`,
      });
    } catch {
      Alert.alert('Share', `@${user.username} copied`);
    }
  };

  const toggleQuickTheme = () => {
    setMode(theme.isDark ? 'light' : 'dark');
  };

  const initials = (user?.name || user?.username || 'I').slice(0, 1).toUpperCase();

  const renderHeader = () => (
    <View>
      {/* Top Bar */}
      <View style={[styles.topBar, { borderBottomColor: theme.colors.borderSubtle }]}>
        <View style={styles.topTitleRow}>
          <Text style={[styles.handleTitle, { color: theme.colors.textPrimary }]} numberOfLines={1}>
            @{user?.username || 'profile'}
          </Text>
          {user?.isVerified ? (
            <Ionicons name="checkmark-circle" size={18} color={theme.colors.accentCyan} />
          ) : null}
        </View>
        <View style={styles.topActions}>
          <TouchableOpacity
            onPress={toggleQuickTheme}
            style={[styles.iconCircle, { backgroundColor: theme.colors.surfaceSubtle }]}
            accessibilityLabel="Toggle light or dark theme"
          >
            <Ionicons
              name={theme.isDark ? 'sunny-outline' : 'moon-outline'}
              size={19}
              color={theme.colors.textPrimary}
            />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/notifications' as never)}
            style={[styles.iconCircle, { backgroundColor: theme.colors.surfaceSubtle }]}
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={19} color={theme.colors.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/account-settings' as never)}
            style={[styles.iconCircle, { backgroundColor: theme.colors.surfaceSubtle }]}
            accessibilityLabel="Profile settings"
          >
            <Ionicons name="settings-outline" size={19} color={theme.colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Hero Profile Card */}
      <View style={styles.profileSection}>
        <View style={styles.avatarStatsRow}>
          {user?.avatar ? (
            <Image source={{ uri: user.avatar }} style={styles.avatar} />
          ) : (
            <LinearGradient
              colors={theme.colors.brandGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.avatar}
            >
              <Text style={styles.avatarInitial}>{initials}</Text>
            </LinearGradient>
          )}

          <View style={styles.statsGroup}>
            <View style={styles.statCol}>
              <Text style={[styles.statNum, { color: theme.colors.textPrimary }]}>
                {activeTab === 'posts' ? items.length : '—'}
              </Text>
              <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Posts</Text>
            </View>
            <View style={styles.statCol}>
              <Text style={[styles.statNum, { color: theme.colors.textPrimary }]}>
                {stats.followersCount}
              </Text>
              <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Followers</Text>
            </View>
            <TouchableOpacity
              style={styles.statCol}
              onPress={() => router.push('/following-list' as never)}
            >
              <Text style={[styles.statNum, { color: theme.colors.textPrimary }]}>
                {stats.followingCount}
              </Text>
              <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Following</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.bioBlock}>
          <View style={styles.nameRow}>
            <Text style={[styles.displayName, { color: theme.colors.textPrimary }]}>
              {user?.name || 'INFLIQ Creator'}
            </Text>
            {user?.accountType && user.accountType !== 'personal' ? (
              <View style={[styles.typeBadge, { backgroundColor: `${theme.colors.primary}20` }]}>
                <Text style={[styles.typeBadgeText, { color: theme.colors.primary }]}>
                  {user.accountType.toUpperCase()}
                </Text>
              </View>
            ) : null}
          </View>

          {user?.bio ? (
            <Text style={[styles.bioText, { color: theme.colors.textPrimary }]}>{user.bio}</Text>
          ) : (
            <Text style={[styles.bioText, { color: theme.colors.textMuted }]}>
              Add a bio in Personal Information to tell people about yourself.
            </Text>
          )}

          {user?.location ? (
            <View style={styles.locationRow}>
              <Ionicons name="location-outline" size={14} color={theme.colors.textSecondary} />
              <Text style={[styles.locationText, { color: theme.colors.textSecondary }]}>
                {user.location}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Action Buttons */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: theme.colors.primary }]}
            onPress={() => router.push('/account-settings?section=personal' as never)}
          >
            <Text style={styles.primaryBtnText}>Edit Profile</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              {
                backgroundColor: theme.colors.surfaceSubtle,
                borderColor: theme.colors.borderDefault,
              },
            ]}
            onPress={handleShareProfile}
          >
            <Text style={[styles.secondaryBtnText, { color: theme.colors.textPrimary }]}>
              Share Profile
            </Text>
          </TouchableOpacity>
          {!user?.isVerified ? (
            <TouchableOpacity
              style={[
                styles.iconActionBtn,
                {
                  backgroundColor: theme.colors.surfaceSubtle,
                  borderColor: theme.colors.borderDefault,
                },
              ]}
              onPress={() => router.push('/account-settings?section=verified' as never)}
              accessibilityLabel="Apply for verification"
            >
              <Ionicons name="shield-checkmark-outline" size={18} color={theme.colors.accentCyan} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Tabs */}
      <View style={[styles.tabsRow, { borderBottomColor: theme.colors.borderSubtle }]}>
        {(
          [
            { key: 'posts', label: 'Posts', icon: 'grid-outline' },
            { key: 'saved', label: 'Saved', icon: 'bookmark-outline' },
            { key: 'archived', label: 'Archived', icon: 'archive-outline' },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() => onSelectTab(tab.key)}
              style={[
                styles.tabBtn,
                active && { borderBottomWidth: 2, borderBottomColor: theme.colors.primary },
              ]}
            >
              <Ionicons
                name={tab.icon}
                size={18}
                color={active ? theme.colors.primary : theme.colors.textSecondary}
              />
              <Text
                style={[
                  styles.tabText,
                  { color: active ? theme.colors.primary : theme.colors.textSecondary },
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault }]}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault }]}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        renderItem={({ item }) => (
          <View style={styles.cardWrap}>
            <FigmaPostCard post={item} />
          </View>
        )}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.primary}
          />
        }
        ListEmptyComponent={
          tabLoading ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator color={theme.colors.primary} />
            </View>
          ) : (
            <View style={styles.emptyBox}>
              <Ionicons
                name={
                  activeTab === 'posts'
                    ? 'images-outline'
                    : activeTab === 'saved'
                      ? 'bookmark-outline'
                      : 'archive-outline'
                }
                size={36}
                color={theme.colors.textMuted}
              />
              <Text style={[styles.emptyTitle, { color: theme.colors.textPrimary }]}>
                {activeTab === 'posts'
                  ? 'No posts yet'
                  : activeTab === 'saved'
                    ? 'No saved posts'
                    : 'No archived posts'}
              </Text>
              <Text style={[styles.emptySub, { color: theme.colors.textSecondary }]}>
                {activeTab === 'posts'
                  ? 'Tap the Create tab to publish your first photo, short, or Ghost Note.'
                  : activeTab === 'saved'
                    ? 'Bookmark posts from your feed to keep them here.'
                    : 'Archived posts are only visible to you.'}
              </Text>
            </View>
          )
        }
        contentContainerStyle={{ paddingBottom: 32 }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  topTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  handleTitle: { fontSize: 18, fontWeight: '700' },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileSection: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 14 },
  avatarStatsRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  avatar: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { color: '#FFFFFF', fontSize: 30, fontWeight: '800' },
  statsGroup: { flex: 1, flexDirection: 'row', justifyContent: 'space-around' },
  statCol: { alignItems: 'center' },
  statNum: { fontSize: 18, fontWeight: '700' },
  statLabel: { fontSize: 12, marginTop: 2 },
  bioBlock: { marginTop: 14, gap: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  displayName: { fontSize: 16, fontWeight: '700' },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  typeBadgeText: { fontSize: 10, fontWeight: '700' },
  bioText: { fontSize: 14, lineHeight: 20 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  locationText: { fontSize: 12 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  primaryBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  secondaryBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '600' },
  iconActionBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    marginTop: 6,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  tabText: { fontSize: 13, fontWeight: '600' },
  cardWrap: { paddingHorizontal: 14, paddingTop: 12 },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 32,
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  emptySub: { fontSize: 13, textAlign: 'center', lineHeight: 19 },
});
