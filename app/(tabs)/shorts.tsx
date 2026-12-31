import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  FlatList,
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bookmark, BookmarkCheck, ChevronLeft, Maximize2, MessageCircle, MoreVertical, Pause, Play, RotateCcw, Share2, Volume2, VolumeX } from 'lucide-react-native';
import { Video as ExpoVideo, posterFor, type VideoHandle } from '../../components/media/ExpoVideo';
import { onPauseAllPlayback, pauseAllPlayback } from '../../services/media/playbackManager';
import { FingerHeartBurst } from '../../components/ui/FingerHeartBurst';
import { showInfliqToast } from '../../components/ui/InfliqToast';
import { PostOptionsSheet } from '../../components/ui/PostOptionsSheet';
import { ShareToFriendsModal, type ShareTargetItem } from '../../components/ui/ShareToFriendsModal';
import { useTabBarHeight } from '../../components/ui/InfliqTabBar';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { ShortsSkeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../hooks/useAuth';
import { useFollowing } from '../../hooks/useFollowing';
import { engagementV2Api, feedV2Api, postsV2Api, visionV2Api } from '../../services/infliqApi';
import { appStore, useAppStore } from '../../store';
import { authFonts, fx, infliqFonts } from '../../theme';

/* ──────────────────────────────────────────────────────────────────────────
 * Videos screen: Figma 4:20384 (Shorts) and 4:20564 (Vision).
 * All numbers below are Figma pixels (430 × 932 frame), scaled with fx().
 * ────────────────────────────────────────────────────────────────────────── */

const S = {
  avatar: require('../../assets/figma/shorts/avatar.png'),
  plus: require('../../assets/figma/shorts/plus.svg'),
  verified: require('../../assets/figma/shorts/verified.svg'),
  check: require('../../assets/figma/shorts/check.svg'),
  more: require('../../assets/figma/shorts/more.svg'),
  comment: require('../../assets/figma/shorts/comment.svg'),
  repost: require('../../assets/figma/shorts/repost.svg'),
  share: require('../../assets/figma/shorts/share.svg'),
  like: require('../../assets/figma/shorts/like.svg'),
  poster1: require('../../assets/figma/shorts/poster-1.png'),
};

const V = {
  hero: require('../../assets/figma/vision/hero.png'),
  rizwana: require('../../assets/figma/vision/rizwana.png'),
  heart: require('../../assets/figma/vision/heart.svg'),
  share: require('../../assets/figma/vision/share.svg'),
  download: require('../../assets/figma/vision/download.svg'),
  verified: require('../../assets/figma/vision/verified.svg'),
  play: require('../../assets/figma/vision/play.svg'),
  more1: require('../../assets/figma/vision/more-1.png'),
};

type Short = {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string | null;
  isVerified: boolean;
  posterUri?: string;
  videoUri?: string;
  caption: string;
  tag: string;
  likesCount: number;
  viewerLiked: boolean;
  commentsCount: number;
  repostsCount: number;
  viewerReposted?: boolean;
  sharesCount: number;
};

/** Top of the overlay block in Figma; it is anchored to the tab bar (Figma y 832). */
const OV_TOP = 500;
const TAB_TOP = 832;
const STATUS_H = 44;

export default function VideosScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [mode, setMode] = useState<'shorts' | 'vision'>(params.tab === 'vision' ? 'vision' : 'shorts');
  useEffect(() => {
    if (params.tab === 'vision') setMode('vision');
    else if (params.tab === 'shorts') setMode('shorts');
  }, [params.tab]);
  return mode === 'shorts' ? (
    <ShortsView onVision={() => setMode('vision')} />
  ) : (
    <VisionView onShorts={() => setMode('shorts')} />
  );
}

/* ─────────────────────────────── Shorts ─────────────────────────────── */

