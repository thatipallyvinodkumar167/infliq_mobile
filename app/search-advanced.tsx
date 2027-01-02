import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { backIcon, nextIcon } from '../components/ui/arrows';
import { useRouter } from 'expo-router';
import { useTheme } from '../theme';
import { feedApi, socialApi } from '../services/api';
import { LoadError } from '../components/ui/LoadError';
import { trackFailures } from '../services/http';
import { socialV2Api } from '../services/infliqApi';
import { FigmaPostCard, type FeedPostItem } from '../components/ui/FigmaPostCard';

type SearchTab = 'top' | 'posts' | 'hashtags' | 'communities';

const TRENDING_TAGS = [
  { tag: 'infliq', count: '124K posts' },
  { tag: 'creators', count: '89K posts' },
  { tag: 'shorts', count: '64K posts' },
  { tag: 'ghostnote', count: '41K posts' },
  { tag: 'vision', count: '32K posts' },
  { tag: 'techindia', count: '27K posts' },
];

export default function SearchScreen() {
  const { theme } = useTheme();
  const router = useRouter();

  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<SearchTab>('top');
  const [recent, setRecent] = useState<string[]>(['creators', 'ghostnote', 'music']);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [communities, setCommunities] = useState<Array<Record<string, unknown>>>([]);
  const [posts, setPosts] = useState<FeedPostItem[]>([]);
  const [joinedIds, setJoinedIds] = useState<Record<string, boolean>>({});

  const runSearch = useCallback(async (q: string) => {
    setLoading(true);
    setLoadError(null);
    try {
      const { soft, throwIfEmpty } = trackFailures();
      const [commRes, mineRes, expRes] = await Promise.all([
        soft(socialApi.listCommunities(q.trim() ? { q: q.trim() } : undefined), { communities: [] }),
        socialV2Api.listMyCommunities().catch(() => ({ communities: [] })),
        soft(feedApi.getExplore('all', undefined, 24, 0), { posts: [] }),
      ]);
      setCommunities(commRes.communities || []);
      const joinedMap: Record<string, boolean> = {};
      const mineList: any[] = (mineRes as any)?.communities || [];
      mineList.forEach((c) => {
        if (c?.id) joinedMap[String(c.id)] = true;
      });
      setJoinedIds(joinedMap);
      const allPosts = (expRes.posts || []) as unknown as FeedPostItem[];
      if (q.trim()) {
        const lower = q.trim().toLowerCase();
        setPosts(
          allPosts.filter(
            (p) =>
              (p.caption || '').toLowerCase().includes(lower) ||
              (p.title || '').toLowerCase().includes(lower) ||
              (p.hashtags || []).some((h) => h.toLowerCase().includes(lower)) ||
              (p.author?.username || '').toLowerCase().includes(lower)
          )
        );
      } else {
        setPosts(allPosts);
      }
      throwIfEmpty((commRes.communities || []).length === 0 && allPosts.length === 0);
    } catch (error: unknown) {
      setLoadError(error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runSearch('');
  }, [runSearch]);

  const handleSubmit = () => {
    const trimmed = query.trim();
    if (trimmed && !recent.includes(trimmed)) {
      setRecent((prev) => [trimmed, ...prev.slice(0, 6)]);
    }
    runSearch(trimmed);
  };

  const toggleJoin = async (id: string) => {
    const isJoined = Boolean(joinedIds[id]);
    setJoinedIds((prev) => ({ ...prev, [id]: !isJoined }));
    try {
      if (isJoined) await socialApi.leaveCommunity(id);
      else await socialApi.joinCommunity(id);
    } catch {
      setJoinedIds((prev) => ({ ...prev, [id]: isJoined }));
    }
  };

  const filteredTags = query.trim()
    ? TRENDING_TAGS.filter((t) => t.tag.includes(query.trim().toLowerCase().replace(/^#/, '')))
    : TRENDING_TAGS;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault }]}>
      {/* Search Bar Header */}
      <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name={backIcon} size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <View
          style={[
            styles.searchBar,
            { backgroundColor: theme.colors.surfaceSubtle, borderColor: theme.colors.borderDefault },
          ]}
        >
          <Ionicons name="search-outline" size={18} color={theme.colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={handleSubmit}
            placeholder="Search posts, #hashtags, communities..."
            placeholderTextColor={theme.colors.textMuted}
            returnKeyType="search"
            style={[styles.input, { color: theme.colors.textPrimary }]}
          />
          {query.length > 0 ? (
            <TouchableOpacity
              onPress={() => {
                setQuery('');
                runSearch('');
              }}
            >
              <Ionicons name="close-circle" size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
        <TouchableOpacity onPress={() => router.push('/map-feed' as never)} style={styles.backBtn}>
          <Ionicons name="map-outline" size={20} color={theme.colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={[styles.tabsRow, { borderBottomColor: theme.colors.borderSubtle }]}>
        {(
          [
            { key: 'top', label: 'Top' },
            { key: 'posts', label: 'Posts' },
            { key: 'hashtags', label: 'Hashtags' },
            { key: 'communities', label: 'Communities' },
          ] as const
        ).map((t) => {
          const active = tab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              onPress={() => setTab(t.key)}
              style={[
                styles.tabBtn,
                active && { borderBottomWidth: 2, borderBottomColor: theme.colors.primary },
              ]}
            >
              <Text
                style={{
                  color: active ? theme.colors.primary : theme.colors.textSecondary,
                  fontSize: 13,
                  fontWeight: '700',
                }}
              >
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 14, gap: 16, paddingBottom: 36 }}>
          {loadError ? <LoadError error={loadError} onRetry={() => runSearch(query.trim())} /> : null}
          {/* Recent Searches */}
          {!query.trim() && recent.length > 0 && tab === 'top' && (
            <View style={{ gap: 8 }}>
              <View style={styles.rowBetween}>
                <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>RECENT</Text>
                <TouchableOpacity onPress={() => setRecent([])}>
                  <Text style={{ color: theme.colors.primary, fontSize: 12, fontWeight: '600' }}>Clear</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.chipWrap}>
                {recent.map((r) => (
                  <TouchableOpacity
                    key={r}
                    onPress={() => {
                      setQuery(r);
                      runSearch(r);
                    }}
                    style={[
                      styles.chip,
                      { backgroundColor: theme.colors.surfaceSubtle, borderColor: theme.colors.borderDefault },
                    ]}
                  >
                    <Ionicons name="time-outline" size={14} color={theme.colors.textMuted} />
                    <Text style={{ color: theme.colors.textPrimary, fontSize: 13 }}>{r}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Hashtags */}
          {(tab === 'top' || tab === 'hashtags') && (
            <View style={{ gap: 8 }}>
              <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>TRENDING HASHTAGS</Text>
              {filteredTags.map((item) => (
                <TouchableOpacity
                  key={item.tag}
                  onPress={() => router.push(`/hashtag/${encodeURIComponent(item.tag)}` as never)}
                  style={[
                    styles.card,
                    { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle },
                  ]}
                >
                  <View style={[styles.hashBadge, { backgroundColor: `${theme.colors.primary}18` }]}>
                    <Text style={{ color: theme.colors.primary, fontWeight: '800', fontSize: 16 }}>#</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: theme.colors.textPrimary }]}>#{item.tag}</Text>
                    <Text style={{ color: theme.colors.textSecondary, fontSize: 12 }}>{item.count}</Text>
                  </View>
                  <Ionicons name={nextIcon} size={18} color={theme.colors.textMuted} />
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Communities */}
          {!loadError && (tab === 'top' || tab === 'communities') && (
            <View style={{ gap: 8 }}>
              <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>COMMUNITIES</Text>
              {communities.length === 0 ? (
                <Text style={{ color: theme.colors.textSecondary, fontSize: 13 }}>No matching communities.</Text>
              ) : (
                communities.map((c, idx) => {
                  const id = String(c.id ?? idx);
                  const joined = Boolean(joinedIds[id]);
                  return (
                    <View
                      key={id}
                      style={[
                        styles.card,
                        { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.name, { color: theme.colors.textPrimary }]}>
                          {String(c.name ?? 'Community')}
                        </Text>
                        <Text style={{ color: theme.colors.textSecondary, fontSize: 12 }} numberOfLines={1}>
                          {String(c.description ?? c.category ?? 'INFLIQ Community')}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => toggleJoin(id)}
                        style={[
                          styles.joinBtn,
                          { backgroundColor: joined ? theme.colors.surfaceElevated : theme.colors.primary },
                        ]}
                      >
                        <Text style={{ color: joined ? theme.colors.textPrimary : '#FFF', fontSize: 12, fontWeight: '700' }}>
                          {joined ? 'Joined' : 'Join'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                })
              )}
            </View>
          )}

          {/* Posts */}
          {!loadError && (tab === 'top' || tab === 'posts') && (
            <View style={{ gap: 10 }}>
              <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>POSTS</Text>
              {posts.length === 0 ? (
                <Text style={{ color: theme.colors.textSecondary, fontSize: 13 }}>No matching posts found.</Text>
              ) : (
                <FlatList
                  data={posts.slice(0, 12)}
                  scrollEnabled={false}
                  keyExtractor={(item) => item.id}
                  contentContainerStyle={{ gap: 10 }}
                  renderItem={({ item }) => <FigmaPostCard post={item} />}
                />
              )}
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  backBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  input: { flex: 1, fontSize: 14 },
  tabsRow: { flexDirection: 'row', borderBottomWidth: 1 },
  tabBtn: { flex: 1, alignItems: 'center', paddingVertical: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  hashBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 15, fontWeight: '700' },
  joinBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8 },
});
