import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  RefreshControl,
  ActivityIndicator,
  useWindowDimensions,
  DeviceEventEmitter,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  BadgeCheck,
  Globe,
  Hash,
  Heart,
  MapPin,
  MessageCircle,
  Search,
} from 'lucide-react-native';
import MapView, { Marker } from 'react-native-maps';
import { exploreAPI } from '../services/api';
import { MAP_POSTS, TRENDING_HASHTAGS, TRENDING_HOTSPOTS } from '../app/(tabs)/explore-screen';

const VERIFIED_CATEGORIES = new Set(['celebrity', 'politician', 'entrepreneur', 'business']);

type VoicePost = {
  id: string;
  name: string;
  avatar?: string;
  category: string;
  text: string;
  timestamp: string;
  likes: number;
  comments: number;
  city?: string;
  region?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
};

type PulseItem = {
  id: string;
  title: string;
  description: string;
  country?: string;
  region?: string;
  posts?: number;
  icon?: string;
  latitude?: number;
  longitude?: number;
};

type HashtagItem = {
  id: string;
  hashtag: string;
  country: string;
  state?: string;
  posts: number;
  latitude?: number;
  longitude?: number;
};

function formatCount(num: number): string {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return String(num);
}

function categoryLabel(category: string): string {
  if (!category) return 'Verified';
  return category.charAt(0).toUpperCase() + category.slice(1);
}