function ShortsView({ onVision }: { onVision: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ authorId?: string; shortId?: string }>();
  const filterAuthorId = typeof params.authorId === 'string' && params.authorId.trim() ? params.authorId.trim() : '';
  const initialShortId = typeof params.shortId === 'string' && params.shortId.trim() ? params.shortId.trim() : '';
  const [pageH, setPageH] = useState(0);
  const [active, setActive] = useState(0);
  const [pausedByNav, setPausedByNav] = useState(false);
  const [shorts, setShorts] = useState<Short[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const listRef = useRef<FlatList<Short>>(null);
  const activeRef = useRef(0);
  const shortsLenRef = useRef(0);
  const topOffset = Math.max(insets.top, fx(STATUS_H)) - fx(STATUS_H);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    shortsLenRef.current = shorts.length;
  }, [shorts.length]);

  useEffect(() => {
    const next = shorts[active + 1];
    if (next?.posterUri) {
      Image.prefetch([next.posterUri]).catch(() => {});
    }
  }, [active, shorts]);

  const goHome = useCallback(() => {
    if ((filterAuthorId || initialShortId) && router.canGoBack()) {
      router.back();
    } else {
      router.navigate('/(tabs)/explore-screen' as never);
    }
  }, [router, filterAuthorId, initialShortId]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        goHome();
        return true;
      });
      return () => sub.remove();
    }, [goHome]),
  );

  const horizontalPan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dx) > 22 && Math.abs(g.dx) > Math.abs(g.dy) * 1.3,
        onPanResponderRelease: (_, g) => {
          // Left-edge swipe right returns to Home
          if (g.x0 < 64 && g.dx > 50) {
            goHome();
            return;
          }
          // Ordinary horizontal swipe left/right moves to next/previous Shot
          if (g.dx < -45) {
            const nextIdx = activeRef.current + 1;
            if (nextIdx < shortsLenRef.current) {
              listRef.current?.scrollToIndex({ index: nextIdx, animated: true });
            }
          } else if (g.dx > 45) {
            const prevIdx = activeRef.current - 1;
            if (prevIdx >= 0) {
              listRef.current?.scrollToIndex({ index: prevIdx, animated: true });
            }
          }
        },
      }),
    [goHome],
  );

  const loadShorts = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      let rawAll: any[] = [];
      if (filterAuthorId) {
        const res: any = await postsV2Api.list({ type: 'short', authorId: filterAuthorId });
        rawAll = Array.isArray(res?.shorts)
          ? res.shorts
          : Array.isArray(res?.posts)
            ? res.posts
            : Array.isArray(res?.data)
              ? res.data
              : Array.isArray(res)
                ? res
                : [];
      } else {
        const [feedRes, listRes]: any[] = await Promise.all([
          feedV2Api.shorts().catch(() => null),
          postsV2Api.list({ type: 'short' }).catch(() => null),
        ]);
        const fromFeed = Array.isArray(feedRes?.shorts) ? feedRes.shorts : Array.isArray(feedRes?.posts) ? feedRes.posts : [];
        const fromList = Array.isArray(listRes?.posts) ? listRes.posts : Array.isArray(listRes?.shorts) ? listRes.shorts : [];
        const seen = new Set<string>();
        for (const s of [...fromFeed, ...fromList]) {
          const sid = String(s?.id || '');
          if (!sid || seen.has(sid)) continue;
          seen.add(sid);
          rawAll.push(s);
        }
      }
      const raw = filterAuthorId
        ? rawAll.filter((s) => String(s?.author?.id || s?.author_id || '') === filterAuthorId)
        : rawAll;
      const ids = raw.map((s) => s?.id).filter(Boolean);
      let metricsMap: Record<string, any> = {};
      if (ids.length > 0) {
        const mRes: any = await engagementV2Api.batchMetrics(ids).catch(() => null);
        if (mRes?.metrics && typeof mRes.metrics === 'object') {
          metricsMap = mRes.metrics;
          appStore.getState().syncPostMetrics(metricsMap);
        }
      }
      const mapped: Short[] = raw.map((s) => {
        const m = s?.media?.[0];
        const met = metricsMap[s.id] || {};
        const isVideo = m?.kind === 'video' || (m?.mime_type || '').startsWith('video/') || !!m?.hls_url;
        const uri = m?.cdn_url || m?.url || m?.hls_url;
        const thumb = m?.thumbnail_url || m?.cdn_url || m?.url;
        const firstTag = Array.isArray(s.hashtags) && s.hashtags[0] ? String(s.hashtags[0]) : '#Shorts';
        const rawViewerLiked = met.viewerLiked ?? met.isLiked ?? met.liked ?? s.viewer_liked ?? s.is_liked;
        const viewerLiked = Boolean(rawViewerLiked);
        if (typeof rawViewerLiked === 'boolean') {
          appStore.getState().setPostLiked(String(s.id), rawViewerLiked);
        }
        const rawSaved = met.viewerSaved ?? met.isSaved ?? met.saved ?? s.viewer_saved ?? s.is_saved;
        if (typeof rawSaved === 'boolean') {
          appStore.getState().setPostSaved(String(s.id), rawSaved);
        }
        const rawHL = s.hideLikeCount ?? s.hide_like_count;
        if (typeof rawHL === 'boolean') appStore.getState().setPostHideLikes(String(s.id), rawHL);
        const rawHS = s.hideShareCount ?? s.hide_share_count;
        if (typeof rawHS === 'boolean') appStore.getState().setPostHideShares(String(s.id), rawHS);
        const rawCD = s.commentsDisabled ?? s.comments_disabled;
        if (typeof rawCD === 'boolean') appStore.getState().setPostCommentsDisabled(String(s.id), rawCD);
        const rawReposted = met.viewerReposted ?? met.isReposted ?? met.reposted ?? s.viewer_reposted ?? s.is_reposted;
        const viewerReposted = Boolean(rawReposted);
        if (typeof rawReposted === 'boolean') {
          appStore.getState().setPostReposted(String(s.id), rawReposted);
        }
        const repCnt = Number(met.repostsCount ?? s.reposts_count ?? 0);
        appStore.getState().setPostRepostCount(String(s.id), repCnt);
        return {
          id: String(s.id),
          authorId: String(s.author?.id || s.author_id || ''),
          authorName: String(s.author?.name || s.author?.username || 'Creator'),
          authorUsername: String(s.author?.username || 'creator'),
          authorAvatar: s.author?.avatar ? String(s.author.avatar) : null,
          isVerified: Boolean(s.author?.isVerified),
          videoUri: isVideo && uri ? String(uri) : undefined,
          posterUri: thumb ? String(thumb) : undefined,
          caption: String(s.caption || s.title || ''),
          tag: firstTag.startsWith('#') ? firstTag : `#${firstTag}`,
          likesCount: Number(met.likesCount ?? s.likes_count ?? 0),
          viewerLiked,
          commentsCount: Number(met.commentsCount ?? s.comments_count ?? 0),
          repostsCount: repCnt,
          viewerReposted,
          sharesCount: Number(met.sharesCount ?? s.shares_count ?? 0),
        };
      });
      if (initialShortId) {
        const idx = mapped.findIndex((s) => s.id === initialShortId);
        if (idx > 0) {
          const [picked] = mapped.splice(idx, 1);
          mapped.unshift(picked);
        }
      }
      setActive(0);
      setShorts(mapped);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load Shorts.');
      setShorts([]);
    } finally {
      setLoading(false);
    }
  }, [filterAuthorId, initialShortId]);

  useEffect(() => {
    return onPauseAllPlayback(() => setPausedByNav(true));
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (shortsLenRef.current === 0) {
        loadShorts();
      }
      return () => {
        setPausedByNav(true);
        pauseAllPlayback();
      };
    }, [loadShorts]),
  );

  const onLayout = (e: LayoutChangeEvent) => setPageH(e.nativeEvent.layout.height);
  const viewCfg = useRef({ itemVisiblePercentThreshold: 60 }).current;
  const onViewable = useRef(({ viewableItems }: { viewableItems: { index?: number | null; isViewable: boolean }[] }) => {
    if (viewableItems[0]?.index != null) {
      setActive(viewableItems[0].index);
      setPausedByNav(false);
    }
  }).current;

  return (
    <View style={styles.root} onLayout={onLayout} {...horizontalPan.panHandlers}>
      <StatusBar barStyle="light-content" />
      {loading ? (
        <ShortsSkeleton />
      ) : errorMsg ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: fx(24), gap: fx(10) }}>
          <Text style={{ color: '#FFFFFF', fontFamily: infliqFonts.semiBold, fontSize: fx(14) }}>{errorMsg}</Text>
          <Pressable onPress={loadShorts} style={{ backgroundColor: '#5F03FF', paddingHorizontal: fx(18), paddingVertical: fx(8), borderRadius: fx(18) }}>
            <Text style={{ color: '#FFFFFF', fontFamily: infliqFonts.semiBold, fontSize: fx(13) }}>Retry</Text>
          </Pressable>
        </View>
      ) : shorts.length === 0 ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: 'rgba(255,255,255,0.75)', fontFamily: infliqFonts.medium, fontSize: fx(14) }}>
            No Shorts available yet.
          </Text>
        </View>
      ) : (
        pageH > 0 && (
          <FlatList
            ref={listRef}
            data={shorts}
            keyExtractor={(s) => s.id}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            decelerationRate="fast"
            snapToInterval={pageH}
            initialNumToRender={1}
            maxToRenderPerBatch={2}
            windowSize={3}
            getItemLayout={(_, i) => ({ length: pageH, offset: pageH * i, index: i })}
            onScrollToIndexFailed={() => {}}
            onViewableItemsChanged={onViewable}
            viewabilityConfig={viewCfg}
            renderItem={({ item, index }) => (
              <ShortItem
                item={item}
                height={pageH}
                active={index === active}
                paused={pausedByNav}
                onTogglePlay={() => setPausedByNav((p) => !p)}
                onDeleted={(deletedId) => setShorts((prev) => prev.filter((s) => s.id !== deletedId))}
              />
            )}
          />
        )
      )}

      {/* Shorts | Vision — Figma x123 / x218, y47, DM Sans SemiBold 25 */}
      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { top: topOffset }]}>
        {filterAuthorId || initialShortId ? (
          <Pressable
            onPress={goHome}
            hitSlop={10}
            accessibilityLabel="Back"
            style={{
              position: 'absolute',
              left: fx(16),
              top: fx(46),
              width: fx(36),
              height: fx(36),
              borderRadius: fx(18),
              backgroundColor: 'rgba(0,0,0,0.45)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ChevronLeft size={22} color="#FFFFFF" />
          </Pressable>
        ) : null}
        <Text style={[styles.topTitle, { left: fx(123), top: fx(47) }]}>Shorts</Text>
        <Pressable onPress={onVision} hitSlop={10} style={{ position: 'absolute', left: fx(218), top: fx(47) }}>
          <Text style={[styles.topTitleText, { opacity: 0.5 }]}>Vision</Text>
        </Pressable>
      </View>
    </View>
  );
}

