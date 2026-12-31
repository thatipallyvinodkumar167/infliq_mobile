import React, { useEffect, useMemo, useState } from 'react';
import { Image, Share, StyleSheet, Text, View } from 'react-native';
import type { Region } from 'react-native-maps';
// Temporarily stubbed for local Android testing without Google Maps API key
const MapView = ({ children, style }: any) => (
  <View style={[style, { position: 'relative', overflow: 'hidden', backgroundColor: '#0A0E1A' }]}>
    {children}
  </View>
);
const Marker = ({ children, coordinate }: any) => {
  const lat = coordinate?.latitude ?? 0;
  const lng = coordinate?.longitude ?? 0;
  const top = `${Math.min(82, Math.max(14, ((90 - lat) / 180) * 100))}%`;
  const left = `${Math.min(86, Math.max(6, ((lng + 180) / 360) * 100))}%`;
  return <View style={{ position: 'absolute', top: top as any, left: left as any }}>{children}</View>;
};
import { useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BadgeCheck } from 'lucide-react-native';
import type { VerifiedVoicePost } from '../../data/mockVerifiedVoice';
import { PULSE_COLORS, type GlobalPulseItem } from '../../data/mockGlobalPulse';
import type { TrendingHashtag } from '../../data/mockHashtags';
import { feedV2Api, hashtagsV2Api } from '../../services/infliqApi';
import { MapSection, MapSectionSelector } from './MapSectionSelector';
import { MapDetailBottomSheet, MapSheet } from './MapDetailBottomSheet';
import { InfliqHeader, INFLIQ_HEADER_HEIGHT } from '../InfliqHeader';

const WORLD: Region = {
  latitude: 18,
  longitude: 10,
  latitudeDelta: 80,
  longitudeDelta: 80,
};

function formatCount(num: number): string {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return String(num);
}

type HashtagPin = TrendingHashtag & { count?: number; members?: TrendingHashtag[] };

function clusterHashtags(items: TrendingHashtag[], latitudeDelta: number): HashtagPin[] {
  if (latitudeDelta < 18) return items;
  const groups = new Map<string, TrendingHashtag[]>();
  items.forEach((item) => {
    const key = `${Math.round(item.latitude / 12)}:${Math.round(item.longitude / 12)}`;
    const list = groups.get(key) || [];
    list.push(item);
    groups.set(key, list);
  });
  return Array.from(groups.values()).flatMap((group) => {
    const lead = [...group].sort((a, b) => a.rank - b.rank)[0];
    if (!lead) return [];
    const latitude = group.reduce((sum, item) => sum + item.latitude, 0) / group.length;
    const longitude = group.reduce((sum, item) => sum + item.longitude, 0) / group.length;
    return [{ ...lead, latitude, longitude, count: group.length, members: group }];
  });
}

