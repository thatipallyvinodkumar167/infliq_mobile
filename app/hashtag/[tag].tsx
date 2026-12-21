import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable, FlatList, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, MapPin } from 'lucide-react-native';
import { exploreAPI } from '../../services/api';
import { MOCK_HASHTAGS } from '../../data/mockHashtags';
import { MOCK_FEED_POSTS } from '../../data/mockFeed';
import { MOCK_VERIFIED_VOICE } from '../../data/mockVerifiedVoice';

type TagPost = {
  id: string;
  name: string;
  text: string;
  place?: string;
  latitude?: number;
  longitude?: number;
};

function formatCount(num: number): string {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return String(num);
}

export default function HashtagScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tag?: string }>();
  const rawTag = decodeURIComponent(params.tag || '');
  const hashtag = rawTag.startsWith('#') ? rawTag : `#${rawTag}`;
  const needle = hashtag.toLowerCase();

  const [remotePosts, setRemotePosts] = useState<TagPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const trend = useMemo(
    () => MOCK_HASHTAGS.find((item) => item.tag.toLowerCase() === needle),
    [needle]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    exploreAPI
      .getPosts({ hashtag: rawTag, limit: '30' })
      .then((posts) => {
        if (!active || !Array.isArray(posts)) return;
        setRemotePosts(
          posts.map((post: any) => ({
            id: String(post.id || post._id || post.content?.text || Math.random()),
            name: post.user?.name || post.name || 'Infliq',
            text: post.content?.text || post.content?.caption || (typeof post.content === 'string' ? post.content : '') || post.caption || '',
            place: [post.location?.city, post.location?.country].filter(Boolean).join(', ') || undefined,
            latitude: post.location?.latitude,
            longitude: post.location?.longitude,
          })).filter((post) => post.text)
        );
      })
      .catch(() => {
        if (active) setError('Live posts are unavailable.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [rawTag]);

  const posts = useMemo(() => {
    const local = [
      ...MOCK_FEED_POSTS.filter((post) => `${post.caption} ${post.hashtags.join(' ')} ${post.location || ''}`.toLowerCase().includes(needle)).map((post) => ({
        id: post.id,
        name: post.name,
        text: post.caption,
        place: post.location,
        latitude: undefined,
        longitude: undefined,
      })),
      ...MOCK_VERIFIED_VOICE.filter((post) => `${post.text} ${post.city}`.toLowerCase().includes(needle)).map((post) => ({
        id: post.id,
        name: post.name,
        text: post.text,
        place: `${post.city}, ${post.country}`,
        latitude: post.latitude,
        longitude: post.longitude,
      })),
    ];
    const merged = [...remotePosts];
    local.forEach((post) => {
      if (!merged.some((item) => item.id === post.id)) merged.push(post);
    });
    return merged;
  }, [needle, remotePosts]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back} accessibilityLabel="Go back">
          <ArrowLeft size={22} color="#111" />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title}>{hashtag}</Text>
          <Text style={styles.subtitle}>
            {trend ? `${formatCount(trend.posts)} posts · ${trend.country}` : 'Trending discussion'}
          </Text>
        </View>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {loading ? (
        <ActivityIndicator color="#111" style={styles.loader} />
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item.id}
          contentContainerStyle={posts.length === 0 ? styles.emptyWrap : styles.list}
          ListEmptyComponent={<Text style={styles.empty}>No posts for this hashtag yet.</Text>}
          renderItem={({ item }) => (
            <Pressable
              style={styles.card}
              onPress={() => {
                if (item.latitude === undefined || item.longitude === undefined) return;
                router.push({
                  pathname: '/explore',
                  params: {
                    category: 'global-pulse',
                    lat: String(item.latitude),
                    lng: String(item.longitude),
                  },
                });
              }}
            >
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.body}>{item.text}</Text>
              {item.place ? (
                <View style={styles.placeRow}>
                  <MapPin size={14} color="#3B82F6" />
                  <Text style={styles.place}>{item.place}</Text>
                </View>
              ) : null}
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  back: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111',
  },
  subtitle: {
    marginTop: 2,
    color: '#6B7280',
    fontSize: 13,
  },
  error: {
    marginHorizontal: 16,
    marginBottom: 8,
    color: '#991B1B',
  },
  loader: {
    marginTop: 32,
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  emptyWrap: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  empty: {
    textAlign: 'center',
    color: '#6B7280',
    fontSize: 15,
  },
  card: {
    borderWidth: 1,
    borderColor: '#EFEFEF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  name: {
    fontWeight: '700',
    color: '#111',
    fontSize: 15,
  },
  body: {
    marginTop: 8,
    color: '#1F2937',
    fontSize: 15,
    lineHeight: 22,
  },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  place: {
    color: '#3B82F6',
    fontSize: 13,
    fontWeight: '600',
  },
});
