import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Video as ExpoVideo } from '../../components/media/ExpoVideo';
import { FingerHeartBurst } from '../../components/ui/FingerHeartBurst';
import { showInfliqToast } from '../../components/ui/InfliqToast';
import { LoadError } from '../../components/ui/LoadError';
import { PostOptionsSheet } from '../../components/ui/PostOptionsSheet';
import { ShareToFriendsModal, type ShareTargetItem } from '../../components/ui/ShareToFriendsModal';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../theme';
import { engagementApi, feedApi, postsApi, socialApi } from '../../services/api';
import { engagementV2Api, postsV2Api, visionV2Api } from '../../services/infliqApi';
import { appStore, useAppStore } from '../../store';

const recordedVisionIds = new Set<string>();

export default function VisionPlayerScreen() {
  const { theme } = useTheme();
  const { user: currentUser } = useAuth();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const params = useLocalSearchParams<{ id?: string; videoUri?: string; thumbUri?: string; title?: string }>();
  const postId = String(params.id || '');

  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [video, setVideo] = useState<Record<string, unknown> | null>(null);
  const [accessBlock, setAccessBlock] = useState<{
    code: 'PRIVATE_ACCOUNT' | 'PRIVATE_COMMUNITY';
    author: { id: string; username?: string; name?: string; avatar?: string | null } | null;
  } | null>(null);
  const [followRequested, setFollowRequested] = useState(false);
  const [upNext, setUpNext] = useState<Array<Record<string, unknown>>>([]);
  const storeLiked = useAppStore((s) => !!(postId && s.likedPostIds[postId]));
  const storeLikeCount = useAppStore((s) => (postId ? s.postLikeCounts[postId] : undefined));
  const storeSaved = useAppStore((s) => !!(postId && s.savedPostIds[postId]));
  const storeReposted = useAppStore((s) => !!(postId && s.repostedPostIds[postId]));
  const storeRepostCount = useAppStore((s) => (postId ? s.postRepostCounts[postId] : undefined));
  const hideLikes = useAppStore((s) => !!(postId && s.hiddenLikePostIds[postId]));
  const commentsOff = useAppStore((s) => !!(postId && s.commentsDisabledPostIds[postId]));
  const [moreOpen, setMoreOpen] = useState(false);
  const [shareItem, setShareItem] = useState<ShareTargetItem | null>(null);
  const [liked, setLiked] = useState(storeLiked);
  const [likesCount, setLikesCount] = useState(0);
  const [uniqueViews, setUniqueViews] = useState<number | null>(null);
  const [saved, setSaved] = useState(storeSaved);
  const [reposted, setReposted] = useState(storeReposted);
  const [repostsCount, setRepostsCount] = useState(0);
  const [following, setFollowing] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const likeScale = useRef(new Animated.Value(1)).current;
  const likingRef = useRef(false);
  const hasLoadedRef = useRef(false);
  const [videoDims, setVideoDims] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    setLiked(storeLiked);
  }, [storeLiked]);

  useEffect(() => {
    setSaved(storeSaved);
  }, [storeSaved]);

  useEffect(() => {
    setReposted(storeReposted);
  }, [storeReposted]);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setAccessBlock(null);
    try {
      let capturedErr: any = null;
      const isPrivate = (e: any) => e?.code === 'PRIVATE_ACCOUNT' || e?.code === 'PRIVATE_COMMUNITY';
      const note = (e: any) => {
        if (!capturedErr || (isPrivate(e) && !isPrivate(capturedErr))) capturedErr = e;
        return null;
      };
      const [postRes, visionRes]: [any, any] = await Promise.all([
        postId ? postsApi.getPost(postId).catch(note) : Promise.resolve(null),
        postId ? visionV2Api.getById(postId).catch(note) : Promise.resolve(null),
      ]);
      const vObj = postRes?.post ?? visionRes?.video ?? visionRes?.post ?? visionRes ?? null;
      if (!vObj && isPrivate(capturedErr)) {
        const errAuthor = capturedErr?.author ?? capturedErr?.details?.author ?? null;
        setAccessBlock({
          code: capturedErr.code,
          author: errAuthor && typeof errAuthor === 'object' ? errAuthor : null,
        });
      } else if (!vObj && capturedErr) {
        throw capturedErr;
      }
      setLoadError(null);
      if (vObj && typeof vObj === 'object') {
        setVideo(vObj);
        hasLoadedRef.current = true;
        const cnt = Number(vObj.likes_count ?? vObj.likesCount ?? 0);
        setLikesCount(cnt);
        appStore.getState().setPostLikeCount(postId, cnt);
        const rawLiked = vObj.viewer_liked ?? vObj.isLiked ?? vObj.liked;
        if (typeof rawLiked === 'boolean') {
          setLiked(rawLiked);
          appStore.getState().setPostLiked(postId, rawLiked);
        }
        const rawSaved = vObj.viewer_saved ?? vObj.isSaved ?? vObj.saved;
        if (typeof rawSaved === 'boolean') {
          setSaved(rawSaved);
          appStore.getState().setPostSaved(postId, rawSaved);
        }
        const repCnt = Number(vObj.reposts_count ?? vObj.repostsCount ?? 0);
        setRepostsCount(repCnt);
        appStore.getState().setPostRepostCount(postId, repCnt);
        const rawReposted = vObj.viewer_reposted ?? vObj.isReposted ?? vObj.reposted;
        if (typeof rawReposted === 'boolean') {
          setReposted(rawReposted);
          appStore.getState().setPostReposted(postId, rawReposted);
        }
        const rawHL = vObj.hideLikeCount ?? vObj.hide_like_count;
        if (typeof rawHL === 'boolean') appStore.getState().setPostHideLikes(postId, rawHL);
        const rawHS = vObj.hideShareCount ?? vObj.hide_share_count;
        if (typeof rawHS === 'boolean') appStore.getState().setPostHideShares(postId, rawHS);
        const rawCD = vObj.commentsDisabled ?? vObj.comments_disabled;
        if (typeof rawCD === 'boolean') appStore.getState().setPostCommentsDisabled(postId, rawCD);
        const mediaArr = Array.isArray(vObj.media) ? vObj.media : [];
        const w = Number(mediaArr[0]?.width ?? vObj.width ?? 0);
        const h = Number(mediaArr[0]?.height ?? vObj.height ?? 0);
        if (w > 0 && h > 0) setVideoDims({ width: w, height: h });

        if (!recordedVisionIds.has(postId)) {
          recordedVisionIds.add(postId);
          postsApi.recordView(postId).catch(() => {});
          visionV2Api.saveProgress(postId, { positionSeconds: 5 }).catch(() => {});
        }
        postsV2Api
          .getViewers(postId)
          .then((vr: any) => {
            const list: any[] = Array.isArray(vr?.viewers) ? vr.viewers : Array.isArray(vr?.users) ? vr.users : [];
            const uniq = new Set(list.map((u: any) => String(u?.id || u?.userId || u?.username || '')).filter(Boolean));
            const cnt = uniq.size > 0 ? uniq.size : Number(vr?.totalCount ?? vr?.count ?? vr?.viewersCount ?? NaN);
            if (Number.isFinite(cnt)) setUniqueViews(cnt);
          })
          .catch(() => {});

        const ownerId = String(vObj.author_id ?? vObj.authorId ?? vObj.author?.id ?? '');
        const profileVideosRes: any = ownerId
          ? await postsV2Api.list({ type: 'vision', authorId: ownerId }).catch(() => null)
          : null;
        const ownerList: any[] = Array.isArray(profileVideosRes?.posts)
          ? profileVideosRes.posts
          : Array.isArray(profileVideosRes?.data)
            ? profileVideosRes.data
            : Array.isArray(profileVideosRes)
              ? profileVideosRes
              : [];
        const seenMedia = new Set<string>();
        const filteredNext = ownerList.filter((v: any) => {
          if (!v?.id || String(v.id) === postId) return false;
          const vAuthorId = String(v.author_id ?? v.authorId ?? v.author?.id ?? '');
          if (!ownerId || vAuthorId !== ownerId) return false;
          const vType = String(v.type ?? v.postType ?? v.post_type ?? '').toLowerCase();
          if (vType && vType !== 'vision') return false;
          const med = Array.isArray(v.media) ? v.media[0] : null;
          const sz = Number(v.playback?.sizeBytes ?? med?.size_bytes ?? 9999);
          if (v.playback?.status === 'failed' || (Number.isFinite(sz) && sz > 0 && sz < 100)) return false;
          const mKey = String(v.playback?.mediaId || med?.id || med?.cdn_url || '');
          if (mKey && seenMedia.has(mKey)) return false;
          if (mKey) seenMedia.add(mKey);
          return true;
        });
        setUpNext(filteredNext);
      } else {
        setUpNext([]);
      }
    } catch (error: unknown) {
      setLoadError(error);
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useFocusEffect(
    useCallback(() => {
      load(hasLoadedRef.current);
    }, [load]),
  );

  const toggleLike = async () => {
    if (!postId || likingRef.current) return;
    likingRef.current = true;
    const next = !liked;
    const prevCount = typeof storeLikeCount === 'number' ? storeLikeCount : likesCount;
    const optimistic = Math.max(0, prevCount + (next ? 1 : -1));
    setLiked(next);
    setLikesCount(optimistic);
    appStore.getState().setPostLiked(postId, next);
    appStore.getState().setPostLikeCount(postId, optimistic);
    if (next) {
      setBurstKey((k) => k + 1);
      likeScale.setValue(0.75);
      Animated.spring(likeScale, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
    } else {
      likeScale.setValue(1);
    }
    try {
      const res: any = next ? await engagementApi.likePost(postId) : await engagementApi.unlikePost(postId);
      const srvCnt = res?.likesCount ?? res?.likes_count ?? res?.data?.likesCount ?? res?.data?.likes_count;
      if (typeof srvCnt === 'number' && Number.isFinite(srvCnt)) {
        setLikesCount(srvCnt);
        appStore.getState().setPostLikeCount(postId, srvCnt);
      }
    } catch {
      setLiked(!next);
      setLikesCount(prevCount);
      appStore.getState().setPostLiked(postId, !next);
      appStore.getState().setPostLikeCount(postId, prevCount);
    } finally {
      likingRef.current = false;
    }
  };

  const toggleSave = async () => {
    if (!postId) return;
    const next = !saved;
    setSaved(next);
    appStore.getState().setPostSaved(postId, next);
    try {
      if (next) await engagementApi.savePost(postId);
      else await engagementApi.unsavePost(postId);
      showInfliqToast({
        title: next ? 'Saved' : 'Removed from Saved',
        message: next
          ? 'Added this Vision video to your saved collection.'
          : 'Removed this Vision video from saved items.',
        kind: 'saved',
      });
    } catch (e: any) {
      setSaved(!next);
      appStore.getState().setPostSaved(postId, !next);
      showInfliqToast({ title: 'Save Failed', message: e?.message || 'Unable to update save state.', kind: 'error' });
    }
  };

  const toggleRepost = async () => {
    if (!postId) return;
    const next = !reposted;
    const prevCount = typeof storeRepostCount === 'number' ? storeRepostCount : repostsCount;
    setReposted(next);
    setRepostsCount(Math.max(0, prevCount + (next ? 1 : -1)));
    appStore.getState().setPostReposted(postId, next);
    appStore.getState().setPostRepostCount(postId, Math.max(0, prevCount + (next ? 1 : -1)));
    try {
      const res: any = next ? await engagementV2Api.repostPost(postId) : await engagementV2Api.unrepostPost(postId);
      const srv = res?.repostsCount ?? res?.reposts_count ?? res?.data?.repostsCount;
      if (typeof srv === 'number' && Number.isFinite(srv)) {
        setRepostsCount(srv);
        appStore.getState().setPostRepostCount(postId, srv);
      }
      showInfliqToast({
        title: next ? 'Reposted' : 'Repost Removed',
        message: next ? 'Added to your Profile Reposts.' : 'Removed from your Profile Reposts.',
        kind: 'info',
      });
    } catch (e: any) {
      setReposted(!next);
      setRepostsCount(prevCount);
      appStore.getState().setPostReposted(postId, !next);
      appStore.getState().setPostRepostCount(postId, prevCount);
      const msg = String(e?.message || '');
      if (/No refresh token|Token refresh failed|401|Unauthorized/i.test(msg)) {
        showInfliqToast({ title: 'Session Expired', message: 'Please sign in again to repost.', kind: 'info' });
      } else {
        showInfliqToast({ title: 'Repost Failed', message: msg || 'Unable to update repost.', kind: 'error' });
      }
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

  const handleShare = () => {
    setShareItem({
      id: postId,
      title: String(video?.title || video?.caption || ''),
      author: String(author.name ?? author.username ?? 'INFLIQ Creator'),
      thumbnail: thumb ? { uri: thumb } : undefined,
      contentType: 'vision',
    });
  };

  const author = (video?.author as Record<string, unknown> | undefined) || {};
  const authorId = String(video?.author_id ?? video?.authorId ?? author.id ?? '');
  const isOwnVideo = Boolean(currentUser?.id && authorId && String(currentUser.id) === authorId);
  const mediaList = Array.isArray(video?.media) ? (video?.media as Array<Record<string, unknown>>) : [];
  const playback = (video?.playback as Record<string, unknown> | undefined) || {};
  const videoUrl = String(
    playback.hlsUrl ||
      playback.cdnUrl ||
      video?.playbackUrl ||
      video?.videoUrl ||
      mediaList[0]?.hls_url ||
      mediaList[0]?.cdn_url ||
      mediaList[0]?.url ||
      params.videoUri ||
      '',
  );
  const thumb = String(
    playback.thumbnailUrl ||
      video?.thumbnailUrl ||
      mediaList[0]?.thumbnail_url ||
      mediaList[0]?.thumbnailUrl ||
      params.thumbUri ||
      '',
  );

  // Calculate proportional video container dimensions based on original video aspect ratio
  const aspectRatio =
    videoDims && videoDims.width > 0 && videoDims.height > 0
      ? videoDims.width / videoDims.height
      : 16 / 9;
  const maxPlayerH = Math.round(windowHeight * 0.56);
  const boxWidth = Math.min(windowWidth, Math.round(maxPlayerH * aspectRatio));
  const boxHeight = Math.max(180, Math.round(boxWidth / aspectRatio));
  const displayLikes = typeof storeLikeCount === 'number' ? storeLikeCount : likesCount;

  return (
    <View style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault, paddingTop: Math.max(insets.top, 28), paddingBottom: insets.bottom }]}>
      <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.textPrimary }]}>INFLIQ Vision</Text>
        <TouchableOpacity onPress={() => setMoreOpen(true)} style={styles.iconBtn} accessibilityLabel="More options">
          <Ionicons name="ellipsis-vertical" size={20} color={theme.colors.textPrimary} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : accessBlock ? (
        <View style={[styles.center, { paddingHorizontal: 28, gap: 14 }]}>
          <Ionicons name="lock-closed-outline" size={44} color={theme.colors.textSecondary} />
          <Text style={{ fontSize: 17, fontWeight: '700', color: theme.colors.textPrimary, textAlign: 'center' }}>
            {accessBlock.code === 'PRIVATE_COMMUNITY'
              ? 'Join this community to see this post'
              : 'This account is private'}
          </Text>
          {accessBlock.code === 'PRIVATE_ACCOUNT' && accessBlock.author ? (
            <View style={{ alignItems: 'center', gap: 10 }}>
              <UserAvatar uri={accessBlock.author.avatar || null} size={56} />
              <Text style={{ fontSize: 14, fontWeight: '600', color: theme.colors.textPrimary }}>
                {accessBlock.author.name || accessBlock.author.username || 'User'}
              </Text>
              <TouchableOpacity
                onPress={async () => {
                  if (!currentUser?.id) {
                    router.replace('/login' as never);
                    return;
                  }
                  try {
                    const res: any = await socialApi.follow(accessBlock.author!.id);
                    if (res?.requested) {
                      setFollowRequested(true);
                    } else {
                      load(false);
                    }
                  } catch (e: any) {
                    showInfliqToast({ title: 'Follow', message: e?.message || 'Unable to follow.', kind: 'error' });
                  }
                }}
                style={{
                  backgroundColor: followRequested ? '#E5E7EB' : '#5F03FF',
                  paddingHorizontal: 22,
                  paddingVertical: 10,
                  borderRadius: 20,
                }}
              >
                <Text style={{ color: followRequested ? '#101828' : '#FFFFFF', fontWeight: '700', fontSize: 14 }}>
                  {followRequested ? 'Requested' : 'Follow'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      ) : loadError && !video && !videoUrl ? (
        <LoadError error={loadError} onRetry={() => load()} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 36 }}>
          {loadError && !video ? (
            <View style={{ paddingHorizontal: 14 }}>
              <LoadError compact error={loadError} onRetry={() => load(true)} />
            </View>
          ) : null}
          {/* Centered Proportional Video Stage (retains original aspect ratio) */}
          <View style={styles.stageBackdrop}>
            <TouchableOpacity
              activeOpacity={0.95}
              onPress={() => setPlaying((p) => !p)}
              style={{ width: boxWidth, height: boxHeight, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' }}
            >
              {videoUrl ? (
                <ExpoVideo
                  source={{ uri: videoUrl }}
                  poster={thumb || undefined}
                  style={{ width: boxWidth, height: boxHeight }}
                  resizeMode="contain"
                  shouldPlay={isFocused && playing}
                  isLooping
                  isMuted={muted}
                  onVideoSize={(sz) => {
                    if (sz.width > 0 && sz.height > 0) setVideoDims(sz);
                  }}
                />
              ) : (
                <LinearGradient colors={theme.colors.brandGradient} style={StyleSheet.absoluteFill} />
              )}

              {!playing ? (
                <View style={styles.playOverlay} pointerEvents="none">
                  <View style={styles.playCircle}>
                    <Ionicons name="play" size={28} color="#FFFFFF" />
                  </View>
                </View>
              ) : null}

              <FingerHeartBurst triggerKey={burstKey} size={78} width={boxWidth} height={boxHeight} />

              <TouchableOpacity
                onPress={() => setMuted((m) => !m)}
                hitSlop={10}
                style={styles.mutePill}
              >
                <Ionicons name={muted ? 'volume-mute' : 'volume-high'} size={16} color="#FFFFFF" />
              </TouchableOpacity>
            </TouchableOpacity>
          </View>

          <View style={styles.details}>
            <Text style={[styles.videoTitle, { color: theme.colors.textPrimary }]}>
              {String(video?.title || video?.caption || 'INFLIQ Vision Video')}
            </Text>
            <Text style={{ color: theme.colors.textSecondary, fontSize: 12 }}>
              {uniqueViews !== null
                ? uniqueViews
                : Number(video?.uniqueViewersCount ?? video?.viewersCount ?? video?.viewers_count ?? video?.views_count ?? video?.viewsCount ?? 0)}{' '}
              views · {String(video?.category ?? 'Vision')}
            </Text>

            {/* Creator Bar */}
            <View
              style={[
                styles.creatorCard,
                { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle },
              ]}
            >
              <UserAvatar uri={author.avatar ? String(author.avatar) : null} size={42} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.creatorName, { color: theme.colors.textPrimary }]}>
                  {String(author.name ?? author.username ?? 'INFLIQ Creator')}
                </Text>
                <Text style={{ color: theme.colors.textSecondary, fontSize: 12 }}>
                  @{String(author.username ?? 'creator')}
                </Text>
              </View>
              {!isOwnVideo ? (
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
              ) : null}
            </View>

            {/* Action Pills: Like, Comment, Save, Share */}
            <View style={styles.actionsRow}>
              <TouchableOpacity
                onPress={toggleLike}
                style={[styles.actionPill, { backgroundColor: theme.colors.surfaceSubtle }]}
              >
                <Animated.View style={{ transform: [{ scale: likeScale }] }}>
                  <Image
                    source={require('../../assets/figma/feed/like.svg')}
                    tintColor={liked ? '#FF3B5C' : '#101828'}
                    style={{ width: 20, height: 20, tintColor: liked ? '#FF3B5C' : '#101828' }}
                    contentFit="contain"
                  />
                </Animated.View>
                <Text style={{ color: liked ? '#FF3B5C' : theme.colors.textPrimary, fontSize: 13, fontWeight: '600' }}>
                  {hideLikes ? '' : displayLikes}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  if (commentsOff) {
                    showInfliqToast({ title: 'Comments Off', message: 'Commenting is turned off for this video.', kind: 'info' });
                    return;
                  }
                  if (postId) router.push(`/comments?postId=${encodeURIComponent(postId)}` as never);
                }}
                style={[styles.actionPill, { backgroundColor: theme.colors.surfaceSubtle }]}
              >
                <Ionicons name="chatbubble-outline" size={17} color={theme.colors.textPrimary} />
                <Text style={{ color: theme.colors.textPrimary, fontSize: 13, fontWeight: '600' }}>
                  {commentsOff ? 'Off' : Number(video?.comments_count ?? video?.commentsCount ?? 0)}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={toggleRepost}
                style={[styles.actionPill, { backgroundColor: theme.colors.surfaceSubtle }]}
                accessibilityLabel="Repost"
              >
                <Image
                  source={require('../../assets/figma/feed/repost.svg')}
                  tintColor={reposted ? '#5F03FF' : '#101828'}
                  style={{ width: 18, height: 18, tintColor: reposted ? '#5F03FF' : '#101828' }}
                  contentFit="contain"
                />
                <Text style={{ color: reposted ? '#5F03FF' : theme.colors.textPrimary, fontSize: 13, fontWeight: '600' }}>
                  {typeof storeRepostCount === 'number' ? storeRepostCount : repostsCount}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={toggleSave}
                style={[styles.actionPill, { backgroundColor: theme.colors.surfaceSubtle }]}
              >
                <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={18} color={saved ? '#5F03FF' : theme.colors.textPrimary} />
                <Text style={{ color: saved ? '#5F03FF' : theme.colors.textPrimary, fontSize: 13, fontWeight: '600' }}>
                  {saved ? 'Saved' : 'Save'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleShare}
                style={[styles.actionPill, { backgroundColor: theme.colors.surfaceSubtle }]}
              >
                <Ionicons name="share-social-outline" size={18} color={theme.colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Up Next — only shown when the same profile has other valid Vision videos */}
            {upNext.length > 0 ? (
              <>
                <Text style={[styles.upNextLabel, { color: theme.colors.textSecondary }]}>UP NEXT</Text>
                {upNext.map((item, idx) => {
                  const med = Array.isArray(item.media) ? (item.media[0] as Record<string, unknown> | undefined) : undefined;
                  const pb = (item.playback as Record<string, unknown> | undefined) || {};
                  const itemThumb = String(
                    pb.thumbnailUrl || item.thumbnailUrl || med?.thumbnail_url || med?.thumbnailUrl || '',
                  );
                  const itemTitle = String(item.title || item.caption || '').trim() || 'INFLIQ Vision';
                  return (
                    <TouchableOpacity
                      key={String(item.id ?? idx)}
                      onPress={() => router.replace(`/vision/${encodeURIComponent(String(item.id))}` as never)}
                      style={[
                        styles.nextRow,
                        { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle },
                      ]}
                    >
                      {itemThumb ? (
                        <Image source={{ uri: itemThumb }} style={styles.nextThumb} contentFit="cover" />
                      ) : (
                        <LinearGradient colors={theme.colors.heroGradient} style={styles.nextThumb}>
                          <Ionicons name="play" size={18} color="#FFFFFF" />
                        </LinearGradient>
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.creatorName, { color: theme.colors.textPrimary }]} numberOfLines={2}>
                          {itemTitle}
                        </Text>
                        <Text style={{ color: theme.colors.textSecondary, fontSize: 12, marginTop: 2 }}>
                          {Number(item.uniqueViewersCount ?? item.viewersCount ?? item.viewers_count ?? item.views_count ?? item.viewsCount ?? 0)} views
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </>
            ) : null}
          </View>
        </ScrollView>
      )}

      <ShareToFriendsModal visible={!!shareItem} item={shareItem} onClose={() => setShareItem(null)} />
      {postId ? (
        <PostOptionsSheet
          visible={moreOpen}
          variant="vision"
          item={{
            id: postId,
            authorId,
            authorName: String(author.name ?? author.username ?? 'INFLIQ Creator'),
            caption: String(video?.title || video?.caption || ''),
            thumbnailUri: thumb || undefined,
            mediaUri: videoUrl || undefined,
            likesCount: displayLikes,
            commentsCount: Number(video?.comments_count ?? video?.commentsCount ?? 0),
            sharesCount: Number(video?.shares_count ?? video?.sharesCount ?? 0),
            viewsCount: uniqueViews ?? Number(video?.views_count ?? video?.viewsCount ?? 0),
          }}
          isOwner={isOwnVideo}
          onClose={() => setMoreOpen(false)}
          onDeleted={() => router.back()}
          onArchived={() => router.back()}
        />
      ) : null}
    </View>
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
  stageBackdrop: {
    width: '100%',
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playOverlay: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  playCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mutePill: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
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
  creatorName: { fontSize: 14, fontWeight: '700' },
  followBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  actionsRow: { flexDirection: 'row', gap: 8 },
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