export default function WorldMapScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const [section, setSection] = useState<MapSection>('verified');
  const [region, setRegion] = useState<Region>(WORLD);
  const [sheet, setSheet] = useState<MapSheet | null>(null);
  const [liked, setLiked] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [verifiedPosts, setVerifiedPosts] = useState<VerifiedVoicePost[]>([]);
  const [pulseItems, setPulseItems] = useState<GlobalPulseItem[]>([]);
  const [trendingTags, setTrendingTags] = useState<TrendingHashtag[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      feedV2Api.verified().catch(() => null),
      feedV2Api.globalPulse().catch(() => null),
      hashtagsV2Api.trending().catch(() => null),
    ]).then(([vRes, pRes, hRes]: any[]) => {
      if (!active) return;
      const vList = Array.isArray(vRes?.posts) ? vRes.posts : Array.isArray(vRes) ? vRes : [];
      setVerifiedPosts(
        vList.map((p: any, i: number) => ({
          id: String(p.id || i),
          name: String(p.author?.name || p.author?.username || 'Creator'),
          username: String(p.author?.username || 'creator'),
          avatar: String(p.author?.avatar || ''),
          category: String(p.category || 'Verified'),
          text: String(p.caption || ''),
          city: String(p.city || p.location || 'Global'),
          country: String(p.country || ''),
          timestamp: p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '',
          likes: Number(p.likesCount ?? 0),
          image: p.media?.[0]?.url,
          latitude: Number(p.latitude ?? 18 + (i % 5) * 4),
          longitude: Number(p.longitude ?? 10 + (i % 7) * 8),
        })),
      );
      const pList = Array.isArray(pRes?.posts) ? pRes.posts : Array.isArray(pRes) ? pRes : [];
      setPulseItems(
        pList.map((p: any, i: number) => ({
          id: String(p.id || i),
          title: String(p.title || p.caption || 'Global Pulse'),
          category: (p.category || 'World') as GlobalPulseItem['category'],
          city: String(p.city || p.location || 'Global'),
          country: String(p.country || ''),
          description: String(p.caption || p.description || ''),
          discussions: Number(p.commentsCount ?? p.discussions ?? 0),
          latitude: Number(p.latitude ?? 15 + (i % 5) * 5),
          longitude: Number(p.longitude ?? -20 + (i % 7) * 12),
        })),
      );
      const hList = Array.isArray(hRes?.hashtags) ? hRes.hashtags : Array.isArray(hRes) ? hRes : [];
      setTrendingTags(
        hList.map((h: any, i: number) => ({
          id: String(h.id || h.tag || i),
          tag: String(h.tag?.startsWith('#') ? h.tag : `#${h.tag || 'infliq'}`),
          rank: Number(h.rank ?? i + 1),
          region: String(h.region || 'Global'),
          country: String(h.country || 'World'),
          posts: Number(h.postsCount ?? h.posts ?? 0),
          latitude: Number(h.latitude ?? 20 + (i % 5) * 6),
          longitude: Number(h.longitude ?? 0 + (i % 7) * 10),
        })),
      );
    });
    return () => {
      active = false;
    };
  }, []);

  const hashtagPins = useMemo(
    () => clusterHashtags(trendingTags, region.latitudeDelta),
    [trendingTags, region.latitudeDelta]
  );

  const openVoice = (post: VerifiedVoicePost) => {
    setSelectedId(post.id);
    setLiked(false);
    setSheet({
      title: post.name,
      subtitle: `@${post.username} · ${post.category}`,
      body: post.text,
      meta: `${post.city}, ${post.country} · ${post.timestamp} · ${formatCount(post.likes)} likes`,
      image: post.image,
      avatar: post.avatar,
      verified: true,
      actionLabel: 'View post',
      onAction: () => router.push(`/hashtag/${encodeURIComponent(post.city)}`),
    });
  };

  const openPulse = (item: GlobalPulseItem) => {
    setSelectedId(item.id);
    setLiked(false);
    setSheet({
      title: item.title,
      subtitle: `${item.category} · ${item.city}`,
      body: item.description,
      meta: `${item.country} · ${formatCount(item.discussions)} discussions`,
      verified: false,
      actionLabel: 'Open discussion',
      onAction: () => router.push('/(tabs)/feed'),
    });
  };

  const openTag = (item: HashtagPin) => {
    setSelectedId(item.id);
    setLiked(false);
    const extra = item.count && item.count > 1 ? ` · ${item.count} nearby tags` : '';
    setSheet({
      title: item.tag,
      subtitle: `Rank ${item.rank} · ${item.region}`,
      body: item.members && item.members.length > 1
        ? item.members.map((member) => member.tag).join('  ')
        : `${item.tag} is trending in ${item.country}.`,
      meta: `${item.country}${extra} · ${formatCount(item.posts)} posts`,
      actionLabel: 'Open hashtag',
      onAction: () => router.push(`/hashtag/${encodeURIComponent(item.tag.replace('#', ''))}`),
    });
  };

  return (
    <View style={styles.screen}>
      {focused ? <StatusBar style="dark" /> : null}
      <MapView
        style={StyleSheet.absoluteFill}
        initialRegion={WORLD}
        mapType="hybrid"
        rotateEnabled
        pitchEnabled
        showsCompass
        onRegionChangeComplete={setRegion}
      >
        {section === 'verified' && verifiedPosts.map((post) => (
          <Marker
            key={post.id}
            coordinate={{ latitude: post.latitude, longitude: post.longitude }}
            tracksViewChanges
            onPress={() => openVoice(post)}
          >
            <View style={[styles.avatarPin, selectedId === post.id && styles.avatarPinActive]}>
              <Image source={{ uri: post.avatar }} style={styles.avatar} />
              <View style={styles.badge}><BadgeCheck size={12} color="#0F172A" /></View>
            </View>
          </Marker>
        ))}
        {section === 'pulse' && pulseItems.map((item) => (
          <Marker
            key={item.id}
            coordinate={{ latitude: item.latitude, longitude: item.longitude }}
            tracksViewChanges={false}
            onPress={() => openPulse(item)}
          >
            <View style={[styles.pulsePin, { backgroundColor: PULSE_COLORS[item.category] || '#5F03FF' }]}>
              <Text style={styles.pulseText}>{item.category.slice(0, 1)}</Text>
            </View>
          </Marker>
        ))}
        {section === 'hashtags' && hashtagPins.map((item) => (
          <Marker
            key={`${item.id}-${item.count || 1}`}
            coordinate={{ latitude: item.latitude, longitude: item.longitude }}
            tracksViewChanges={false}
            onPress={() => openTag(item)}
          >
            <View style={styles.hashPin}>
              <Text style={styles.hashText}>{item.count && item.count > 1 ? item.count : item.rank}</Text>
            </View>
          </Marker>
        ))}
      </MapView>

      <InfliqHeader />

      <View style={[styles.topBar, { top: insets.top + INFLIQ_HEADER_HEIGHT + 8 }]}>
        <MapSectionSelector
          value={section}
          onChange={(next) => {
            setSection(next);
            setSheet(null);
            setSelectedId(null);
          }}
        />
      </View>

      <MapDetailBottomSheet
        sheet={sheet}
        liked={liked}
        onClose={() => setSheet(null)}
        onLike={() => setLiked((value) => !value)}
        onShare={() => {
          if (!sheet) return;
          Share.share({ message: `${sheet.title}\n${sheet.body}` });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#020617' },
  topBar: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarPin: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 2,
    borderColor: '#F8FAFC',
    overflow: 'visible',
  },
  avatarPinActive: { borderColor: '#38BDF8' },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#1E293B' },
  badge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#38BDF8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulsePin: {
    minWidth: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#0F172A',
  },
  pulseText: { color: '#0F172A', fontWeight: '800', fontSize: 13 },
  hashPin: {
    minWidth: 30,
    height: 30,
    paddingHorizontal: 6,
    borderRadius: 15,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hashText: { color: '#0F172A', fontWeight: '800', fontSize: 12 },
});
