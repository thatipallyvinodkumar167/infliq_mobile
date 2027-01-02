import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { backIcon } from '../components/ui/arrows';
import { useRouter } from 'expo-router';
import { useTheme } from '../theme';
import { LoadError } from '../components/ui/LoadError';
import { feedApi } from '../services/api';
import { FigmaPostCard, type FeedPostItem } from '../components/ui/FigmaPostCard';

const CITIES = ['All Nearby', 'Mumbai', 'Bengaluru', 'Hyderabad', 'Delhi', 'New York', 'London'];

export default function MapFeedScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const [city, setCity] = useState(CITIES[0]);
  const [posts, setPosts] = useState<FeedPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await feedApi.getGlobalPulse(30, 0);
      setPosts((res.posts || []) as unknown as FeedPostItem[]);
    } catch (error: unknown) {
      setLoadError(error);
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visiblePosts =
    city === CITIES[0]
      ? posts
      : posts.filter((p) => (p.location || '').toLowerCase().includes(city.toLowerCase()));

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault }]}>
      <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name={backIcon} size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>Global Map Pulse</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* Interactive Pulse Map Banner */}
      <LinearGradient
        colors={theme.colors.heroGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.mapHero}
      >
        <View style={styles.pulseDotRow}>
          <View style={styles.liveChip}>
            <View style={styles.dot} />
            <Text style={styles.liveText}>LIVE PULSE · {city.toUpperCase()}</Text>
          </View>
          <Ionicons name="earth" size={26} color="rgba(255,255,255,0.85)" />
        </View>
        <Text style={styles.heroTitle}>Discover stories happening around you</Text>
        <Text style={styles.heroSub}>Filter Global Pulse posts by city or region.</Text>
      </LinearGradient>

      {/* City Chips */}
      <View style={{ paddingVertical: 10 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, gap: 8 }}>
          {CITIES.map((c) => {
            const active = city === c;
            return (
              <TouchableOpacity
                key={c}
                onPress={() => setCity(c)}
                style={[
                  styles.cityChip,
                  {
                    backgroundColor: active ? theme.colors.primary : theme.colors.surfaceSubtle,
                    borderColor: active ? theme.colors.primary : theme.colors.borderDefault,
                  },
                ]}
              >
                <Ionicons
                  name="location-outline"
                  size={14}
                  color={active ? '#FFF' : theme.colors.textSecondary}
                />
                <Text style={{ color: active ? '#FFF' : theme.colors.textPrimary, fontSize: 13, fontWeight: '600' }}>
                  {c}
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
      ) : loadError ? (
        <LoadError error={loadError} onRetry={load} />
      ) : (
        <FlatList
          data={visiblePosts}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 32, gap: 12 }}
          renderItem={({ item }) => <FigmaPostCard post={item} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="location-outline" size={38} color={theme.colors.textMuted} />
              <Text style={[styles.title, { color: theme.colors.textPrimary }]}>No posts in {city} yet</Text>
              <Text style={{ color: theme.colors.textSecondary, fontSize: 13, textAlign: 'center' }}>
                Switch to All Nearby or add a location when creating a post.
              </Text>
            </View>
          }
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
  mapHero: {
    marginHorizontal: 14,
    marginTop: 12,
    borderRadius: 20,
    padding: 18,
    gap: 6,
  },
  pulseDotRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  liveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#EAFF00' },
  liveText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  heroTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', marginTop: 4 },
  heroSub: { color: 'rgba(255,255,255,0.8)', fontSize: 13 },
  cityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  empty: { alignItems: 'center', paddingVertical: 56, gap: 8, paddingHorizontal: 28 },
});
