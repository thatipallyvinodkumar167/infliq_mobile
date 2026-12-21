import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Play } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { feedApi, postsApi } from '../../services/api';
import { useTheme } from '../../theme';
import { FigmaPostCard, type FeedPostItem } from '../../components/ui/FigmaPostCard';

// Matches Figma Videos: Shorts (4:20384) & Vision (4:20564 / 133:13917) in Light & Dark mode
export default function VideosScreen() {
  const { theme } = useTheme();
  const [mode, setMode] = useState<'shorts' | 'vision'>('shorts');
  const [items, setItems] = useState<FeedPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (selected: 'shorts' | 'vision') => {
    try {
      const res = selected === 'shorts' ? await feedApi.getShorts() : await feedApi.getVision();
      const list = selected === 'shorts'
        ? ((res as { shorts?: FeedPostItem[] }).shorts || [])
        : ((res as { videos?: FeedPostItem[] }).videos || []);
      setItems(list);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    load(mode);
  }, [mode, load]);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.surfaceDefault }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>Videos</Text>
        <View style={[styles.segment, { backgroundColor: theme.colors.surfaceElevated }]}>
          <TouchableOpacity
            onPress={() => setMode('shorts')}
            style={[styles.segBtn, mode === 'shorts' && { backgroundColor: theme.colors.primary }]}
          >
            <Text style={[styles.segText, { color: mode === 'shorts' ? '#FFFFFF' : theme.colors.textSecondary }]}>
              Shorts
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setMode('vision')}
            style={[styles.segBtn, mode === 'vision' && { backgroundColor: theme.colors.primary }]}
          >
            <Text style={[styles.segText, { color: mode === 'vision' ? '#FFFFFF' : theme.colors.textSecondary }]}>
              Vision
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(mode); }} tintColor={theme.colors.primary} />}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Play size={36} color={theme.colors.primary} />
              <Text style={[styles.emptyTitle, { color: theme.colors.textPrimary }]}>
                No {mode === 'shorts' ? 'Shorts' : 'Vision videos'} yet
              </Text>
              <Text style={[styles.emptySub, { color: theme.colors.textSecondary }]}>
                Upload a video from the Create tab — FFmpeg HLS streaming runs automatically in the background.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity activeOpacity={0.95} onPress={() => postsApi.recordView(item.id).catch(() => {})}>
              <FigmaPostCard post={item} />
            </TouchableOpacity>
          )}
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
  title: { fontSize: 22, fontWeight: '700' },
  segment: { flexDirection: 'row', borderRadius: 999, padding: 3 },
  segBtn: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 999 },
  segText: { fontSize: 13, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: 14, gap: 14, paddingBottom: 40 },
  emptyBox: { alignItems: 'center', marginTop: 72, gap: 10, paddingHorizontal: 28 },
  emptyTitle: { fontSize: 17, fontWeight: '700' },
  emptySub: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