function ShortItem({
  item,
  height,
  active,
  paused = false,
  onTogglePlay,
  onDeleted,
}: {
  item: Short;
  height: number;
  active: boolean;
  paused?: boolean;
  onTogglePlay?: () => void;
  onDeleted?: (id: string) => void;
}) {
  const router = useRouter();
  const { width: screenWidth } = useWindowDimensions();
  const { user: currentUser } = useAuth();
  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );
  const tabBarH = useTabBarHeight();
  const liked = useAppStore((s) => s.likedPostIds[item.id] ?? item.viewerLiked);
  const reposted = useAppStore((s) => s.repostedPostIds[item.id] ?? Boolean(item.viewerReposted));
  const saved = useAppStore((s) => !!s.savedPostIds[item.id]);
  const hideLikes = useAppStore((s) => !!s.hiddenLikePostIds[item.id]);
  const hideShares = useAppStore((s) => !!s.hiddenSharePostIds[item.id]);
  const commentsOff = useAppStore((s) => !!s.commentsDisabledPostIds[item.id]);
  const sharedLikeCount = useAppStore((s) => s.postLikeCounts[item.id]);
  const sharedRepostCount = useAppStore((s) => s.postRepostCounts[item.id]);
  const setPostLiked = useAppStore((s) => s.setPostLiked);
  const setPostReposted = useAppStore((s) => s.setPostReposted);
  const setPostSaved = useAppStore((s) => s.setPostSaved);
  const setPostLikeCount = useAppStore((s) => s.setPostLikeCount);
  const setPostRepostCount = useAppStore((s) => s.setPostRepostCount);
  const likingRef = useRef(false);
  const repostingRef = useRef(false);
  const [muted, setMuted] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [shareItem, setShareItem] = useState<ShareTargetItem | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [autoScroll, setAutoScroll] = useState(false);
  const lastTapRef = useRef(0);

  useEffect(() => {
    if (active && item.id) {
      postsV2Api.incrementView(item.id).catch(() => {});
    }
  }, [active, item.id]);

  const currentLikesCount = typeof sharedLikeCount === 'number' ? sharedLikeCount : item.likesCount;

  const setLikeState = useCallback(
    (next: boolean) => {
      if (likingRef.current || next === liked) return;
      likingRef.current = true;
      const prevCount = currentLikesCount;
      const optimisticCount = Math.max(0, prevCount + (next ? 1 : -1));
      setPostLiked(item.id, next);
      setPostLikeCount(item.id, optimisticCount);
      const req = next
        ? engagementV2Api.likePost(item.id)
        : engagementV2Api.unlikePost(item.id);
      req
        .then((res: any) => {
          const srvCnt = res?.likesCount ?? res?.likes_count;
          if (typeof srvCnt === 'number' && Number.isFinite(srvCnt)) {
            setPostLikeCount(item.id, srvCnt);
          }
        })
        .catch(() => {
          setPostLiked(item.id, !next);
          setPostLikeCount(item.id, prevCount);
        })
        .finally(() => {
          likingRef.current = false;
        });
    },
    [item.id, liked, currentLikesCount, setPostLiked, setPostLikeCount],
  );

  const currentRepostsCount = typeof sharedRepostCount === 'number' ? sharedRepostCount : item.repostsCount;

  const toggleRepostShort = useCallback(() => {
    if (repostingRef.current) return;
    repostingRef.current = true;
    const next = !reposted;
    const prevCount = currentRepostsCount;
    setPostReposted(item.id, next);
    setPostRepostCount(item.id, Math.max(0, prevCount + (next ? 1 : -1)));
    const req = next ? engagementV2Api.repostPost(item.id) : engagementV2Api.unrepostPost(item.id);
    req
      .then((res: any) => {
        const srv = res?.repostsCount ?? res?.reposts_count ?? res?.data?.repostsCount;
        if (typeof srv === 'number' && Number.isFinite(srv)) {
          setPostRepostCount(item.id, srv);
        }
        showInfliqToast({
          title: next ? 'Reposted' : 'Repost Removed',
          message: next ? 'Added to your Profile Reposts.' : 'Removed from your Profile Reposts.',
          kind: 'info',
        });
      })
      .catch(() => {
        setPostReposted(item.id, !next);
        setPostRepostCount(item.id, prevCount);
      })
      .finally(() => {
        repostingRef.current = false;
      });
  }, [item.id, reposted, currentRepostsCount, setPostReposted, setPostRepostCount]);

  const toggleSaveShort = useCallback(() => {
    const next = !saved;
    setPostSaved(item.id, next);
    const req = next ? engagementV2Api.savePost(item.id) : engagementV2Api.unsavePost(item.id);
    req
      .then(() => {
        showInfliqToast({
          title: next ? 'Saved' : 'Removed from Saved',
          message: next
            ? 'Added this Short to your saved collection.'
            : 'Removed this Short from saved items.',
          kind: 'saved',
        });
      })
      .catch((e: any) => {
        setPostSaved(item.id, !next);
        showInfliqToast({ title: 'Save Failed', message: e?.message || 'Unable to update save state.', kind: 'error' });
      });
  }, [item.id, saved, setPostSaved]);

  const handleVideoPress = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      lastTapRef.current = 0;
      setBurstKey((k) => k + 1);
      if (!liked) {
        setLikeState(true);
      }
    } else {
      lastTapRef.current = now;
      onTogglePlay?.();
    }
  };
  const { isFollowing, toggleFollow } = useFollowing();
  const shortAuthorId = item.authorId || item.authorUsername;
  const isOwnShort = Boolean(currentUser?.id && item.authorId && currentUser.id === item.authorId);
  const following = isFollowing(shortAuthorId);
  const p = (x: number, y: number, w: number, h: number) => ({
    position: 'absolute' as const,
    left: fx(x),
    top: fx(y - OV_TOP),
    width: fx(w),
    height: fx(h),
  });
  const label = (x: number, y: number) => ({ left: fx(x), top: fx(y - OV_TOP) });

  return (
    <View style={{ height, width: '100%', backgroundColor: '#000' }}>
      {active && isFocused && item.videoUri ? (
        <ExpoVideo
          source={{ uri: item.videoUri }}
          poster={item.posterUri}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          shouldPlay={!paused}
          isLooping
          isMuted={muted}
          volume={1.0}
        />
      ) : item.posterUri ? (
        <Image source={{ uri: item.posterUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : null}

      {/* Double-tap to like, single-tap to pause/resume */}
      <Pressable onPress={handleVideoPress} style={StyleSheet.absoluteFill} />

      {paused ? (
        <Pressable
          onPress={onTogglePlay}
          style={{
            position: 'absolute',
            alignSelf: 'center',
            top: '45%',
            width: fx(64),
            height: fx(64),
            borderRadius: fx(32),
            backgroundColor: 'rgba(0,0,0,0.55)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Play size={fx(28)} color="#FFFFFF" fill="#FFFFFF" />
        </Pressable>
      ) : null}

      <Pressable
        onPress={() => setMuted((m) => !m)}
        hitSlop={10}
        accessibilityLabel={muted ? 'Unmute short' : 'Mute short'}
        style={{
          position: 'absolute',
          right: fx(16),
          top: fx(98),
          width: fx(36),
          height: fx(36),
          borderRadius: fx(18),
          backgroundColor: 'rgba(0,0,0,0.45)',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 15,
        }}
      >
        {muted ? <VolumeX size={18} color="#FFFFFF" /> : <Volume2 size={18} color="#FFFFFF" />}
      </Pressable>

      <FingerHeartBurst triggerKey={burstKey} size={98} width={screenWidth} height={height} />

      {/* Overlay block: Figma y 500 → 832, sitting directly above the tab bar */}
      <View
        pointerEvents="box-none"
        style={{ position: 'absolute', left: 0, right: 0, bottom: tabBarH, height: fx(TAB_TOP - OV_TOP), zIndex: 25, elevation: 6 }}
      >
        {/* Like */}
        <Pressable
          onPress={() => setLikeState(!liked)}
          style={p(363, 495, 36.77, 42.04)}
          hitSlop={6}
        >
          <Image
            source={S.like}
            tintColor={liked ? '#FF3B5C' : '#FFFFFF'}
            style={{ width: '100%', height: '100%', tintColor: liked ? '#FF3B5C' : undefined }}
          />
        </Pressable>
        <Text style={[styles.count, label(363, 528), { textAlign: 'left', color: liked ? '#FF3B5C' : '#FFFFFF' }]}>
          {hideLikes ? '' : String(currentLikesCount)}
        </Text>

        {/* Comment */}
        <Pressable
          onPress={() => {
            if (commentsOff) {
              showInfliqToast({ title: 'Comments Off', message: 'Commenting is turned off for this Short.', kind: 'info' });
              return;
            }
            router.push(`/comments?postId=${encodeURIComponent(item.id)}` as never);
          }}
          style={p(366.04, 558, 30.7, 30.7)}
          hitSlop={6}
        >
          <Image source={S.comment} style={styles.fill} />
        </Pressable>
        <Text style={[styles.count, label(363, 588)]}>{commentsOff ? 'Off' : String(item.commentsCount)}</Text>

        {/* Repost */}
        <Pressable onPress={toggleRepostShort} style={p(366.75, 618, 29.5, 28.5)} hitSlop={6} accessibilityLabel="Repost Short">
          <Image
            source={S.repost}
            tintColor={reposted ? '#5F03FF' : '#FFFFFF'}
            style={[styles.fill, reposted && { tintColor: '#5F03FF' }]}
          />
        </Pressable>
        <Text style={[styles.count, label(363, 646), reposted && { color: '#A78BFA' }]}>{String(currentRepostsCount)}</Text>

        {/* Share */}
        <Pressable
          onPress={() => {
            engagementV2Api.sharePost(item.id, 'in_app').catch(() => {});
            setShareItem({
              id: item.id,
              author: item.authorName,
              title: item.caption,
              thumbnail: item.posterUri ? { uri: item.posterUri } : undefined,
            });
          }}
          style={p(366, 676, 31, 24)}
          hitSlop={6}
        >
          <Image source={S.share} style={styles.fill} />
        </Pressable>
        <Text style={[styles.count, label(363, 702)]}>{hideShares ? '' : String(item.sharesCount)}</Text>

        {/* Save */}
        <Pressable
          onPress={toggleSaveShort}
          style={[p(366, 734, 31, 31), { alignItems: 'center', justifyContent: 'center' }]}
          hitSlop={8}
          accessibilityLabel={saved ? 'Unsave Short' : 'Save Short'}
        >
          {saved ? (
            <BookmarkCheck size={fx(24)} color="#5F03FF" strokeWidth={2.5} />
          ) : (
            <Bookmark size={fx(24)} color="#FFFFFF" strokeWidth={2} />
          )}
        </Pressable>

        {/* More */}
        <Pressable onPress={() => setMoreOpen(true)} style={p(375, 791, 12.86, 32.91)} hitSlop={10}>
          <Image source={S.more} style={styles.fill} />
        </Pressable>

        {/* Creator */}
        <Pressable
          onPress={() => {
            if (currentUser?.id && shortAuthorId === currentUser.id) {
              router.push('/(tabs)/profile' as never);
            } else {
              router.push(`/user/${encodeURIComponent(shortAuthorId)}?name=${encodeURIComponent(item.authorName)}` as never);
            }
          }}
          hitSlop={8}
          style={[p(25, 747, 145, 52), { zIndex: 30 }]}
        >
          <View style={{ position: 'absolute', left: 0, top: 6 }}>
            <UserAvatar uri={item.authorAvatar} size={fx(40)} />
          </View>
          <Text style={[styles.name, { position: 'absolute', left: fx(50), top: fx(16), maxWidth: fx(95) }]} numberOfLines={1}>
            {item.authorName}
          </Text>
          {item.isVerified ? (
            <View style={{ position: 'absolute', left: fx(148), top: fx(17), width: fx(13.5), height: fx(14) }}>
              <Image source={S.verified} style={{ position: 'absolute', left: 0, top: fx(-0.17), width: fx(13.5), height: fx(14.34) }} />
              <Image source={S.check} style={{ position: 'absolute', left: fx(3.3), top: fx(4.75), width: fx(6.91), height: fx(5.08) }} />
            </View>
          ) : null}
        </Pressable>

        {/* Follow 73×27 — hidden when viewing own short */}
        {!isOwnShort ? (
          <Pressable
            onPress={() =>
              toggleFollow({
                id: shortAuthorId,
                name: item.authorName,
                handle: item.authorUsername,
                about: 'Video creator',
              })
            }
            style={[p(176, 757, 73, 27), styles.follow]}
          >
            {following ? (
              <Text style={[styles.followText, { position: 'relative', left: 0, top: 0, textAlign: 'center', lineHeight: fx(25) }]}>
                Following
              </Text>
            ) : (
              <>
                <Image source={S.plus} style={{ position: 'absolute', left: fx(5), top: fx(3), width: fx(20), height: fx(20) }} />
                <Text style={styles.followText}>Follow</Text>
              </>
            )}
          </Pressable>
        ) : null}

        {/* Caption */}
        <Text style={[styles.caption, label(29, 804), { maxWidth: fx(320) }]} numberOfLines={1}>
          {item.caption} {item.tag}
        </Text>
      </View>

      <ShareToFriendsModal visible={!!shareItem} item={shareItem} onClose={() => setShareItem(null)} />
      <PostOptionsSheet
        visible={moreOpen}
        variant="short"
        item={{
          id: item.id,
          authorId: shortAuthorId,
          authorName: item.authorName,
          caption: item.caption,
          thumbnailUri: item.posterUri,
          mediaUri: item.videoUri,
          likesCount: item.likesCount,
          commentsCount: item.commentsCount,
          sharesCount: item.sharesCount,
        }}
        isOwner={Boolean(currentUser?.id && shortAuthorId === currentUser.id)}
        autoScroll={autoScroll}
        onToggleAutoScroll={setAutoScroll}
        onClose={() => setMoreOpen(false)}
        onDeleted={onDeleted}
        onArchived={onDeleted}
      />
    </View>
  );
}

/* ─────────────────────────────── Vision ─────────────────────────────── */

type VisionItem = {
  id: string;
  authorId: string;
  title: string;
  channel: string;
  avatar: string | null;
  isVerified: boolean;
  thumbUri: string;
  videoUri?: string;
  aspectRatio: number;
  likesCount: number;
  commentsCount: number;
  repostsCount: number;
  viewerReposted?: boolean;
  sharesCount: number;
  viewsCount: string;
  durationSeconds?: number | null;
  hashtags: string[];
};

function formatDurationLabel(sec?: number | null): string | null {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec <= 0) return null;
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function VisionPostCard({
  item,
  active,
  muted,
  onToggleMute,
  onOpen,
  onComment,
  onRemoved,
}: {
  item: VisionItem;
  active: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onOpen: () => void;
  onComment: () => void;
  onRemoved: (id: string) => void;
}) {
  const { user: currentUser } = useAuth();
  const liked = useAppStore((s) => !!s.likedPostIds[item.id]);
  const storeCount = useAppStore((s) => s.postLikeCounts[item.id]);
  const saved = useAppStore((s) => !!s.savedPostIds[item.id]);
  const reposted = useAppStore((s) => s.repostedPostIds[item.id] ?? Boolean(item.viewerReposted));
  const storeRepostCount = useAppStore((s) => s.postRepostCounts[item.id]);
  const hideLikes = useAppStore((s) => !!s.hiddenLikePostIds[item.id]);
  const hideShares = useAppStore((s) => !!s.hiddenSharePostIds[item.id]);
  const commentsOff = useAppStore((s) => !!s.commentsDisabledPostIds[item.id]);
  const likeCount = typeof storeCount === 'number' ? storeCount : item.likesCount;
  const repostsCount = typeof storeRepostCount === 'number' ? storeRepostCount : item.repostsCount;
  const [moreOpen, setMoreOpen] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const videoRef = useRef<VideoHandle>(null);

  useEffect(() => {
    if (!active) {
      setUserPaused(false);
      setFinished(false);
    }
  }, [active]);

  const effectivePlay = active && !userPaused && !finished;
  const likeScale = useRef(new Animated.Value(1)).current;
  const lastTapRef = useRef(0);
  const likingRef = useRef(false);
  const repostingRef = useRef(false);

  const playLikePop = () => {
    likeScale.setValue(0.75);
    Animated.spring(likeScale, {
      toValue: 1,
      friction: 4,
      tension: 160,
      useNativeDriver: true,
    }).start();
  };

  const setLikeState = (next: boolean) => {
    if (likingRef.current || next === liked) return;
    likingRef.current = true;
    const prevCount = likeCount;
    const optimistic = Math.max(0, prevCount + (next ? 1 : -1));
    appStore.getState().setPostLiked(item.id, next);
    appStore.getState().setPostLikeCount(item.id, optimistic);
    if (next) {
      playLikePop();
      setBurstKey((k) => k + 1);
    } else {
      likeScale.setValue(1);
    }
    const req = next ? engagementV2Api.likePost(item.id) : engagementV2Api.unlikePost(item.id);
    req
      .then((res: any) => {
        const srv = res?.likesCount ?? res?.likes_count ?? res?.data?.likesCount ?? res?.data?.likes_count;
        if (typeof srv === 'number' && Number.isFinite(srv)) {
          appStore.getState().setPostLikeCount(item.id, srv);
        }
      })
      .catch(() => {
        appStore.getState().setPostLiked(item.id, !next);
        appStore.getState().setPostLikeCount(item.id, prevCount);
      })
      .finally(() => {
        likingRef.current = false;
      });
  };

  const toggleLike = () => setLikeState(!liked);

  const handleVideoTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      lastTapRef.current = 0;
      setBurstKey((k) => k + 1);
      if (!liked) setLikeState(true);
    } else {
      lastTapRef.current = now;
      setTimeout(() => {
        if (lastTapRef.current === now) {
          lastTapRef.current = 0;
          onOpen();
        }
      }, 290);
    }
  };

  const toggleSave = () => {
    const next = !saved;
    appStore.getState().setPostSaved(item.id, next);
    const req = next ? engagementV2Api.savePost(item.id) : engagementV2Api.unsavePost(item.id);
    req
      .then(() => {
        showInfliqToast({
          title: next ? 'Saved' : 'Removed from Saved',
          message: next
            ? 'Added this Vision video to your saved collection.'
            : 'Removed this Vision video from saved items.',
          kind: 'saved',
        });
      })
      .catch((e: any) => {
        appStore.getState().setPostSaved(item.id, !next);
        showInfliqToast({ title: 'Save Failed', message: e?.message || 'Unable to update save state.', kind: 'error' });
      });
  };

  const toggleRepost = () => {
    if (repostingRef.current) return;
    repostingRef.current = true;
    const next = !reposted;
    const prevCount = repostsCount;
    appStore.getState().setPostReposted(item.id, next);
    appStore.getState().setPostRepostCount(item.id, Math.max(0, prevCount + (next ? 1 : -1)));
    const req = next ? engagementV2Api.repostPost(item.id) : engagementV2Api.unrepostPost(item.id);
    req
      .then((res: any) => {
        const srv = res?.repostsCount ?? res?.reposts_count ?? res?.data?.repostsCount;
        if (typeof srv === 'number' && Number.isFinite(srv)) {
          appStore.getState().setPostRepostCount(item.id, srv);
        }
        showInfliqToast({
          title: next ? 'Reposted' : 'Repost Removed',
          message: next ? 'Added to your Profile Reposts.' : 'Removed from your Profile Reposts.',
          kind: 'info',
        });
      })
      .catch((e: any) => {
        appStore.getState().setPostReposted(item.id, !next);
        appStore.getState().setPostRepostCount(item.id, prevCount);
        const msg = String(e?.message || '');
        if (/No refresh token|Token refresh failed|401|Unauthorized/i.test(msg)) {
          showInfliqToast({ title: 'Session Expired', message: 'Please sign in again to repost.', kind: 'info' });
        } else {
          showInfliqToast({ title: 'Repost Failed', message: msg || 'Unable to update repost.', kind: 'error' });
        }
      })
      .finally(() => {
        repostingRef.current = false;
      });
  };

  return (
    <View style={{ backgroundColor: '#FFFFFF', marginBottom: fx(14), borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E5E7EB', paddingBottom: fx(12) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: fx(14), paddingVertical: fx(10), gap: fx(10) }}>
        <UserAvatar uri={item.avatar} size={fx(36)} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(5) }}>
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(14), color: '#101828' }} numberOfLines={1}>
              {item.channel}
            </Text>
            {item.isVerified ? <Image source={V.verified} style={{ width: fx(14), height: fx(14) }} /> : null}
          </View>
          <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(11.5), color: '#667085' }}>
            {item.viewsCount} views · Vision
          </Text>
        </View>
        <Pressable onPress={() => setMoreOpen(true)} hitSlop={10} accessibilityLabel="More options" style={{ padding: fx(4) }}>
          <MoreVertical size={fx(20)} color="#667085" />
        </Pressable>
      </View>

      <Pressable
        onPress={handleVideoTap}
        style={{
          width: '100%',
          aspectRatio: Math.max(0.75, Math.min(1.9, item.aspectRatio || 16 / 9)),
          backgroundColor: '#0D1117',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {active && item.videoUri ? (
          <ExpoVideo
            key={item.videoUri}
            ref={videoRef}
            source={{ uri: item.videoUri }}
            poster={item.thumbUri || posterFor(item.videoUri)}
            style={styles.fill}
            resizeMode="contain"
            shouldPlay={effectivePlay}
            isLooping={false}
            isMuted={muted}
            onPlaybackStatusUpdate={(st) => {
              if (st.didJustFinish) {
                setFinished(true);
              }
            }}
          />
        ) : (item.thumbUri || posterFor(item.videoUri)) ? (
          <Image
            source={{ uri: item.thumbUri || posterFor(item.videoUri) }}
            recyclingKey={item.id}
            cachePolicy="memory-disk"
            style={styles.fill}
            contentFit="contain"
          />
        ) : null}

        <FingerHeartBurst triggerKey={burstKey} size={fx(74)} />

        {finished && item.videoUri ? (
          <Pressable
            onPress={() => {
              setFinished(false);
              setUserPaused(false);
              videoRef.current?.replayAsync().catch(() => {});
            }}
            accessibilityLabel="Replay video"
            style={{
              position: 'absolute',
              flexDirection: 'row',
              alignItems: 'center',
              gap: fx(6),
              backgroundColor: 'rgba(0,0,0,0.72)',
              paddingHorizontal: fx(16),
              paddingVertical: fx(10),
              borderRadius: fx(24),
            }}
          >
            <RotateCcw size={fx(18)} color="#FFFFFF" />
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(13.5), color: '#FFFFFF' }}>Replay</Text>
          </Pressable>
        ) : (!effectivePlay && item.videoUri && active && userPaused) ? (
          <Pressable
            onPress={() => setUserPaused(false)}
            accessibilityLabel="Resume video"
            style={{
              position: 'absolute',
              width: fx(56),
              height: fx(56),
              borderRadius: fx(28),
              backgroundColor: 'rgba(0,0,0,0.58)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Play size={fx(24)} color="#FFFFFF" fill="#FFFFFF" />
          </Pressable>
        ) : null}

        {/* Views count badge (bottom-left, like Shorts) */}
        <View style={{ position: 'absolute', left: fx(10), bottom: fx(10), flexDirection: 'row', alignItems: 'center', gap: fx(4), backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: fx(8), paddingVertical: fx(4), borderRadius: fx(12) }}>
          <Play size={fx(11)} color="#FFFFFF" fill="#FFFFFF" />
          <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(11.5), color: '#FFFFFF' }}>{item.viewsCount} views</Text>
        </View>

        {/* Duration badge (top-right, when durationSeconds is non-null) */}
        {formatDurationLabel(item.durationSeconds) ? (
          <View style={{ position: 'absolute', right: fx(10), top: fx(10), backgroundColor: 'rgba(0,0,0,0.65)', paddingHorizontal: fx(7), paddingVertical: fx(3), borderRadius: fx(8) }}>
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(11), color: '#FFFFFF' }}>
              {formatDurationLabel(item.durationSeconds)}
            </Text>
          </View>
        ) : null}

        {/* Bottom-right controls: Play/Pause, Mute/Unmute & Fullscreen */}
        <View style={{ position: 'absolute', right: fx(10), bottom: fx(10), flexDirection: 'row', alignItems: 'center', gap: fx(8) }}>
          {item.videoUri ? (
            <Pressable
              onPress={() => {
                if (finished) {
                  setFinished(false);
                  setUserPaused(false);
                  videoRef.current?.replayAsync().catch(() => {});
                  return;
                }
                setUserPaused((p) => !p);
              }}
              hitSlop={8}
              accessibilityLabel={effectivePlay ? 'Pause video' : 'Play video'}
              style={{ width: fx(32), height: fx(32), borderRadius: fx(16), backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}
            >
              {effectivePlay ? <Pause size={fx(15)} color="#FFFFFF" /> : <Play size={fx(15)} color="#FFFFFF" fill="#FFFFFF" />}
            </Pressable>
          ) : null}

          <Pressable
            onPress={onToggleMute}
            hitSlop={8}
            accessibilityLabel={muted ? 'Unmute video' : 'Mute video'}
            style={{ width: fx(32), height: fx(32), borderRadius: fx(16), backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}
          >
            {muted ? <VolumeX size={fx(16)} color="#FFFFFF" /> : <Volume2 size={fx(16)} color="#FFFFFF" />}
          </Pressable>

          <Pressable
            onPress={onOpen}
            hitSlop={8}
            accessibilityLabel="Fullscreen video"
            style={{ width: fx(32), height: fx(32), borderRadius: fx(16), backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}
          >
            <Maximize2 size={fx(15)} color="#FFFFFF" />
          </Pressable>
        </View>
      </Pressable>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: fx(14), paddingTop: fx(10) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(16) }}>
          <Pressable onPress={toggleLike} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: fx(5) }} accessibilityLabel="Like">
            <Animated.View style={{ transform: [{ scale: likeScale }] }}>
              <Image
                source={S.like}
                tintColor={liked ? '#FF3B5C' : '#101828'}
                style={{ width: fx(22), height: fx(22), tintColor: liked ? '#FF3B5C' : '#101828' }}
                contentFit="contain"
              />
            </Animated.View>
            <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(13), color: liked ? '#FF3B5C' : '#101828' }}>
              {hideLikes ? '' : likeCount}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              if (commentsOff) {
                showInfliqToast({ title: 'Comments Off', message: 'Commenting is turned off for this video.', kind: 'info' });
                return;
              }
              onComment();
            }}
            hitSlop={8}
            style={{ flexDirection: 'row', alignItems: 'center', gap: fx(5) }}
            accessibilityLabel="Comments"
          >
            <MessageCircle size={fx(21)} color="#101828" />
            <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(13), color: '#101828' }}>
              {commentsOff ? 'Off' : item.commentsCount}
            </Text>
          </Pressable>
          <Pressable onPress={toggleRepost} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: fx(5) }} accessibilityLabel="Repost">
            <Image
              source={require('../../assets/figma/feed/repost.svg')}
              tintColor={reposted ? '#5F03FF' : '#101828'}
              style={{ width: fx(21), height: fx(21), tintColor: reposted ? '#5F03FF' : '#101828' }}
              contentFit="contain"
            />
            <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(13), color: reposted ? '#5F03FF' : '#101828' }}>{repostsCount}</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              engagementV2Api.sharePost(item.id, 'in_app').catch(() => {});
              Share.share({ message: `${item.title} — on INFLIQ Vision` });
            }}
            hitSlop={8}
            style={{ flexDirection: 'row', alignItems: 'center', gap: fx(5) }}
          >
            <Share2 size={fx(20)} color="#101828" />
            {!hideShares && item.sharesCount > 0 ? (
              <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(13), color: '#101828' }}>{item.sharesCount}</Text>
            ) : null}
          </Pressable>
        </View>
        <Pressable onPress={toggleSave} hitSlop={8}>
          {saved ? <BookmarkCheck size={fx(22)} color="#5F03FF" strokeWidth={2.4} /> : <Bookmark size={fx(22)} color="#667085" strokeWidth={1.6} />}
        </Pressable>
      </View>

      {item.title ? (
        <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(13.5), color: '#101828', paddingHorizontal: fx(14), paddingTop: fx(6) }} numberOfLines={2}>
          <Text style={{ fontFamily: infliqFonts.semiBold }}>{item.channel} </Text>
          {item.title}
        </Text>
      ) : null}

      <PostOptionsSheet
        visible={moreOpen}
        variant="vision"
        item={{
          id: item.id,
          authorId: item.authorId,
          authorName: item.channel,
          caption: item.title,
          thumbnailUri: item.thumbUri,
          mediaUri: item.videoUri,
          likesCount: likeCount,
          commentsCount: item.commentsCount,
          sharesCount: item.sharesCount,
          viewsCount: Number(item.viewsCount) || 0,
          durationSeconds: item.durationSeconds,
        }}
        isOwner={Boolean(currentUser?.id && item.authorId && String(currentUser.id) === String(item.authorId))}
        onClose={() => setMoreOpen(false)}
        onDeleted={onRemoved}
        onArchived={onRemoved}
      />
    </View>
  );
}

