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
import { Users } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { feedApi, socialApi } from '../../services/api';
import { useTheme } from '../../theme';
import { FigmaPostCard, type FeedPostItem } from '../../components/ui/FigmaPostCard';

type ExploreTab = 'all' | 'verified' | 'ghost_note';

export default function ExploreScreen() {
  const { theme } = useTheme();
  const [tab, setTab] = useState<ExploreTab>('all');
  const [posts, setPosts] = useState<FeedPostItem[]>([]);
  const [communities, setCommunities] = useState<Array<Record<string, unknown>>>([]);
  const [joinedIds, setJoinedIds] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (selectedTab: ExploreTab) => {
    try {
      const [expRes, commRes] = await Promise.all([
        feedApi.getExplore(selectedTab === 'all' ? undefined : selectedTab),
        socialApi.listCommunities().catch(() => ({ communities: [] })),
      ]);
      setPosts((expRes.posts || []) as unknown as FeedPostItem[]);
      setCommunities(commRes.communities || []);
    } catch {
      setPosts([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    load(tab);
  }, [tab, load]);

  const toggleJoin = async (communityId: string) => {
    const isJoined = Boolean(joinedIds[communityId]);
    setJoinedIds((prev) => ({ ...prev, [communityId]: !isJoined }));
    try {
      if (isJoined) await socialApi.leaveCommunity(communityId);
      else await socialApi.joinCommunity(communityId);
    } catch {
      setJoinedIds((prev) => ({ ...prev, [communityId]: isJoined }));
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.surfaceDefault }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>Explore</Text>
        <View style={styles.tabRow}>
          {(['all', 'verified', 'ghost_note'] as ExploreTab[]).map((t) => {
            const active = tab === t;
            const label = t === 'all' ? 'All' : t === 'verified' ? 'Verified' : 'Ghost Note';
            return (
              <TouchableOpacity
                key={t}
                onPress={() => setTab(t)}
                style={[styles.chip, { backgroundColor: active ? theme.colors.primary : theme.colors.surfaceElevated }]}
              >
                <Text style={[styles.chipText, { color: active ? '#FFFFFF' : theme.colors.textSecondary }]}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(tab); }} tintColor={theme.colors.primary} />}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            communities.length > 0 ? (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: theme.colors.textPrimary }]}>Communities</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
                  {communities.map((c) => {
                    const id = String(c.id);
                    const joined = Boolean(joinedIds[id]);
                    return (
                      <View
                        key={id}
                        style={[
                          styles.commCard,
                          { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle },
                        ]}
                      >
                        <View style={styles.commTop}>
                          <Users size={16} color={theme.colors.primary} />
                          {c.is_nsfw ? (
                            <Text style={[styles.nsfwTag, { color: theme.colors.danger }]}>18+</Text>
                          ) : null}
                        </View>
                        <Text style={[styles.commName, { color: theme.colors.textPrimary }]} numberOfLines={1}>
                          {String(c.name || '')}
                        </Text>
                        <Text style={[styles.commMembers, { color: theme.colors.textSecondary }]}>
                          {Number(c.members_count || 1)} members
                        </Text>
                        <TouchableOpacity
                          onPress={() => toggleJoin(id)}
                          style={[
                            styles.joinBtn,
                            { backgroundColor: joined ? theme.colors.surfaceElevated : theme.colors.primary },
                          ]}
                        >
                          <Text style={{ color: joined ? theme.colors.textPrimary : '#FFFFFF', fontSize: 12, fontWeight: '600' }}>
                            {joined ? 'Joined' : 'Join'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </ScrollView>
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
                Nothing to explore here yet.
              </Text>
            </View>
          }
          renderItem={({ item }) => <FigmaPostCard post={item} />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 12, gap: 10, borderBottomWidth: 1 },
  title: { fontSize: 22, fontWeight: '700' },
  tabRow: { flexDirection: 'row', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
  chipText: { fontSize: 13, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: 14, gap: 14, paddingBottom: 40 },
  section: { gap: 10, marginBottom: 4 },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  commCard: { width: 165, borderRadius: 16, borderWidth: 1, padding: 12, gap: 6 },
  commTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  nsfwTag: { fontSize: 11, fontWeight: '700' },
  commName: { fontSize: 14, fontWeight: '700' },
  commMembers: { fontSize: 12 },
  joinBtn: { marginTop: 4, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  emptyBox: { alignItems: 'center', marginTop: 60 },
  emptyText: { fontSize: 14 },
});
