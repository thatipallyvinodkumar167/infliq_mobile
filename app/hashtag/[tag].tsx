import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { backIcon } from '../../components/ui/arrows';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTheme } from '../../theme';
import { LoadError } from '../../components/ui/LoadError';
import { feedApi } from '../../services/api';
import { FigmaPostCard, type FeedPostItem } from '../../components/ui/FigmaPostCard';

export default function HashtagFeedScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ tag?: string }>();
  const tag = String(params.tag || 'infliq').replace(/^#/, '');

  const [followingTag, setFollowingTag] = useState(false);
  const [posts, setPosts] = useState<FeedPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await feedApi.getExplore('all', undefined, 40, 0);
      const all = (res.posts || []) as unknown as FeedPostItem[];
      const lower = tag.toLowerCase();
      const matched = all.filter(
        (p) =>
          (p.hashtags || []).some((h) => h.toLowerCase().replace(/^#/, '') === lower) ||
          (p.caption || '').toLowerCase().includes(`#${lower}`)
      );
      setPosts(matched.length > 0 ? matched : all.slice(0, 10));
    } catch (error: unknown) {
      setLoadError(error);
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, [tag]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault }]}>
      <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name={backIcon} size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>#{tag}</Text>
        <View style={{ width: 36 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : loadError ? (
        <LoadError error={loadError} onRetry={load} />
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 32 }}
          ListHeaderComponent={
            <View
              style={[
                styles.hero,
                { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle },
              ]}
            >
              <View style={[styles.hashCircle, { backgroundColor: `${theme.colors.primary}18` }]}>
                <Text style={{ color: theme.colors.primary, fontSize: 26, fontWeight: '800' }}>#</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.heroTag, { color: theme.colors.textPrimary }]}>#{tag}</Text>
                <Text style={{ color: theme.colors.textSecondary, fontSize: 13 }}>
                  {posts.length} trending posts
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setFollowingTag((v) => !v)}
                style={[
                  styles.followBtn,
                  {
                    backgroundColor: followingTag ? theme.colors.surfaceElevated : theme.colors.primary,
                  },
                ]}
              >
                <Text style={{ color: followingTag ? theme.colors.textPrimary : '#FFF', fontWeight: '700', fontSize: 13 }}>
                  {followingTag ? 'Following' : 'Follow'}
                </Text>
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item }) => <FigmaPostCard post={item} />}
        />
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
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '700' },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 4,
  },
  hashCircle: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTag: { fontSize: 18, fontWeight: '800' },
  followBtn: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 10 },
});
