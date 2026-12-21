import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Bell, Moon, Sun } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { engagementApi, feedApi, postsApi } from '../../services/api';
import { useTheme } from '../../theme';
import { FigmaPostCard, type FeedPostItem, type PostMetricState } from '../../components/ui/FigmaPostCard';

type FeedTab = 'home' | 'verified' | 'global_pulse' | 'ghost_note';

const TABS: Array<{ key: FeedTab; label: string }> = [
  { key: 'home', label: 'Following' },
  { key: 'verified', label: 'Verified' },
  { key: 'global_pulse', label: 'Global Pulse' },
  { key: 'ghost_note', label: 'Ghost Note' },
];

// Matches Figma Home/Verified/Day (4:19426), Global Pulse (4:19571), Ghost Note (4:19700) in Light & Dark mode
export default function HomeFeedScreen() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<FeedTab>('home');
  const [posts, setPosts] = useState<FeedPostItem[]>([]);
  const [stories, setStories] = useState<FeedPostItem[]>([]);
  const [metricsMap, setMetricsMap] = useState<Record<string, PostMetricState>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadFeed = useCallback(async (tab: FeedTab) => {
    try {
      const [feedRes, storiesRes] = await Promise.all([
        tab === 'home'
          ? feedApi.getHome().catch(() => feedApi.getGlobalPulse())
          : tab === 'verified'
            ? feedApi.getVerified()
            : tab === 'global_pulse'
              ? feedApi.getGlobalPulse()
              : feedApi.getGhostNotes(),
        postsApi.listStories().catch(() => ({ stories: [] })),
      ]);

      const fetchedPosts = (feedRes.posts || []) as unknown as FeedPostItem[];
      setPosts(fetchedPosts);
      setStories((storiesRes.stories || []) as unknown as FeedPostItem[]);

      const ids = fetchedPosts.map((p) => p.id).filter(Boolean);
      if (ids.length > 0) {
        const mRes = await engagementApi.batchMetrics(ids).catch(() => ({ metrics: {} }));
        setMetricsMap(mRes.metrics || {});
      }
    } catch {
      setPosts([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    loadFeed(activeTab);
  }, [activeTab, loadFeed]);

  const onRefresh = () => {
    setRefreshing(true);
    loadFeed(activeTab);
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.surfaceDefault }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      {/* Top Header */}
      <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
        <Text style={[styles.brandTitle, { color: theme.colors.textPrimary }]}>INFLIQ</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={toggleTheme} style={[styles.iconBtn, { backgroundColor: theme.colors.surfaceElevated }]}>
            {theme.isDark ? <Sun size={18} color={theme.colors.textPrimary} /> : <Moon size={18} color={theme.colors.textPrimary} />}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/notifications')}
            style={[styles.iconBtn, { backgroundColor: theme.colors.surfaceElevated }]}
          >
            <Bell size={18} color={theme.colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Figma Channel Tabs: Following / Verified / Global Pulse / Ghost Note */}
      <View style={[styles.tabRow, { borderBottomColor: theme.colors.borderSubtle }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabScroll}>
          {TABS.map((t) => {
            const active = t.key === activeTab;
            return (
              <TouchableOpacity
                key={t.key}
                onPress={() => setActiveTab(t.key)}
                style={[
                  styles.tabChip,
                  {
                    backgroundColor: active ? theme.colors.primary : theme.colors.surfaceElevated,
                  },
                ]}
              >
                <Text style={[styles.tabText, { color: active ? '#FFFFFF' : theme.colors.textSecondary }]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            stories.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.storiesRow}>
                {stories.map((s) => (
                  <View key={s.id} style={styles.storyItem}>
                    <View style={[styles.storyRing, { borderColor: theme.colors.primary }]}>
                      <View style={[styles.storyAvatar, { backgroundColor: theme.colors.surfaceElevated }]}>
                        <Text style={{ color: theme.colors.textPrimary, fontWeight: '700' }}>
                          {(s.author?.username || 'S').charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.storyName, { color: theme.colors.textSecondary }]} numberOfLines={1}>
                      {s.author?.username || 'story'}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            ) : undefined
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={[styles.emptyTitle, { color: theme.colors.textPrimary }]}>No posts yet</Text>
              <Text style={[styles.emptySub, { color: theme.colors.textSecondary }]}>
                Tap Create to share your first post, short, story, or Ghost Note.
              </Text>
            </View>
          }
          renderItem={({ item }) => <FigmaPostCard post={item} metrics={metricsMap[item.id]} />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  brandTitle: { fontSize: 22, fontWeight: '800', letterSpacing: 1 },
  headerActions: { flexDirection: 'row', gap: 10 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabRow: { borderBottomWidth: 1 },
  tabScroll: { paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  tabChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999 },
  tabText: { fontSize: 13, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: 14, gap: 14, paddingBottom: 40 },
  storiesRow: { gap: 14, paddingBottom: 10 },
  storyItem: { alignItems: 'center', width: 64, gap: 4 },
  storyRing: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyName: { fontSize: 11 },
  emptyBox: { alignItems: 'center', marginTop: 64, gap: 8, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 17, fontWeight: '700' },
  emptySub: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