function VisionView({ onShorts }: { onShorts: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBarH = useTabBarHeight();
  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => {
        setIsFocused(false);
        pauseAllPlayback();
      };
    }, []),
  );
  const [videos, setVideos] = useState<VisionItem[]>([]);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [muted, setMuted] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const hasLoadedRef = useRef(false);
  const activeVideoIdRef = useRef<string | null>(null);
  activeVideoIdRef.current = activeVideoId;

  useEffect(() => {
    if (videos.length === 0) {
      if (activeVideoId !== null) setActiveVideoId(null);
      return;
    }
    if (!activeVideoId || !videos.some((v) => v.id === activeVideoId)) {
      setActiveVideoId(videos[0].id);
    }
  }, [videos, activeVideoId]);

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 75,
    minimumViewTime: 100,
  }).current;

  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (!Array.isArray(viewableItems) || viewableItems.length === 0) return;
    const eligible = viewableItems.filter((v: any) => v?.isViewable && v?.item?.id);
    if (eligible.length === 0) return;
    const currentId = activeVideoIdRef.current;
    // If current active video dropped below 75% or another video became >= 75% visible, activate it
    const stillVisible = eligible.some((v: any) => v.item.id === currentId);
    if (!stillVisible) {
      setActiveVideoId(eligible[0].item.id);
      return;
    }
    if (eligible.length > 1) {
      const next = eligible.find((v: any) => v.item.id !== currentId);
      if (next?.item?.id) setActiveVideoId(next.item.id);
    }
  }).current;

  const loadVisionFeed = useCallback(async (isRefresh = false, silent = false) => {
    if (isRefresh) setRefreshing(true);
    else if (!silent) setLoading(true);
    try {
      const [res, listRes, vRes, cwRes]: any = await Promise.all([
        feedV2Api.vision().catch(() => null),
        postsV2Api.list({ type: 'vision' }).catch(() => null),
        visionV2Api.list({ limit: 20 }).catch(() => null),
        visionV2Api.continueWatching().catch(() => null),
      ]);
      const fromFeed: any[] = Array.isArray(res?.videos) ? res.videos : Array.isArray(res?.posts) ? res.posts : [];
      const fromList: any[] = Array.isArray(listRes?.posts)
        ? listRes.posts
        : Array.isArray(listRes?.data)
          ? listRes.data
          : Array.isArray(listRes)
            ? listRes
            : [];
      const fromVisionApi: any[] = Array.isArray(vRes?.videos) ? vRes.videos : Array.isArray(vRes?.data) ? vRes.data : [];
      const fromContinue: any[] = Array.isArray(cwRes?.videos) ? cwRes.videos : Array.isArray(cwRes?.items) ? cwRes.items : [];
      const deduped = new Map<string, any>();
      const seenMediaKeys = new Set<string>();
      for (const v of [...fromContinue, ...fromVisionApi, ...fromFeed, ...fromList]) {
        if (!v?.id) continue;
        const med = Array.isArray(v.media) ? v.media[0] : null;
        const sz = Number(v.playback?.sizeBytes ?? med?.size_bytes ?? 9999);
        if (v.playback?.status === 'failed' || (Number.isFinite(sz) && sz > 0 && sz < 100)) continue;
        const mediaKey = String(v.playback?.mediaId || med?.id || v.playback?.cdnUrl || med?.cdn_url || '');
        if (mediaKey && seenMediaKeys.has(mediaKey)) continue;
        if (!deduped.has(String(v.id))) {
          deduped.set(String(v.id), v);
          if (mediaKey) seenMediaKeys.add(mediaKey);
        }
      }
      const mapped: VisionItem[] = Array.from(deduped.values()).map((v) => {
        const med = Array.isArray(v.media) ? v.media[0] : null;
        const vUrl = String(
          v.playback?.hlsUrl ||
            v.playback?.cdnUrl ||
            v.playbackUrl ||
            v.videoUrl ||
            med?.hls_url ||
            med?.cdn_url ||
            med?.url ||
            '',
        );
        const tUrl = String(
          v.playback?.thumbnailUrl ||
            v.thumbnailUrl ||
            med?.thumbnail_url ||
            med?.thumbnailUrl ||
            '',
        );
        const mw = Number(med?.width ?? v.width ?? 0);
        const mh = Number(med?.height ?? v.height ?? 0);
        const id = String(v.id);
        const lCnt = Number(v.likes_count ?? v.likesCount ?? 0);
        appStore.getState().setPostLikeCount(id, lCnt);
        const rawLiked = v.viewer_liked ?? v.isLiked ?? v.liked;
        if (typeof rawLiked === 'boolean') appStore.getState().setPostLiked(id, rawLiked);
        const rawSaved = v.viewer_saved ?? v.isSaved ?? v.saved;
        if (typeof rawSaved === 'boolean') appStore.getState().setPostSaved(id, rawSaved);
        const rawHL = v.hideLikeCount ?? v.hide_like_count;
        if (typeof rawHL === 'boolean') appStore.getState().setPostHideLikes(id, rawHL);
        const rawHS = v.hideShareCount ?? v.hide_share_count;
        if (typeof rawHS === 'boolean') appStore.getState().setPostHideShares(id, rawHS);
        const rawCD = v.commentsDisabled ?? v.comments_disabled;
        if (typeof rawCD === 'boolean') appStore.getState().setPostCommentsDisabled(id, rawCD);
        return {
          id,
          authorId: String(v.author_id ?? v.authorId ?? v.author?.id ?? ''),
          title: String(v.caption || v.title || 'INFLIQ Vision'),
          channel: String(v.author?.name || v.author?.username || 'Creator'),
          avatar: v.author?.avatar ? String(v.author.avatar) : null,
          isVerified: Boolean(v.author?.isVerified),
          thumbUri: tUrl || vUrl,
          videoUri: vUrl || undefined,
          aspectRatio: mw > 0 && mh > 0 ? mw / mh : 16 / 9,
          likesCount: lCnt,
          commentsCount: Number(v.comments_count ?? v.commentsCount ?? 0),
          repostsCount: Number(v.reposts_count ?? v.repostsCount ?? 0),
          viewerReposted: Boolean(v.viewer_reposted ?? v.isReposted ?? v.reposted ?? false),
          sharesCount: Number(v.shares_count ?? v.sharesCount ?? 0),
          viewsCount: String(
            v.uniqueViewersCount ??
              v.unique_viewers_count ??
              v.viewersCount ??
              v.viewers_count ??
              v.views_count ??
              v.viewsCount ??
              '0',
          ),
          durationSeconds:
            typeof v.durationSeconds === 'number'
              ? v.durationSeconds
              : typeof v.duration_seconds === 'number'
                ? v.duration_seconds
                : typeof med?.duration_seconds === 'number'
                  ? med.duration_seconds
                  : null,
          hashtags: Array.isArray(v.hashtags) ? v.hashtags : [],
        };
      });
      setVideos(mapped);
      hasLoadedRef.current = true;

      // Hydrate unique user view counts via GET /api/posts/{id}/viewers (1 user = 1 view)
      if (mapped.length > 0) {
        Promise.all(
          mapped.slice(0, 10).map((it) =>
            postsV2Api
              .getViewers(it.id)
              .then((vr: any) => {
                const list: any[] = Array.isArray(vr?.viewers) ? vr.viewers : Array.isArray(vr?.users) ? vr.users : [];
                const uniq = new Set(list.map((u: any) => String(u?.id || u?.userId || u?.username || '')).filter(Boolean));
                const cnt = uniq.size > 0 ? uniq.size : Number(vr?.totalCount ?? vr?.count ?? vr?.viewersCount ?? NaN);
                return Number.isFinite(cnt) ? { id: it.id, cnt } : null;
              })
              .catch(() => null),
          ),
        ).then((results) => {
          const map = new Map<string, string>();
          results.forEach((r) => {
            if (r) map.set(r.id, String(r.cnt));
          });
          if (map.size > 0) {
            setVideos((prev) => prev.map((it) => (map.has(it.id) ? { ...it, viewsCount: map.get(it.id)! } : it)));
          }
        });
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadVisionFeed(false, hasLoadedRef.current);
    }, [loadVisionFeed]),
  );

  const topOffset = Math.max(insets.top, fx(STATUS_H));
  const open = useCallback(
    (item: VisionItem) =>
      router.push({
        pathname: '/vision/[id]',
        params: {
          id: item.id,
          videoUri: item.videoUri || '',
          thumbUri: item.thumbUri || '',
          title: item.title || '',
        },
      } as never),
    [router],
  );

  const goHomeFromVision = useCallback(() => {
    router.navigate('/(tabs)/explore-screen' as never);
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        goHomeFromVision();
        return true;
      });
      return () => sub.remove();
    }, [goHomeFromVision]),
  );

  const visionPan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          g.x0 < 64 && g.dx > 22 && Math.abs(g.dx) > Math.abs(g.dy) * 1.3,
        onPanResponderRelease: (_, g) => {
          if (g.x0 < 64 && g.dx > 50) {
            goHomeFromVision();
          }
        },
      }),
    [goHomeFromVision],
  );

  return (
    <View style={styles.vRoot} {...visionPan.panHandlers}>
      <StatusBar barStyle="dark-content" />

      <View style={[styles.vHeader, { height: topOffset + fx(60), paddingTop: topOffset }]}>
        <Pressable onPress={onShorts} hitSlop={10} style={styles.vTabBtn}>
          <Text style={[styles.topTitleText, { color: 'rgba(9,17,25,0.45)' }]}>Shorts</Text>
        </Pressable>
        <View style={styles.vTabBtn}>
          <Text style={[styles.topTitleText, { color: '#0D1117' }]}>Vision</Text>
        </View>
      </View>

      {loading && videos.length === 0 ? (
        <View style={{ paddingVertical: fx(80), alignItems: 'center' }}>
          <ActivityIndicator size="small" color="#5F03FF" />
        </View>
      ) : (
        <FlatList
          data={videos}
          keyExtractor={(it) => it.id}
          refreshing={refreshing}
          onRefresh={() => loadVisionFeed(true)}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          windowSize={3}
          removeClippedSubviews
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: tabBarH + fx(180) }}
          ListFooterComponent={
            !loading && videos.length > 0 ? (
              <View style={{ paddingVertical: fx(20), alignItems: 'center' }}>
                <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(12.5), color: '#667085' }}>
                  You're all caught up · No more Vision videos
                </Text>
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <View style={{ paddingVertical: fx(80), alignItems: 'center' }}>
              <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(14), color: '#667085' }}>
                No Vision videos available yet.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <VisionPostCard
              item={item}
              active={isFocused && item.id === activeVideoId}
              muted={muted}
              onToggleMute={() => setMuted((m) => !m)}
              onOpen={() => open(item)}
              onComment={() => router.push(`/comments?postId=${encodeURIComponent(item.id)}` as never)}
              onRemoved={(removedId) => setVideos((prev) => prev.filter((v) => v.id !== removedId))}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  fill: { width: '100%', height: '100%' },

  topTitle: {
    position: 'absolute',
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(25),
    lineHeight: fx(29),
    color: '#FFFFFF',
  },
  topTitleText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(25),
    lineHeight: fx(29),
    color: '#FFFFFF',
  },
  count: {
    position: 'absolute',
    width: fx(37),
    textAlign: 'center',
    fontFamily: infliqFonts.extraBold,
    fontSize: fx(15),
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: { width: 0, height: fx(4) },
    textShadowRadius: fx(14),
  },
  name: {
    position: 'absolute',
    fontFamily: infliqFonts.black,
    fontSize: fx(13),
    color: '#FFFFFF',
  },
  follow: {
    backgroundColor: '#5F03FF',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    borderRadius: fx(13.5),
  },
  followText: {
    position: 'absolute',
    left: fx(25),
    top: fx(5),
    fontFamily: infliqFonts.bold,
    fontSize: fx(12),
    color: '#FFFFFF',
  },
  caption: {
    position: 'absolute',
    fontFamily: infliqFonts.medium,
    fontSize: fx(13),
    color: '#FFFFFF',
  },
  tag: { fontFamily: infliqFonts.black },

  // Vision
  vRoot: { flex: 1, backgroundColor: '#FFFFFF' },
  vHeader: {
    backgroundColor: '#FFFFFF',
    width: fx(402),
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: fx(18),
    zIndex: 2,
  },
  vTabBtn: { height: fx(34), justifyContent: 'center', alignItems: 'center' },
  vTitle: { fontFamily: infliqFonts.bold, fontSize: fx(20), lineHeight: fx(26), color: '#101318' },
  vMeta: { fontFamily: authFonts.regular, fontSize: fx(12), lineHeight: fx(18), color: '#62676E' },
  vLink: { color: '#3158B9' },
  vPill: { backgroundColor: '#F0F1F3', borderRadius: fx(20) },
  vPillText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(13),
    lineHeight: fx(19.5),
    color: '#101318',
    textAlign: 'center',
  },
  vChannel: { borderTopWidth: 1, borderTopColor: '#ECEEF0' },
  vName: { fontFamily: infliqFonts.bold, fontSize: fx(15), lineHeight: fx(22.5), color: '#101318' },
  vSubs: { fontFamily: authFonts.regular, fontSize: fx(11), lineHeight: fx(16.5), color: '#73777C' },
  vSubscribe: { backgroundColor: '#5F03FF', borderRadius: fx(20), alignItems: 'center', justifyContent: 'center' },
  vSubscribeText: { fontFamily: infliqFonts.bold, fontSize: fx(13), lineHeight: fx(19.5), color: '#FFFFFF' },
  vBox: { backgroundColor: '#F1F2F4', borderRadius: fx(12) },
  vDescHead: { fontFamily: authFonts.medium, fontSize: fx(12), lineHeight: fx(17.4), color: '#101318' },
  vDesc: { fontFamily: authFonts.regular, fontSize: fx(12), lineHeight: fx(17.4), color: '#101318' },
  vSmall: { fontFamily: authFonts.regular, fontSize: fx(12), lineHeight: fx(18), color: '#101318' },
  vMoreTitle: { fontFamily: infliqFonts.bold, fontSize: fx(19), lineHeight: fx(28.5), color: '#101318' },
  vMoreCardTitle: { fontFamily: infliqFonts.bold, fontSize: fx(13), lineHeight: fx(16.9), color: '#101318' },
  vMoreMeta: { fontFamily: authFonts.regular, fontSize: fx(10), lineHeight: fx(15), color: '#777C82' },
  vCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9D9D9', borderRadius: fx(12) },
  vThumb: { borderRadius: fx(8), overflow: 'hidden' },
  vDur: {
    position: 'absolute',
    right: fx(6),
    bottom: fx(6),
    height: fx(19),
    borderRadius: fx(4),
    backgroundColor: 'rgba(0,0,0,0.75)',
  },
  vDurText: {
    position: 'absolute',
    left: fx(6),
    top: fx(2),
    fontFamily: infliqFonts.medium,
    fontSize: fx(10),
    lineHeight: fx(15),
    color: '#FFFFFF',
  },
  vCardTitle: { fontFamily: infliqFonts.bold, fontSize: fx(14), lineHeight: fx(20), color: '#000000' },
  vChannelName: { fontFamily: infliqFonts.bold, fontSize: fx(12), lineHeight: fx(16), color: '#000000' },
  vCardMeta: { fontFamily: infliqFonts.regular, fontSize: fx(11), lineHeight: fx(16), color: '#595959' },
  heartPop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