function asNumber(value: unknown): number | undefined {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function normalizeVoicePost(raw: any): VoicePost | null {
  if (!raw) return null;
  const user = raw.user || {};
  const category = String(user.category || raw.category || 'verified');
  const verified = user.verified === true || user.isVerified === true || raw.type === 'verified-voice' || VERIFIED_CATEGORIES.has(category);
  if (!verified && !VERIFIED_CATEGORIES.has(category) && raw.type !== 'verified-voice') {
    return null;
  }

  const location = raw.location || {};
  const coordinates = location.coordinates || location;
  const text = raw.content?.text || raw.content?.caption || (typeof raw.content === 'string' ? raw.content : '') || raw.caption || '';
  if (!text && !user.name && !raw.name) return null;

  return {
    id: String(raw.id || raw._id || `${user.id || 'post'}-${text.slice(0, 12)}`),
    name: user.name || raw.name || 'Verified user',
    avatar: user.avatar || raw.avatar,
    category,
    text,
    timestamp: raw.content?.timestamp || raw.createdAt || raw.timestamp || '',
    likes: Number(raw.stats?.likes ?? raw.likesCount ?? raw.likes ?? 0) || 0,
    comments: Number(raw.stats?.comments ?? raw.commentsCount ?? raw.comments ?? 0) || 0,
    city: location.city,
    region: location.state || location.region,
    country: location.country,
    latitude: asNumber(coordinates.latitude ?? location.latitude),
    longitude: asNumber(coordinates.longitude ?? location.longitude),
  };
}

function catalogVoicePosts(): VoicePost[] {
  return MAP_POSTS.map(normalizeVoicePost).filter((post): post is VoicePost => post !== null);
}

function catalogHashtags(): HashtagItem[] {
  return TRENDING_HASHTAGS.map((item) => ({
    id: item.id,
    hashtag: item.hashtag,
    country: item.country,
    state: item.state,
    posts: item.posts,
    latitude: item.location?.latitude,
    longitude: item.location?.longitude,
  }));
}

function catalogPulse(): PulseItem[] {
  return TRENDING_HOTSPOTS.map((item) => ({
    id: item.id,
    title: item.title,
    description: item.description,
    country: item.country,
    posts: item.posts,
    icon: item.icon,
    latitude: item.location?.latitude,
    longitude: item.location?.longitude,
  }));
}

export default function HomePage() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const horizontalPadding = width >= 768 ? 28 : 16;

  const mapRef = useRef<MapView>(null);
  const [voicePosts, setVoicePosts] = useState<VoicePost[]>(() => catalogVoicePosts());
  const [pulseItems, setPulseItems] = useState<PulseItem[]>(() => catalogPulse());
  const [hashtags, setHashtags] = useState<HashtagItem[]>(() => catalogHashtags());
  const [country, setCountry] = useState('Worldwide');
  const [region, setRegion] = useState('All');
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHome = useCallback(async () => {
    let nextError: string | null = null;
    const voice: VoicePost[] = [];
    const pulse: PulseItem[] = [];
    const tags: HashtagItem[] = [];

    try {
      const stored = await AsyncStorage.getItem('local_map_feed_posts');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          parsed.forEach((item) => {
            const post = normalizeVoicePost(item);
            if (post) voice.push(post);
          });
        }
      }
    } catch (storageError) {
      console.warn('[Home] Could not read verified posts', storageError);
      nextError = 'Some saved posts could not be loaded.';
    }

    try {
      const remote = await exploreAPI.getPosts({ limit: '30' });
      if (Array.isArray(remote)) {
        remote.forEach((item) => {
          const post = normalizeVoicePost(item);
          if (post && !voice.some((existing) => existing.id === post.id)) {
            voice.push(post);
          }
        });
      }
    } catch (apiError) {
      console.warn('[Home] Verified posts request failed', apiError);
      nextError = 'Live posts are unavailable. Showing saved posts.';
    }

    catalogVoicePosts().forEach((post) => {
      if (!voice.some((existing) => existing.id === post.id)) {
        voice.push(post);
      }
    });

    try {
      const trending = await exploreAPI.getPosts({ type: 'global-pulse', limit: '20' });
      if (Array.isArray(trending)) {
        trending.forEach((item: any) => {
          if (!item?.title && !item?.description) return;
          pulse.push({
            id: String(item.id || item._id || item.title),
            title: item.title || item.name || 'Discussion',
            description: item.description || item.content?.text || item.summary || '',
            country: item.country || item.location?.country,
            region: item.region || item.location?.state || item.location?.city,
            posts: Number(item.posts ?? item.postsCount ?? item.stats?.comments ?? 0) || undefined,
            latitude: asNumber(item.location?.latitude ?? item.latitude),
            longitude: asNumber(item.location?.longitude ?? item.longitude),
          });
        });
      }
    } catch (apiError) {
      console.warn('[Home] Global pulse request failed', apiError);
    }

    catalogPulse().forEach((item) => {
      if (!pulse.some((existing) => existing.id === item.id)) {
        pulse.push(item);
      }
    });

    catalogHashtags().forEach((item) => tags.push(item));

    setVoicePosts(voice);
    setPulseItems(pulse.filter((item) => item.title && item.description));
    setHashtags(tags);
    setError(voice.length === 0 && pulse.length === 0 && tags.length === 0 ? 'Nothing to show right now.' : nextError);
  }, []);

  useEffect(() => {
    let active = true;
    loadHome().finally(() => {
      if (active) setLoading(false);
    });
    const subscription = DeviceEventEmitter.addListener('infliq-map-feed-updated', () => {
      loadHome();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [loadHome]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadHome();
    setRefreshing(false);
  }, [loadHome]);

  const countries = useMemo(() => {
    const names = Array.from(new Set(hashtags.map((item) => item.country))).sort();
    return ['Worldwide', ...names];
  }, [hashtags]);

  const regions = useMemo(() => {
    if (country === 'Worldwide') return ['All'];
    const names = Array.from(
      new Set(
        hashtags
          .filter((item) => item.country === country && item.state)
          .map((item) => item.state as string)
      )
    ).sort();
    return ['All', ...names];
  }, [hashtags, country]);

  const visibleHashtags = useMemo(() => {
    const filtered = hashtags.filter((item) => {
      if (country !== 'Worldwide' && item.country !== country) return false;
      if (region !== 'All' && item.state !== region) return false;
      return true;
    });
    return [...filtered].sort((a, b) => b.posts - a.posts).slice(0, 25);
  }, [hashtags, country, region]);

  const openMap = (latitude?: number, longitude?: number) => {
    if (latitude === undefined || longitude === undefined) return;
    mapRef.current?.animateToRegion(
      {
        latitude,
        longitude,
        latitudeDelta: 8,
        longitudeDelta: 8,
      },
      700
    );
  };

  const openHashtag = (tag: string) => {
    router.push(`/hashtag/${encodeURIComponent(tag.replace(/^#/, ''))}`);
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={[styles.header, { paddingHorizontal: horizontalPadding }]}>
        <Pressable onPress={() => router.push('/chat')} style={styles.iconButton} accessibilityLabel="Messages">
          <MessageCircle size={24} color="#333" />
        </Pressable>
        <Text style={styles.brand}>Infliq</Text>
        <Pressable onPress={() => router.push('/search')} style={styles.iconButton} accessibilityLabel="Search">
          <Search size={24} color="#333" />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingHorizontal: horizontalPadding, paddingBottom: 120 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3B82F6" />}
      >
        {error ? <Text style={styles.errorBanner}>{error}</Text> : null}

        <View style={[styles.mapWrap, { height: width >= 768 ? 420 : 300 }]}>
          <MapView
            ref={mapRef}
            style={styles.map}
            initialRegion={{
              latitude: 20.5937,
              longitude: 78.9629,
              latitudeDelta: 50,
              longitudeDelta: 50,
            }}
          >
            {voicePosts.map((post) =>
              post.latitude !== undefined && post.longitude !== undefined ? (
                <Marker
                  key={`voice-${post.id}`}
                  coordinate={{ latitude: post.latitude, longitude: post.longitude }}
                  title={post.name}
                  description={post.text}
                  pinColor="#3B82F6"
                />
              ) : null
            )}
            {pulseItems.map((item) =>
              item.latitude !== undefined && item.longitude !== undefined ? (
                <Marker
                  key={`pulse-${item.id}`}
                  coordinate={{ latitude: item.latitude, longitude: item.longitude }}
                  title={item.title}
                  description={item.description}
                  pinColor="#7C3AED"
                />
              ) : null
            )}
          </MapView>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Verified Voice</Text>
          <Text style={styles.sectionSubtitle}>Posts from verified public figures and businesses</Text>
          {loading ? (
            <ActivityIndicator color="#3B82F6" style={styles.loader} />
          ) : voicePosts.length === 0 ? (
            <Text style={styles.empty}>No verified posts yet.</Text>
          ) : (
            voicePosts.map((post) => {
              const place = [post.city, post.country].filter(Boolean).join(', ');
              const isLiked = liked[post.id] === true;
              return (
                <View key={post.id} style={styles.voiceCard}>
                  <View style={styles.voiceHeader}>
                    {post.avatar ? (
                      <Image source={{ uri: post.avatar }} style={styles.avatar} contentFit="cover" />
                    ) : (
                      <View style={[styles.avatar, styles.avatarFallback]} />
                    )}
                    <View style={styles.voiceIdentity}>
                      <View style={styles.nameRow}>
                        <Text style={styles.name} numberOfLines={1}>{post.name}</Text>
                        <BadgeCheck size={16} color="#3B82F6" />
                      </View>
                      <Text style={styles.meta} numberOfLines={1}>
                        {categoryLabel(post.category)}
                        {post.timestamp ? ` · ${post.timestamp}` : ''}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.postText}>{post.text}</Text>
                  {place ? (
                    <Pressable style={styles.locationRow} onPress={() => openMap(post.latitude, post.longitude)}>
                      <MapPin size={14} color="#3B82F6" />
                      <Text style={styles.locationText}>{place}</Text>
                      <Text style={styles.mapLink}>View on map</Text>
                    </Pressable>
                  ) : null}
                  <View style={styles.actions}>
                    <Pressable
                      style={styles.action}
                      onPress={() => setLiked((current) => ({ ...current, [post.id]: !current[post.id] }))}
                    >
                      <Heart size={18} color={isLiked ? '#EF4444' : '#333'} fill={isLiked ? '#EF4444' : 'transparent'} />
                      <Text style={styles.actionText}>{formatCount(post.likes + (isLiked ? 1 : 0))}</Text>
                    </Pressable>
                    <View style={styles.action}>
                      <MessageCircle size={18} color="#333" />
                      <Text style={styles.actionText}>{formatCount(post.comments)}</Text>
                    </View>
                    <Pressable style={styles.action} onPress={() => Share.share({ message: `${post.name}: ${post.text}` })}>
                      <Text style={styles.actionText}>Share</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.pulseHeading}>
            <Globe size={18} color="#6D28D9" />
            <Text style={[styles.sectionTitle, styles.pulseTitle]}>Global Pulse</Text>
          </View>
          <Text style={styles.sectionSubtitle}>Trending public conversations around the world</Text>
          {loading ? (
            <ActivityIndicator color="#6D28D9" style={styles.loader} />
          ) : pulseItems.length === 0 ? (
            <Text style={styles.empty}>No live discussions right now.</Text>
          ) : (
            pulseItems.map((item) => {
              const place = [item.region, item.country].filter(Boolean).join(', ');
              return (
                <Pressable
                  key={item.id}
                  style={styles.pulseCard}
                  onPress={() => openMap(item.latitude, item.longitude)}
                >
                  <Text style={styles.pulseIcon}>{item.icon || '●'}</Text>
                  <View style={styles.pulseBody}>
                    <Text style={styles.pulseName}>{item.title}</Text>
                    <Text style={styles.pulseDescription} numberOfLines={3}>{item.description}</Text>
                    <Text style={styles.pulseMeta}>
                      {place || 'Worldwide'}
                      {item.posts ? ` · ${formatCount(item.posts)} posts` : ''}
                    </Text>
                  </View>
                </Pressable>
              );
            })
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.pulseHeading}>
            <Hash size={18} color="#111" />
            <Text style={styles.sectionTitle}>Trending Hashtags</Text>
          </View>
          <Text style={styles.sectionSubtitle}>Top 25 in the selected country or region</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            {countries.map((name) => {
              const selected = name === country;
              return (
                <Pressable
                  key={name}
                  style={[styles.chip, selected && styles.chipSelected]}
                  onPress={() => {
                    setCountry(name);
                    setRegion('All');
                  }}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          {regions.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
              {regions.map((name) => {
                const selected = name === region;
                return (
                  <Pressable
                    key={name}
                    style={[styles.chip, styles.regionChip, selected && styles.chipSelected]}
                    onPress={() => setRegion(name)}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{name}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
          {loading ? (
            <ActivityIndicator color="#111" style={styles.loader} />
          ) : visibleHashtags.length === 0 ? (
            <Text style={styles.empty}>No hashtags for this region.</Text>
          ) : (
            visibleHashtags.map((item, index) => (
              <Pressable key={item.id} style={styles.tagRow} onPress={() => openHashtag(item.hashtag)}>
                <Text style={styles.rank}>{index + 1}</Text>
                <View style={styles.tagBody}>
                  <Text style={styles.tag}>{item.hashtag}</Text>
                  <Text style={styles.tagMeta}>
                    {item.state && item.state !== 'National' ? `${item.state}, ` : ''}
                    {item.country}
                  </Text>
                </View>
                <Text style={styles.tagCount}>{formatCount(item.posts)}</Text>
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  brand: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    fontFamily: 'Inter_700Bold',
  },
  content: {
    paddingTop: 4,
  },
  mapWrap: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 22,
    borderWidth: 1,
    borderColor: '#EFEFEF',
    backgroundColor: '#E5E7EB',
  },
  map: {
    flex: 1,
  },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    color: '#991B1B',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    overflow: 'hidden',
  },
  section: {
    marginBottom: 28,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111',
  },
  sectionSubtitle: {
    marginTop: 4,
    marginBottom: 14,
    color: '#666',
    fontSize: 14,
    lineHeight: 20,
  },
  loader: {
    marginVertical: 24,
  },
  empty: {
    color: '#666',
    fontSize: 15,
    paddingVertical: 12,
  },
  voiceCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFEFEF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  voiceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F3F4F6',
  },
  avatarFallback: {
    backgroundColor: '#E5E7EB',
  },
  voiceIdentity: {
    flex: 1,
    marginLeft: 12,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111',
    flexShrink: 1,
  },
  meta: {
    marginTop: 2,
    color: '#6B7280',
    fontSize: 13,
  },
  postText: {
    marginTop: 12,
    color: '#1F2937',
    fontSize: 15,
    lineHeight: 22,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    gap: 6,
  },
  locationText: {
    color: '#374151',
    fontSize: 13,
    flexShrink: 1,
  },
  mapLink: {
    marginLeft: 'auto',
    color: '#3B82F6',
    fontSize: 13,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    marginTop: 14,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionText: {
    color: '#333',
    fontSize: 13,
    fontWeight: '600',
  },
  pulseHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pulseTitle: {
    color: '#4C1D95',
  },
  pulseCard: {
    flexDirection: 'row',
    backgroundColor: '#F5F3FF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },
  pulseIcon: {
    width: 28,
    fontSize: 18,
    marginRight: 8,
  },
  pulseBody: {
    flex: 1,
  },
  pulseName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E1B4B',
  },
  pulseDescription: {
    marginTop: 4,
    color: '#4338CA',
    fontSize: 14,
    lineHeight: 20,
  },
  pulseMeta: {
    marginTop: 8,
    color: '#6D28D9',
    fontSize: 12,
    fontWeight: '600',
  },
  filters: {
    paddingBottom: 10,
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#FFF',
  },
  regionChip: {
    backgroundColor: '#F9FAFB',
  },
  chipSelected: {
    backgroundColor: '#111',
    borderColor: '#111',
  },
  chipText: {
    color: '#111',
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextSelected: {
    color: '#FFF',
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  rank: {
    width: 28,
    color: '#9CA3AF',
    fontSize: 15,
    fontWeight: '700',
  },
  tagBody: {
    flex: 1,
  },
  tag: {
    color: '#111',
    fontSize: 16,
    fontWeight: '700',
  },
  tagMeta: {
    marginTop: 2,
    color: '#6B7280',
    fontSize: 12,
  },
  tagCount: {
    color: '#111',
    fontSize: 13,
    fontWeight: '600',
  },
});
