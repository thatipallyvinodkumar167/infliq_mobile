import React, { useState } from 'react';
import {
  Dimensions,
  Image,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  BadgeCheck,
  ChevronRight,
  Download,
  Forward,
  Heart,
  MessageSquare,
  MoreHorizontal,
  MoreVertical,
  Repeat2,
  Share2,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';

const { width: SCREEN_W } = Dimensions.get('window');

const MORE_VISION = [
  {
    id: 'vis-2',
    title: 'Kyoto Rain & Peaceful Temple Walk in 4K HDR',
    views: '1.2M views · 1 week ago',
    thumb: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600&q=80',
  },
  {
    id: 'vis-3',
    title: 'Minimalist Desk Setup & Creative Workflow 2026',
    views: '840K views · 5 days ago',
    thumb: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=600&q=80',
  },
];

// Exact match for Figma 4:20384 / 3:20911 (Videos - Shorts) & 4:20564 (Vision)
export default function VideosScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const [mode, setMode] = useState<'shorts' | 'vision'>('shorts');
  const [following, setFollowing] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [shortLiked, setShortLiked] = useState(false);
  const [visionLiked, setVisionLiked] = useState(false);

  if (mode === 'shorts') {
    return (
      <View style={styles.shortsRoot}>
        <StatusBar barStyle="light-content" />
        <Image
          source={{ uri: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1080&q=80' }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
        <View style={styles.shortsDim} />

        {/* Top Floating Header: Shorts | Vision */}
        <SafeAreaView edges={['top']} style={styles.floatingTopTabs}>
          <TouchableOpacity onPress={() => setMode('shorts')}>
            <Text style={styles.topTabActiveLight}>Shorts</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setMode('vision')}>
            <Text style={styles.topTabInactiveLight}>Vision</Text>
          </TouchableOpacity>
        </SafeAreaView>

        {/* Right Vertical Rail: Finger-heart 2.5 K | Comment 256 | Remix 32 | Share 44 | ⋮ */}
        <View style={styles.rightRail}>
          <TouchableOpacity onPress={() => setShortLiked((v) => !v)} style={styles.railItem}>
            <Text style={{ fontSize: 24 }}>{shortLiked ? '💜' : '🫰'}</Text>
            <Text style={styles.railCount}>{shortLiked ? '2.6 K' : '2.5 K'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.railItem}>
            <MessageSquare size={24} color="#FFFFFF" />
            <Text style={styles.railCount}>256</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.railItem}>
            <Repeat2 size={24} color="#FFFFFF" />
            <Text style={styles.railCount}>32</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => Share.share({ message: 'Watch Valley Of Nature on INFLIQ Shorts!' })}
            style={styles.railItem}
          >
            <Forward size={24} color="#FFFFFF" />
            <Text style={styles.railCount}>44</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.railItem}>
            <MoreVertical size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Bottom-Left Creator Overlay: Avatar + Rizwana verified + Purple "+ Follow" Pill + Caption */}
        <View style={styles.bottomCreator}>
          <View style={styles.creatorRow}>
            <Image
              source={{ uri: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=120&q=80' }}
              style={styles.creatorAvatar}
            />
            <Text style={styles.creatorName}>Rizwana</Text>
            <BadgeCheck size={16} color="#FFFFFF" fill="#5F03FF" />
            <TouchableOpacity
              onPress={() => setFollowing((v) => !v)}
              style={[styles.followPill, following && { backgroundColor: 'rgba(255,255,255,0.22)' }]}
            >
              <Text style={styles.followPillText}>{following ? 'Following' : '+ Follow'}</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.shortCaption}>
            Valley Of Nature  <Text style={{ fontWeight: '700' }}>#Nature</Text>
          </Text>
        </View>
      </View>
    );
  }

  // Exact Figma 4:20564 (Vision)
  return (
    <SafeAreaView style={[styles.visionRoot, { backgroundColor: theme.colors.surfaceDefault }]} edges={['top']}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      {/* Top Header: Shorts | Vision */}
      <View style={styles.visionTopTabs}>
        <TouchableOpacity onPress={() => setMode('shorts')}>
          <Text style={[styles.visionTabText, { color: theme.colors.textMuted }]}>Shorts</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setMode('vision')}>
          <Text style={[styles.visionTabText, { color: theme.colors.textPrimary }]}>Vision</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        {/* 16:9 Edge-to-Edge Video Thumbnail */}
        <TouchableOpacity
          activeOpacity={0.92}
          onPress={() => router.push('/vision/vis-1' as never)}
          style={styles.visionHero}
        >
          <Image
            source={{ uri: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=960&q=80' }}
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
          />
        </TouchableOpacity>

        <View style={styles.visionBody}>
          <Text style={[styles.visionTitle, { color: theme.colors.textPrimary }]}>
            Breathtaking Places on Earth | Peaceful Nature in 4K
          </Text>
          <Text style={[styles.visionMeta, { color: theme.colors.textSecondary }]}>
            2.5M views · 3 days ago{'  '}
            <Text style={{ color: '#2563EB' }}>#Nature  #Travel</Text>
          </Text>

          {/* Action Pills: ♡ 125K | Share | Save | ••• */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
            <TouchableOpacity
              onPress={() => setVisionLiked((v) => !v)}
              style={[styles.actionPill, { backgroundColor: theme.colors.surfaceElevated }]}
            >
              <Heart
                size={16}
                color={visionLiked ? '#5F03FF' : theme.colors.textPrimary}
                fill={visionLiked ? '#5F03FF' : 'transparent'}
              />
              <Text style={[styles.actionPillText, { color: theme.colors.textPrimary }]}>125K</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => Share.share({ message: 'Watch Peaceful Nature in 4K on INFLIQ Vision!' })}
              style={[styles.actionPill, { backgroundColor: theme.colors.surfaceElevated }]}
            >
              <Share2 size={16} color={theme.colors.textPrimary} />
              <Text style={[styles.actionPillText, { color: theme.colors.textPrimary }]}>Share</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.actionPill, { backgroundColor: theme.colors.surfaceElevated }]}>
              <Download size={16} color={theme.colors.textPrimary} />
              <Text style={[styles.actionPillText, { color: theme.colors.textPrimary }]}>Save</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.actionPill, { backgroundColor: theme.colors.surfaceElevated }]}>
              <MoreHorizontal size={16} color={theme.colors.textPrimary} />
            </TouchableOpacity>
          </ScrollView>

          {/* Creator Row + Purple Subscribe Pill */}
          <View style={styles.visionCreatorRow}>
            <Image
              source={{ uri: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=120&q=80' }}
              style={styles.visionCreatorAvatar}
            />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <Text style={[styles.visionCreatorName, { color: theme.colors.textPrimary }]}>Rizwana</Text>
                <BadgeCheck size={15} color="#FFFFFF" fill="#5F03FF" />
              </View>
              <Text style={{ color: theme.colors.textSecondary, fontSize: 12 }}>2.8M subscribers</Text>
            </View>
            <TouchableOpacity
              onPress={() => setSubscribed((v) => !v)}
              style={[
                styles.subscribePill,
                { backgroundColor: subscribed ? theme.colors.surfaceElevated : '#5F03FF' },
              ]}
            >
              <Text style={{ color: subscribed ? theme.colors.textPrimary : '#FFFFFF', fontWeight: '700', fontSize: 13 }}>
                {subscribed ? 'Subscribed' : 'Subscribe'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Description Box */}
          <View style={[styles.infoBox, { backgroundColor: theme.colors.surfaceElevated }]}>
            <Text style={{ color: theme.colors.textPrimary, fontWeight: '700', fontSize: 13 }}>
              2.5M views · 3 days ago
            </Text>
            <Text style={{ color: theme.colors.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 4 }}>
              Escape into the quiet beauty of wild coastlines, clear water and endless horizons. Filmed in cinematic 4K...{' '}
              <Text style={{ color: theme.colors.textPrimary, fontWeight: '600' }}>more</Text>
            </Text>
          </View>

          {/* Comments Preview Box */}
          <View style={[styles.infoBox, { backgroundColor: theme.colors.surfaceElevated }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: theme.colors.textSecondary, fontSize: 13, fontWeight: '600' }}>
                Comments 12K
              </Text>
              <ChevronRight size={16} color={theme.colors.textSecondary} />
            </View>
            <Text style={{ color: theme.colors.textPrimary, fontSize: 13, marginTop: 6 }}>
              "This is exactly what I needed today."
            </Text>
          </View>

          {/* More Like This */}
          <Text style={[styles.moreTitle, { color: theme.colors.textPrimary }]}>More like this</Text>
          {MORE_VISION.map((v) => (
            <TouchableOpacity
              key={v.id}
              onPress={() => router.push(`/vision/${v.id}` as never)}
              style={styles.moreCard}
            >
              <Image source={{ uri: v.thumb }} style={styles.moreThumb} />
              <Text style={[styles.moreCardTitle, { color: theme.colors.textPrimary }]} numberOfLines={2}>
                {v.title}
              </Text>
              <Text style={{ color: theme.colors.textSecondary, fontSize: 12 }}>{v.views}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  shortsRoot: { flex: 1, backgroundColor: '#000' },
  shortsDim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  floatingTopTabs: {
    position: 'absolute',
    top: 8,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    zIndex: 10,
  },
  topTabActiveLight: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  topTabInactiveLight: { color: 'rgba(255,255,255,0.6)', fontSize: 20, fontWeight: '700' },
  rightRail: {
    position: 'absolute',
    right: 16,
    bottom: 36,
    alignItems: 'center',
    gap: 18,
  },
  railItem: { alignItems: 'center', gap: 4 },
  railCount: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  bottomCreator: {
    position: 'absolute',
    left: 16,
    right: 84,
    bottom: 24,
    gap: 10,
  },
  creatorRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  creatorAvatar: { width: 42, height: 42, borderRadius: 21, borderWidth: 1.5, borderColor: '#FFFFFF' },
  creatorName: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  followPill: {
    backgroundColor: '#5F03FF',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    marginLeft: 4,
  },
  followPillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  shortCaption: { color: '#FFFFFF', fontSize: 13 },
  visionRoot: { flex: 1 },
  visionTopTabs: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    paddingVertical: 12,
  },
  visionTabText: { fontSize: 20, fontWeight: '800' },
  visionHero: { width: SCREEN_W, height: SCREEN_W * 0.56, backgroundColor: '#111' },
  visionBody: { padding: 16, gap: 12 },
  visionTitle: { fontSize: 19, fontWeight: '800', lineHeight: 25 },
  visionMeta: { fontSize: 13 },
  pillRow: { gap: 10, paddingVertical: 4 },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  actionPillText: { fontSize: 13, fontWeight: '600' },
  visionCreatorRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  visionCreatorAvatar: { width: 42, height: 42, borderRadius: 21 },
  visionCreatorName: { fontSize: 15, fontWeight: '700' },
  subscribePill: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: 999 },
  infoBox: { borderRadius: 16, padding: 14 },
  moreTitle: { fontSize: 17, fontWeight: '800', marginTop: 6 },
  moreCard: { gap: 6, marginTop: 4 },
  moreThumb: { width: '100%', height: 175, borderRadius: 16 },
  moreCardTitle: { fontSize: 15, fontWeight: '700' },
});
