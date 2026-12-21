import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTheme } from '../../theme';
import { engagementApi, feedApi, postsApi, socialApi } from '../../services/api';

export default function VisionPlayerScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const postId = String(params.id || '');

  const [loading, setLoading] = useState(true);
  const [video, setVideo] = useState<Record<string, unknown> | null>(null);
  const [upNext, setUpNext] = useState<Array<Record<string, unknown>>>([]);
  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const [saved, setSaved] = useState(false);
  const [following, setFollowing] = useState(false);
  const [playing, setPlaying] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [postRes, nextRes] = await Promise.all([
        postId ? postsApi.getPost(postId).catch(() => null) : Promise.resolve(null),
        feedApi.getVision(undefined, 10, 0).catch(() => ({ videos: [] })),
      ]);
      if (postRes?.post) {
        setVideo(postRes.post);
        postsApi.recordView(postId).catch(() => {});
      }
      setUpNext((nextRes.videos || []).filter((v) => String(v.id) !== postId));
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleLike = async () => {
    if (!postId) return;
    const next = !liked;
    setLiked(next);
    setLikesCount((c) => Math.max(0, c + (next ? 1 : -1)));
    try {
      const res = next ? await engagementApi.likePost(postId) : await engagementApi.unlikePost(postId);
      setLikesCount(res.likesCount);
    } catch {
      setLiked(!next);
    }
  };

  const toggleSave = async () => {
    if (!postId) return;
    const next = !saved;
    setSaved(next);
    try {
      if (next) await engagementApi.savePost(postId);
      else await engagementApi.unsavePost(postId);
    } catch {
      setSaved(!next);
    }
  };

  const toggleFollow = async () => {
    const authorId = String(video?.author_id ?? video?.authorId ?? '');
    if (!authorId) return;
    const next = !following;
    setFollowing(next);
    try {
      if (next) await socialApi.follow(authorId);
      else await socialApi.unfollow(authorId);
    } catch {
      setFollowing(!next);
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({ message: `Watch "${String(video?.title || 'INFLIQ Vision')}" on INFLIQ!` });
      if (postId) engagementApi.sharePost(postId, 'external').catch(() => {});
    } catch {
      Alert.alert('Shared', 'Link copied');
    }
  };

  const author = (video?.author as Record<string, unknown> | undefined) || {};
  const mediaList = Array.isArray(video?.media) ? (video?.media as Array<Record<string, unknown>>) : [];
  const thumb = mediaList[0]?.thumbnail_url ? String(mediaList[0].thumbnail_url) : null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault }]}>
      <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.textPrimary }]}>INFLIQ Vision</Text>
        <TouchableOpacity onPress={() => router.push('/vision/upload' as never)} style={styles.iconBtn}>
          <Ionicons name="cloud-upload-outline" size={22} color={theme.colors.primary} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 36 }}>
          {/* 16:9 Player Stage */}
          <TouchableOpacity activeOpacity={0.9} onPress={() => setPlaying((p) => !p)} style={styles.playerBox}>
            {thumb ? (
              <Image source={{ uri: thumb }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            ) : (
              <LinearGradient colors={theme.colors.brandGradient} style={StyleSheet.absoluteFill} />
            )}
            <View style={styles.playOverlay}>
              <View style={styles.playCircle}>
                <Ionicons name={playing ? 'pause' : 'play'} size={30} color="#FFFFFF" />
              </View>
              <Text style={styles.qualityPill}>1080p HLS</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.details}>
            <Text style={[styles.videoTitle, { color: theme.colors.textPrimary }]}>
              {String(video?.title || video?.caption || 'INFLIQ Vision Video')}
            </Text>
            <Text style={{ color: theme.colors.textSecondary, fontSize: 12 }}>
              {Number(video?.views_count ?? 0)} views · {String(video?.category ?? 'Vision')}
            </Text>

            {/* Creator Bar */}
            <View
              style={[
                styles.creatorCard,
                { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle },
              ]}
            >
              <View style={[styles.avatar, { backgroundColor: theme.colors.primary }]}>
                <Text style={styles.initial}>
                  {String(author.name ?? author.username ?? 'C').charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.creatorName, { color: theme.colors.textPrimary }]}>
                  {String(author.name ?? author.username ?? 'INFLIQ Creator')}
                </Text>
                <Text style={{ color: theme.colors.textSecondary, fontSize: 12 }}>
                  @{String(author.username ?? 'creator')}
                </Text>
              </View>
              <TouchableOpacity
                onPress={toggleFollow}
                style={[
                  styles.followBtn,
                  { backgroundColor: following ? theme.colors.surfaceElevated : theme.colors.primary },
                ]}
              >
                <Text style={{ color: following ? theme.colors.textPrimary : '#FFF', fontWeight: '700', fontSize: 12 }}>
                  {following ? 'Following' : 'Follow'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Action Pills */}
            <View style={styles.actionsRow}>
              <TouchableOpacity
                onPress={toggleLike}
                style={[styles.actionPill, { backgroundColor: theme.colors.surfaceSubtle }]}
              >
                <Ionicons name={liked ? 'heart' : 'heart-outline'} size={18} color={liked ? '#F04438' : theme.colors.textPrimary} />
                <Text style={{ color: theme.colors.textPrimary, fontSize: 13, fontWeight: '600' }}>{likesCount}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={toggleSave}
                style={[styles.actionPill, { backgroundColor: theme.colors.surfaceSubtle }]}
              >
                <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={18} color={saved ? theme.colors.primary : theme.colors.textPrimary} />
                <Text style={{ color: theme.colors.textPrimary, fontSize: 13, fontWeight: '600' }}>
                  {saved ? 'Saved' : 'Save'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleShare}
                style={[styles.actionPill, { backgroundColor: theme.colors.surfaceSubtle }]}
              >
                <Ionicons name="share-social-outline" size={18} color={theme.colors.textPrimary} />
                <Text style={{ color: theme.colors.textPrimary, fontSize: 13, fontWeight: '600' }}>Share</Text>
              </TouchableOpacity>
            </View>

            {/* Up Next */}
            <Text style={[styles.upNextLabel, { color: theme.colors.textSecondary }]}>UP NEXT</Text>
            {upNext.length === 0 ? (
              <Text style={{ color: theme.colors.textSecondary, fontSize: 13 }}>No more Vision videos yet.</Text>
            ) : (
              upNext.map((item, idx) => (
                <TouchableOpacity
                  key={String(item.id ?? idx)}
                  onPress={() => router.replace(`/vision/${encodeURIComponent(String(item.id))}` as never)}
                  style={[
                    styles.nextRow,
                    { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle },
                  ]}
                >
                  <LinearGradient colors={theme.colors.heroGradient} style={styles.nextThumb}>
                    <Ionicons name="play" size={18} color="#FFFFFF" />
                  </LinearGradient>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.creatorName, { color: theme.colors.textPrimary }]} numberOfLines={2}>
                      {String(item.title ?? item.caption ?? 'Vision Video')}
                    </Text>
                    <Text style={{ color: theme.colors.textSecondary, fontSize: 12, marginTop: 2 }}>
                      {Number(item.views_count ?? 0)} views
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>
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
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  playerBox: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
  playOverlay: { alignItems: 'center', gap: 10 },
  playCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qualityPill: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  details: { padding: 16, gap: 12 },
  videoTitle: { fontSize: 18, fontWeight: '800', lineHeight: 24 },
  creatorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#FFF', fontWeight: '700', fontSize: 16 },
  creatorName: { fontSize: 14, fontWeight: '700' },
  followBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  actionsRow: { flexDirection: 'row', gap: 10 },
  actionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: 12,
  },
  upNextLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginTop: 8 },
  nextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  nextThumb: { width: 96, height: 58, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
