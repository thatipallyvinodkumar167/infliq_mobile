import { tr } from '../../i18n/app';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  ActivityIndicator,
  Animated,
  BackHandler,
  FlatList,
  LayoutChangeEvent,
  Modal,
  PanResponder,
  Pressable,
  RefreshControl,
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
import { openComments } from '../../components/comments/CommentsHost';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bookmark, BookmarkCheck, Heart, Maximize2, MessageCircle, Minimize2, MoreHorizontal, MoreVertical, Pause, Play, PlayCircle, RotateCcw, Share2, Volume2, VolumeX } from 'lucide-react-native';
import { ChevronLeft, ChevronRight } from '../../components/ui/arrows';
import { Video as ExpoVideo, posterFor, type VideoHandle } from '../../components/media/ExpoVideo';
import { RefreshShine, useSettle } from '../../components/ui/Motion';
import { pickVideoUrl } from '../../services/media/videoSource';
import { onPauseAllPlayback, pauseAllPlayback } from '../../services/media/playbackManager';
import { FingerHeartBurst } from '../../components/ui/FingerHeartBurst';
import { showInfliqToast } from '../../components/ui/InfliqToast';
import { PostOptionsSheet } from '../../components/ui/PostOptionsSheet';
import { ShareToFriendsModal, type ShareTargetItem } from '../../components/ui/ShareToFriendsModal';
import { setVisionOpen, useTabBarHeight } from '../../components/ui/InfliqTabBar';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { ShortsSkeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../hooks/useAuth';
import { useFollowing } from '../../hooks/useFollowing';
import { trackFailures } from '../../services/http';
import { LoadError, LoadMoreFooter } from '../../components/ui/LoadError';
import { engagementV2Api, feedV2Api, POSTS_PAGE_SIZE, postsV2Api, visionV2Api } from '../../services/infliqApi';
import { postsApi } from '../../services/api/postsApi';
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
  const params = useLocalSearchParams<{ tab?: string; visionId?: string; shortId?: string; openedAt?: string }>();
  const hasVisionParam =
    params.tab === 'vision' ||
    (params.tab !== 'shorts' && typeof params.visionId === 'string' && params.visionId.trim().length > 0);
  const [mode, setMode] = useState<'shorts' | 'vision'>(hasVisionParam ? 'vision' : 'shorts');
  useEffect(() => {
    if (hasVisionParam) {
      setMode('vision');
    } else if (params.tab === 'shorts' || (typeof params.shortId === 'string' && params.shortId.trim().length > 0)) {
      setMode('shorts');
    }
  }, [hasVisionParam, params.tab, params.visionId, params.shortId, params.openedAt]);
  useEffect(() => { setVisionOpen(mode === 'vision'); }, [mode]);
  return mode === 'shorts' ? (
    <ShortsView onVision={() => setMode('vision')} />
  ) : (
    <VisionView
      onShorts={() => setMode('shorts')}
      initialVisionId={typeof params.visionId === 'string' && params.visionId.trim() ? params.visionId.trim() : undefined}
      openedAt={params.openedAt}
    />
  );
}

/* ─────────────────────────────── Shorts ─────────────────────────────── */

const shortRowsOf = (res: any): any[] =>
  Array.isArray(res?.shorts)
    ? res.shorts
    : Array.isArray(res?.posts)
      ? res.posts
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res)
          ? res
          : [];

async function toShorts(raw: any[]): Promise<Short[]> {
  const ids = raw.map((s) => s?.id).filter(Boolean);
  let metricsMap: Record<string, any> = {};
  if (ids.length > 0) {
    const mRes: any = await engagementV2Api.batchMetrics(ids.slice(0, 100)).catch(() => null);
    if (mRes?.metrics && typeof mRes.metrics === 'object') {
      metricsMap = mRes.metrics;
      appStore.getState().syncPostMetrics(metricsMap);
    }
  }
  return raw.map((s) => {
    const m = s?.media?.[0];
    const met = metricsMap[s.id] || {};
    const isVideo = m?.kind === 'video' || (m?.mime_type || '').startsWith('video/') || !!m?.hls_url;
    const uri = pickVideoUrl(m, s?.playback);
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
      isVerified: Boolean(
        s.author?.isVerified ?? s.author?.is_verified ?? s.author?.verified ?? s.author?.membershipTier,
      ),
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
}

function ShortsView({ onVision }: { onVision: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ authorId?: string; shortId?: string; openedAt?: string }>();
  const filterAuthorId = typeof params.authorId === 'string' && params.authorId.trim() ? params.authorId.trim() : '';
  const initialShortId = typeof params.shortId === 'string' && params.shortId.trim() ? params.shortId.trim() : '';
  const [pageH, setPageH] = useState(0);
  const [active, setActive] = useState(0);
  const [pausedByNav, setPausedByNav] = useState(false);
  /** Paused by a tap, as opposed to paused because the screen or app was left. */
  const userPausedRef = useRef(false);
  const [shorts, setShorts] = useState<Short[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<unknown>(null);
  const loadingMoreRef = useRef(false);
  const loadIdRef = useRef(0);
  const shortsRef = useRef(shorts);
  shortsRef.current = shorts;
  /** Next page of each list; false once that list has ended. */
  const nextRef = useRef<{ feed: number | false; list: number | false }>({ feed: false, list: false });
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
    const urls = [shorts[active + 1]?.posterUri, shorts[active + 2]?.posterUri].filter(Boolean) as string[];
    if (urls.length > 0) {
      Image.prefetch(urls).catch(() => {});
    }
  }, [active, shorts]);

  const goHome = useCallback(() => {
    pauseAllPlayback();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.navigate('/(tabs)/explore-screen' as never);
    }
  }, [router]);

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

  /** One page from both lists. A list that failed keeps its position and is asked again next time. */
  const fetchPage = useCallback(
    async (next: { feed: number | false; list: number | false }) => {
      const { soft, throwIfEmpty } = trackFailures();
      const [feedRes, listRes]: any[] = await Promise.all([
        next.feed === false ? null : soft(feedV2Api.shorts(next.feed)),
        next.list === false
          ? null
          : soft(
              postsV2Api.list({
                type: 'short',
                offset: next.list,
                ...(filterAuthorId ? { authorId: filterAuthorId } : {}),
              }),
            ),
      ]);
      const advance = (offset: number | false, res: any, minRows: number) =>
        offset === false || !res ? offset : shortRowsOf(res).length < minRows ? (false as const) : offset + POSTS_PAGE_SIZE;
      const rows = [...shortRowsOf(feedRes), ...shortRowsOf(listRes)].filter(
        (s) => s?.id && (!filterAuthorId || String(s?.author?.id || s?.author_id || '') === filterAuthorId),
      );
      throwIfEmpty(rows.length === 0);
      return {
        rows,
        // The feed drops blocked authors from a page, so only an empty page means the end.
        next: { feed: advance(next.feed, feedRes, 1), list: advance(next.list, listRes, POSTS_PAGE_SIZE) },
      };
    },
    [filterAuthorId],
  );

  const loadShorts = useCallback(async () => {
    const loadId = ++loadIdRef.current;
    setLoading(true);
    setLoadError(null);
    setMoreError(null);
    loadingMoreRef.current = false;
    setLoadingMore(false);
    try {
      const page = await fetchPage({ feed: filterAuthorId ? false : 0, list: 0 });
      if (loadId !== loadIdRef.current) return;
      nextRef.current = page.next;
      const seen = new Set<string>();
      const raw = page.rows.filter((s) => !seen.has(String(s.id)) && seen.add(String(s.id)));
      const mapped = await toShorts(raw);
      if (loadId !== loadIdRef.current) return;
      if (initialShortId) {
        const idx = mapped.findIndex((s) => s.id === initialShortId);
        if (idx < 0) {
          // An older Short is not on the first page, so get it on its own.
          const res: any = await postsV2Api.getById(initialShortId).catch(() => null);
          const post = res?.post ?? res?.data;
          if (post?.id) mapped.unshift(...(await toShorts([post])));
          if (loadId !== loadIdRef.current) return;
        }
        if (idx > 0) {
          const [picked] = mapped.splice(idx, 1);
          mapped.unshift(picked);
        }
      }
      setActive(0);
      setShorts(mapped);
    } catch (err: unknown) {
      if (loadId !== loadIdRef.current) return;
      setLoadError(err);
      setShorts([]);
    } finally {
      if (loadId === loadIdRef.current) setLoading(false);
    }
  }, [fetchPage, filterAuthorId, initialShortId]);

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current || shortsRef.current.length === 0) return;
    const loadId = loadIdRef.current;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const shown = new Set(shortsRef.current.map((s) => s.id));
      // If a page holds only shorts already shown, look a few pages further before stopping.
      for (let attempt = 0; attempt < 5; attempt += 1) {
        if (nextRef.current.feed === false && nextRef.current.list === false) return;
        const page = await fetchPage(nextRef.current);
        if (loadId !== loadIdRef.current) return;
        nextRef.current = page.next;
        const raw = page.rows.filter((s) => !shown.has(String(s.id)) && shown.add(String(s.id)));
        if (raw.length === 0) continue;
        const mapped = await toShorts(raw);
        if (loadId === loadIdRef.current) setShorts((prev) => [...prev, ...mapped]);
        return;
      }
      nextRef.current = { feed: false, list: false };
    } catch (err: unknown) {
      if (loadId === loadIdRef.current) setMoreError(err);
    } finally {
      if (loadId === loadIdRef.current) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [fetchPage]);

  // Shorts is a tab, so it may already be open on another Short when one is opened from elsewhere.
  useEffect(() => {
    if (!initialShortId || shortsRef.current.length === 0) return;
    const idx = shortsRef.current.findIndex((s) => s.id === initialShortId);
    if (idx < 0) {
      void loadShorts();
      return;
    }
    setActive(idx);
    listRef.current?.scrollToIndex({ index: idx, animated: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialShortId, params.openedAt]);

  // The screen being left pauses all playback as it goes, so start the opened Short just after that.
  useEffect(() => {
    if (!initialShortId) return;
    userPausedRef.current = false;
    const timer = setTimeout(() => setPausedByNav(false), 300);
    return () => clearTimeout(timer);
  }, [initialShortId, params.openedAt]);

  useEffect(() => {
    return onPauseAllPlayback(() => setPausedByNav(true));
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (shortsLenRef.current === 0) {
        loadShorts();
      }
      // The screen being left pauses everything as it goes, so start playing just after that.
      const resume = () => setPausedByNav(userPausedRef.current);
      const timer = setTimeout(resume, 300);
      const app = AppState.addEventListener('change', (state) => {
        if (state === 'active') setTimeout(resume, 300);
      });
      return () => {
        clearTimeout(timer);
        app.remove();
        setPausedByNav(true);
        pauseAllPlayback();
      };
    }, [loadShorts]),
  );

  const onLayout = (e: LayoutChangeEvent) => setPageH(e.nativeEvent.layout.height);
  const viewCfg = useRef({ itemVisiblePercentThreshold: 75, minimumViewTime: 80 }).current;
  const onViewable = useRef(({ viewableItems }: { viewableItems: { index?: number | null; isViewable: boolean }[] }) => {
    const eligible = viewableItems.filter((v) => v.isViewable && v.index != null);
    if (eligible.length === 0) return;
    const cur = activeRef.current;
    const stillVisible = eligible.some((v) => v.index === cur);
    const chosen = !stillVisible
      ? eligible[0]
      : eligible.length > 1
        ? eligible.find((v) => v.index !== cur) ?? eligible[0]
        : eligible[0];
    if (chosen?.index != null && chosen.index !== cur) {
      setActive(chosen.index);
      userPausedRef.current = false;
      setPausedByNav(false);
    }
  }).current;

  return (
    <View style={styles.root} onLayout={onLayout} {...horizontalPan.panHandlers}>
      <StatusBar barStyle="light-content" />
      {loading ? (
        <ShortsSkeleton />
      ) : loadError ? (
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <LoadError dark error={loadError} onRetry={loadShorts} />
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
            onEndReached={loadMore}
            onEndReachedThreshold={3}
            ListFooterComponent={<LoadMoreFooter dark loading={loadingMore} error={moreError} onRetry={loadMore} />}
            initialNumToRender={1}
            maxToRenderPerBatch={2}
            windowSize={3}
            removeClippedSubviews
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
                onTogglePlay={() => {
                  userPausedRef.current = !pausedByNav;
                  setPausedByNav(!pausedByNav);
                }}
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
  const commentsCount = useAppStore((s) => s.postCommentCounts[item.id]) ?? item.commentsCount;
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
            openComments({ postId: item.id });
          }}
          style={p(366.04, 558, 30.7, 30.7)}
          hitSlop={6}
        >
          <Image source={S.comment} style={styles.fill} />
        </Pressable>
        <Text style={[styles.count, label(363, 588)]}>{commentsOff ? 'Off' : String(commentsCount)}</Text>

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

        {/* Follow 73×27 — hidden when viewing own short or already following */}
        {!isOwnShort && !following ? (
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
            <Image source={S.plus} style={{ position: 'absolute', left: fx(5), top: fx(3), width: fx(20), height: fx(20) }} />
            <Text style={styles.followText}>Follow</Text>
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
  description: string;
  channel: string;
  avatar: string | null;
  isVerified: boolean;
  subscribersCount: number;
  thumbUri: string;
  videoUri?: string;
  aspectRatio: number;
  likesCount: number;
  commentsCount: number;
  repostsCount: number;
  viewerReposted?: boolean;
  sharesCount: number;
  viewsCount: string;
  timeAgo: string;
  topComment?: string;
  durationSeconds?: number | null;
  hashtags: string[];
};

function formatCompactCount(raw: number | string): string {
  const n = typeof raw === 'string' ? Number(raw.replace(/,/g, '')) : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.round(n));
}

function formatVisionTimeAgo(iso?: unknown): string {
  if (!iso || typeof iso !== 'string') return '';
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return tr('{0}m ago', [mins]);
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return tr('{0}h ago', [hrs]);
  const days = Math.floor(hrs / 24);
  if (days < 7) return tr(days === 1 ? '{0} day ago' : '{0} days ago', [days]);
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return tr(weeks === 1 ? '{0} week ago' : '{0} weeks ago', [weeks]);
  const months = Math.floor(days / 30);
  if (months < 12) return tr(months === 1 ? '{0} month ago' : '{0} months ago', [months]);
  const years = Math.floor(days / 365);
  return tr(years === 1 ? '{0} year ago' : '{0} years ago', [years]);
}

function formatDurationLabel(sec?: number | null): string | null {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec <= 0) return null;
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const recordedVisionIds = new Set<string>();

function VisionHeroSection({
  item,
  active,
  muted,
  onToggleMute,
  onComment,
  onRemoved,
}: {
  item: VisionItem;
  active: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onComment: () => void;
  onRemoved: (id: string) => void;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user: currentUser } = useAuth();
  const liked = useAppStore((s) => !!s.likedPostIds[item.id]);
  const storeCount = useAppStore((s) => s.postLikeCounts[item.id]);
  const saved = useAppStore((s) => !!s.savedPostIds[item.id]);
  const reposted = useAppStore((s) => s.repostedPostIds[item.id] ?? Boolean(item.viewerReposted));
  const storeRepostCount = useAppStore((s) => s.postRepostCounts[item.id]);
  const hideLikes = useAppStore((s) => !!s.hiddenLikePostIds[item.id]);
  const hideShares = useAppStore((s) => !!s.hiddenSharePostIds[item.id]);
  const commentsOff = useAppStore((s) => !!s.commentsDisabledPostIds[item.id]);
  const commentsCount = useAppStore((s) => s.postCommentCounts[item.id]) ?? item.commentsCount;
  const likeCount = typeof storeCount === 'number' ? storeCount : item.likesCount;
  const repostsCount = typeof storeRepostCount === 'number' ? storeRepostCount : item.repostsCount;
  const [moreOpen, setMoreOpen] = useState(false);
  const [shareItem, setShareItem] = useState<ShareTargetItem | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [fsCurrentTime, setFsCurrentTime] = useState(0);
  const [fsDuration, setFsDuration] = useState(0);
  const [fsBarWidth, setFsBarWidth] = useState(1);
  const videoRef = useRef<VideoHandle>(null);
  const fsVideoRef = useRef<VideoHandle>(null);
  const { isFollowing, toggleFollow } = useFollowing();
  const visionAuthorId = String(item.authorId || item.channel || '');
  const isOwnVision = Boolean(currentUser?.id && item.authorId && String(currentUser.id) === String(item.authorId));
  const visionFollowing = Boolean(visionAuthorId && isFollowing(visionAuthorId));

  useEffect(() => {
    setUserPaused(false);
    setFinished(false);
    setDescExpanded(false);
    setFullscreen(false);
  }, [item.id]);

  const effectivePlay = active && !userPaused && !finished;

  // A video counts as viewed after 3 seconds of playing, once per app session.
  useEffect(() => {
    if (!effectivePlay || !item.videoUri || recordedVisionIds.has(item.id)) return;
    const timer = setTimeout(() => {
      recordedVisionIds.add(item.id);
      postsApi.recordView(item.id).catch(() => {});
      visionV2Api.saveProgress(item.id, { positionSeconds: 5 }).catch(() => {});
    }, 3000);
    return () => clearTimeout(timer);
  }, [effectivePlay, item.id, item.videoUri]);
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
          setUserPaused((p) => !p);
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

  const metaLine = `${formatCompactCount(item.viewsCount)} views${item.timeAgo ? ` · ${item.timeAgo}` : ''}`;
  const formattedTags = item.hashtags
    .map((t) => (String(t).startsWith('#') ? String(t) : `#${String(t)}`))
    .slice(0, 3);

  return (
    <View style={{ backgroundColor: '#FFFFFF' }}>
      {/* Edge-to-edge 16:9 Hero Video Player */}
      <Pressable
        onPress={handleVideoTap}
        style={{
          width: '100%',
          aspectRatio: 16 / 9,
          backgroundColor: '#0D1117',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {active && !fullscreen && item.videoUri ? (
          <ExpoVideo
            key={item.videoUri}
            ref={videoRef}
            source={{ uri: item.videoUri }}
            poster={item.thumbUri || posterFor(item.videoUri)}
            style={styles.fill}
            resizeMode="cover"
            shouldPlay={effectivePlay && !fullscreen}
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
            contentFit="cover"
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
        ) : !effectivePlay && item.videoUri && active && userPaused ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              width: fx(52),
              height: fx(52),
              borderRadius: fx(26),
              backgroundColor: 'rgba(0,0,0,0.55)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Play size={fx(22)} color="#FFFFFF" fill="#FFFFFF" />
          </View>
        ) : null}

        {/* Bottom-right overlay controls: Mute & Fullscreen */}
        <View style={{ position: 'absolute', right: fx(10), bottom: fx(10), flexDirection: 'row', alignItems: 'center', gap: fx(8) }}>
          <Pressable
            onPress={onToggleMute}
            hitSlop={8}
            accessibilityLabel={muted ? 'Unmute video' : 'Mute video'}
            style={{ width: fx(32), height: fx(32), borderRadius: fx(16), backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}
          >
            {muted ? <VolumeX size={fx(15)} color="#FFFFFF" /> : <Volume2 size={fx(15)} color="#FFFFFF" />}
          </Pressable>
          <Pressable
            onPress={() => setFullscreen(true)}
            hitSlop={8}
            accessibilityLabel="Fullscreen video"
            style={{ width: fx(32), height: fx(32), borderRadius: fx(16), backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}
          >
            <Maximize2 size={fx(14)} color="#FFFFFF" />
          </Pressable>
        </View>
      </Pressable>

      <View style={{ paddingHorizontal: fx(16), paddingTop: fx(14) }}>
      {/* Video Title (only when present; no "INFLIQ Vision" fallback) */}
      {item.title ? (
        <Text style={styles.vTitle} numberOfLines={2}>
          {item.title}
        </Text>
      ) : null}

      {/* Views, time ago & hashtags */}
      <Text style={[styles.vMeta, { marginTop: item.title ? fx(6) : 0 }]}>
        {metaLine}
        {formattedTags.length > 0 ? (
          <Text style={styles.vLink}>{'  ' + formattedTags.join('  ')}</Text>
        ) : null}
      </Text>

      {/* Action Pills: Like, Share, Save, More */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ flexDirection: 'row', alignItems: 'center', gap: fx(8), marginTop: fx(14), paddingRight: fx(8) }}
      >
        <Pressable
          onPress={toggleLike}
          style={[
            styles.vPill,
            {
              flexDirection: 'row',
              alignItems: 'center',
              gap: fx(7),
              paddingHorizontal: fx(16),
              height: fx(38),
              backgroundColor: '#F1F2F4',
            },
          ]}
          accessibilityLabel="Like"
        >
          <Animated.View style={{ transform: [{ scale: likeScale }] }}>
            <Image
              source={S.like}
              tintColor={liked ? '#FF3B5C' : '#101318'}
              style={{ width: fx(18), height: fx(18), tintColor: liked ? '#FF3B5C' : '#101318' }}
              contentFit="contain"
            />
          </Animated.View>
          <Text style={[styles.vPillText, liked && { color: '#FF3B5C' }]}>
            {!hideLikes && likeCount > 0 ? formatCompactCount(likeCount) : 'Like'}
          </Text>
        </Pressable>

          <Pressable
            onPress={() => {
              setShareItem({
                id: item.id,
                title: item.title,
                author: item.channel,
                thumbnail: item.thumbUri ? { uri: item.thumbUri } : undefined,
                contentType: 'vision',
              });
            }}
            style={[styles.vPill, { flexDirection: 'row', alignItems: 'center', gap: fx(7), paddingHorizontal: fx(16), height: fx(38) }]}
            accessibilityLabel="Share"
          >
            <Share2 size={fx(16)} color="#101318" strokeWidth={2} />
            <Text style={styles.vPillText}>Share</Text>
          </Pressable>

          <Pressable
            onPress={toggleSave}
            style={[
              styles.vPill,
              {
                flexDirection: 'row',
                alignItems: 'center',
                gap: fx(7),
                paddingHorizontal: fx(16),
                height: fx(38),
                backgroundColor: saved ? '#F3EEFF' : '#F1F2F4',
              },
            ]}
            accessibilityLabel="Save"
          >
            {saved ? (
              <BookmarkCheck size={fx(16)} color="#5F03FF" strokeWidth={2.2} />
            ) : (
              <Image
                source={V.download}
                tintColor="#101318"
                style={{ width: fx(16), height: fx(16), tintColor: '#101318' }}
                contentFit="contain"
              />
            )}
            <Text style={[styles.vPillText, saved && { color: '#5F03FF' }]}>{saved ? 'Saved' : 'Save'}</Text>
          </Pressable>

          <Pressable
            onPress={() => setMoreOpen(true)}
            style={[styles.vPill, { width: fx(38), height: fx(38), alignItems: 'center', justifyContent: 'center' }]}
            accessibilityLabel="More options"
          >
            <MoreHorizontal size={fx(18)} color="#101318" />
          </Pressable>
        </ScrollView>

        {/* Creator Row */}
        <View style={[styles.vChannel, { flexDirection: 'row', alignItems: 'center', marginTop: fx(14), paddingTop: fx(14), gap: fx(10) }]}>
          <Pressable
            onPress={() => {
              if (visionAuthorId) router.push(`/user/${encodeURIComponent(visionAuthorId)}` as never);
            }}
            style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: fx(10) }}
          >
            <UserAvatar uri={item.avatar} size={fx(40)} />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(5) }}>
                <Text style={styles.vName} numberOfLines={1}>
                  {item.channel}
                </Text>
                {item.isVerified ? <Image source={V.verified} style={{ width: fx(15), height: fx(15) }} /> : null}
              </View>
              <Text style={styles.vSubs}>
                {item.subscribersCount > 0 ? `${formatCompactCount(item.subscribersCount)} subscribers` : 'Vision creator'}
              </Text>
            </View>
          </Pressable>

          {!isOwnVision && visionAuthorId ? (
            <Pressable
              onPress={() =>
                toggleFollow({
                  id: visionAuthorId,
                  name: item.channel,
                  handle: item.channel,
                  about: 'Vision creator',
                  avatar: item.avatar || null,
                })
              }
              style={[
                styles.vSubscribe,
                {
                  paddingHorizontal: fx(18),
                  height: fx(38),
                  backgroundColor: visionFollowing ? '#E5E7EB' : '#5F03FF',
                },
              ]}
            >
              <Text style={[styles.vSubscribeText, visionFollowing && { color: '#101828' }]}>
                {visionFollowing ? 'Subscribed' : 'Subscribe'}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* Description Card */}
        <Pressable
          onPress={() => setDescExpanded((prev) => !prev)}
          style={[styles.vBox, { marginTop: fx(14), padding: fx(14) }]}
        >
          <Text style={styles.vDescHead}>{metaLine}</Text>
          {(item.description || item.title) ? (
            <>
              <Text style={[styles.vDesc, { marginTop: fx(4) }]} numberOfLines={descExpanded ? undefined : 2}>
                {item.description || item.title}
              </Text>
              <Text style={[styles.vDescHead, { marginTop: fx(4) }]}>
                {descExpanded ? 'Show less' : 'more'}
              </Text>
            </>
          ) : null}
        </Pressable>

        {/* Comments Preview Card */}
        <Pressable
          onPress={() => {
            if (commentsOff) {
              showInfliqToast({ title: 'Comments Off', message: 'Commenting is turned off for this video.', kind: 'info' });
              return;
            }
            onComment();
          }}
          style={[styles.vBox, { marginTop: fx(10), padding: fx(14) }]}
        >
          <Text style={[styles.vMeta, { color: '#62676E' }]}>
            Comments {commentsOff ? 'Off' : formatCompactCount(commentsCount)}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: fx(6), gap: fx(8) }}>
            <Text style={[styles.vSmall, { flex: 1, fontSize: fx(13) }]} numberOfLines={1}>
              {commentsOff
                ? 'Comments are turned off'
                : item.topComment
                  ? `"${item.topComment}"`
                  : 'Tap to view or add a comment'}
            </Text>
            <ChevronRight size={fx(16)} color="#62676E" />
          </View>
        </Pressable>
      </View>

      <Modal
        visible={fullscreen}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setFullscreen(false)}
      >
        <View style={{ flex: 1, backgroundColor: '#000000' }}>
          <Pressable
            onPress={handleVideoTap}
            style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}
          >
            {item.videoUri ? (
              <ExpoVideo
                key={`fs-${item.videoUri}`}
                ref={fsVideoRef}
                source={{ uri: item.videoUri }}
                poster={item.thumbUri || posterFor(item.videoUri)}
                style={StyleSheet.absoluteFill}
                resizeMode="contain"
                shouldPlay={fullscreen && effectivePlay}
                isLooping={false}
                isMuted={muted}
                onTimeUpdate={({ currentTime, duration }) => {
                  setFsCurrentTime(currentTime);
                  if (duration > 0) setFsDuration(duration);
                }}
                onPlaybackStatusUpdate={(st) => {
                  if (st.didJustFinish) setFinished(true);
                }}
              />
            ) : (item.thumbUri || posterFor(item.videoUri)) ? (
              <Image
                source={{ uri: item.thumbUri || posterFor(item.videoUri) }}
                style={StyleSheet.absoluteFill}
                contentFit="contain"
              />
            ) : null}

            <FingerHeartBurst triggerKey={burstKey} size={fx(90)} />

            {finished && item.videoUri ? (
              <Pressable
                onPress={() => {
                  setFinished(false);
                  setUserPaused(false);
                  fsVideoRef.current?.replayAsync().catch(() => {});
                }}
                style={{
                  position: 'absolute',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: fx(6),
                  backgroundColor: 'rgba(0,0,0,0.72)',
                  paddingHorizontal: fx(18),
                  paddingVertical: fx(10),
                  borderRadius: fx(24),
                }}
              >
                <RotateCcw size={fx(18)} color="#FFFFFF" />
                <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(14), color: '#FFFFFF' }}>Replay</Text>
              </Pressable>
            ) : !effectivePlay && item.videoUri && userPaused ? (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  width: fx(60),
                  height: fx(60),
                  borderRadius: fx(30),
                  backgroundColor: 'rgba(0,0,0,0.55)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Play size={fx(26)} color="#FFFFFF" fill="#FFFFFF" />
              </View>
            ) : null}
          </Pressable>

          {/* Bottom Clean Player Controls (Progress Scrubber + Play/Pause, Volume, Minimize) */}
          <View
            style={{
              position: 'absolute',
              left: fx(16),
              right: fx(16),
              bottom: Math.max(insets.bottom, fx(16)) + fx(10),
            }}
          >
            {/* Red Progress Scrubber */}
            <Pressable
              onLayout={(e) => setFsBarWidth(Math.max(1, e.nativeEvent.layout.width))}
              onPress={(e) => {
                const dur = fsDuration || item.durationSeconds || 0;
                if (dur > 0 && fsBarWidth > 0) {
                  const ratio = Math.max(0, Math.min(1, e.nativeEvent.locationX / fsBarWidth));
                  const target = ratio * dur;
                  setFsCurrentTime(target);
                  fsVideoRef.current?.seekAsync(target).catch(() => {});
                }
              }}
              hitSlop={{ top: 12, bottom: 12 }}
              style={{ height: fx(20), justifyContent: 'center' }}
            >
              <View style={{ height: fx(3), borderRadius: fx(2), backgroundColor: 'rgba(255,255,255,0.28)', overflow: 'visible', justifyContent: 'center' }}>
                {(() => {
                  const dur = fsDuration || item.durationSeconds || 0;
                  const pct = dur > 0 ? Math.max(0, Math.min(100, (fsCurrentTime / dur) * 100)) : 0;
                  return (
                    <>
                      <View style={{ width: `${pct}%`, height: fx(3), borderRadius: fx(2), backgroundColor: '#FF0033' }} />
                      <View
                        style={{
                          position: 'absolute',
                          left: `${pct}%`,
                          marginLeft: -fx(6),
                          width: fx(12),
                          height: fx(12),
                          borderRadius: fx(6),
                          backgroundColor: '#FF0033',
                        }}
                      />
                    </>
                  );
                })()}
              </View>
            </Pressable>

            {/* Controls Row */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: fx(10),
                paddingHorizontal: fx(4),
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(18) }}>
                <Pressable
                  onPress={() => {
                    if (finished) {
                      setFinished(false);
                      setUserPaused(false);
                      fsVideoRef.current?.replayAsync().catch(() => {});
                    } else {
                      setUserPaused((p) => !p);
                    }
                  }}
                  hitSlop={10}
                  accessibilityLabel={effectivePlay ? 'Pause' : 'Play'}
                >
                  {effectivePlay ? (
                    <Pause size={fx(22)} color="#FFFFFF" fill="#FFFFFF" />
                  ) : (
                    <Play size={fx(22)} color="#FFFFFF" fill="#FFFFFF" />
                  )}
                </Pressable>

                <Pressable
                  onPress={onToggleMute}
                  hitSlop={10}
                  accessibilityLabel={muted ? 'Unmute' : 'Mute'}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: fx(10) }}
                >
                  {muted ? <VolumeX size={fx(22)} color="#FFFFFF" /> : <Volume2 size={fx(22)} color="#FFFFFF" />}
                  <View style={{ width: fx(54), height: fx(3), borderRadius: fx(2), backgroundColor: 'rgba(255,255,255,0.35)', justifyContent: 'center' }}>
                    <View style={{ width: muted ? '0%' : '100%', height: fx(3), borderRadius: fx(2), backgroundColor: '#FFFFFF' }} />
                    <View
                      style={{
                        position: 'absolute',
                        left: muted ? 0 : fx(44),
                        width: fx(11),
                        height: fx(11),
                        borderRadius: fx(5.5),
                        backgroundColor: '#FFFFFF',
                      }}
                    />
                  </View>
                </Pressable>
              </View>

              <Pressable
                onPress={() => setFullscreen(false)}
                hitSlop={12}
                accessibilityLabel="Exit fullscreen"
              >
                <Minimize2 size={fx(22)} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <ShareToFriendsModal visible={!!shareItem} item={shareItem} onClose={() => setShareItem(null)} />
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
        isOwner={isOwnVision}
        onClose={() => setMoreOpen(false)}
        onDeleted={onRemoved}
        onArchived={onRemoved}
      />
    </View>
  );
}

const isPrivateError = (err: any) => err?.code === 'PRIVATE_ACCOUNT' || err?.code === 'PRIVATE_COMMUNITY';

/** A server row as a Vision item. Also puts the viewer's like, save and post settings in the store. */
function toVisionItem(v: any): VisionItem {
  const med = Array.isArray(v.media) ? v.media[0] : null;
  const vUrl = pickVideoUrl(med, v.playback, v.playbackUrl || v.videoUrl);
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
    title: String(v.title || v.caption || '').trim(),
    description: String(v.description || v.caption || v.title || '').trim(),
    channel: String(v.author?.name || v.author?.username || 'Creator'),
    avatar: v.author?.avatar ? String(v.author.avatar) : null,
    isVerified: Boolean(
      v.author?.isVerified ?? v.author?.is_verified ?? v.author?.verified ?? v.author?.membershipTier,
    ),
    subscribersCount: Number(
      v.author?.followersCount ?? v.author?.followers_count ?? v.author?.subscribersCount ?? 0,
    ),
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
    timeAgo: formatVisionTimeAgo(v.created_at ?? v.createdAt),
    topComment: String(
      v.topComment?.text ?? v.top_comment?.text ?? v.latestComment?.text ?? '',
    ).trim(),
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
}

function VisionView({
  onShorts,
  initialVisionId,
  openedAt,
}: {
  onShorts: () => void;
  initialVisionId?: string;
  /** Changes each time a video is opened from elsewhere, so the same one can be opened twice. */
  openedAt?: string;
}) {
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
  const [topCommentText, setTopCommentText] = useState<string>('');
  const [muted, setMuted] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const settle = useSettle(refreshing);
  const [loadError, setLoadError] = useState<unknown>(null);
  const hasLoadedRef = useRef(false);
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const appliedInitialVisionRef = useRef<string | null>(null);
  const [resolvingInitial, setResolvingInitial] = useState(Boolean(initialVisionId));
  const openedItemRef = useRef<VisionItem | null>(null);
  const openIdRef = useRef(0);
  const [openError, setOpenError] = useState<any>(null);
  const [openTry, setOpenTry] = useState(0);

  useEffect(() => {
    appliedInitialVisionRef.current = null;
    openIdRef.current += 1;
    setOpenError(null);
    if (initialVisionId) {
      setResolvingInitial(true);
    } else {
      setResolvingInitial(false);
    }
  }, [initialVisionId, openedAt, openTry]);

  useEffect(() => {
    if (!initialVisionId || appliedInitialVisionRef.current === initialVisionId) return;
    if (videos.some((v) => v.id === initialVisionId)) {
      appliedInitialVisionRef.current = initialVisionId;
      setActiveVideoId(initialVisionId);
      setResolvingInitial(false);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      return;
    }
    if (!loading && hasLoadedRef.current) {
      appliedInitialVisionRef.current = initialVisionId;
      const openId = openIdRef.current;
      (async () => {
        let failure: any = null;
        const note = (err: any) => {
          if (!failure || isPrivateError(err)) failure = err;
          return null;
        };
        const vRes: any = await visionV2Api.getById(initialVisionId).catch(note);
        let v = vRes?.video ?? vRes?.post ?? (vRes?.id ? vRes : null);
        if (!v?.id) {
          const pRes: any = await postsV2Api.getById(initialVisionId).catch(note);
          v = pRes?.post ?? pRes?.video ?? (pRes?.id ? pRes : null);
        }
        if (openId !== openIdRef.current) return;
        if (v?.id) {
          const item = toVisionItem(v);
          openedItemRef.current = item;
          setVideos((prev) => (prev.some((x) => x.id === item.id) ? prev : [item, ...prev]));
          setActiveVideoId(item.id);
          scrollRef.current?.scrollTo({ y: 0, animated: false });
        } else {
          setOpenError(failure ?? new Error('This video is not available.'));
        }
        setResolvingInitial(false);
      })();
    }
  }, [initialVisionId, openedAt, openTry, videos, loading]);

  useEffect(() => {
    if (resolvingInitial) return;
    if (videos.length === 0) {
      if (activeVideoId !== null) setActiveVideoId(null);
      return;
    }
    if (!activeVideoId || !videos.some((v) => v.id === activeVideoId)) {
      setActiveVideoId(videos[0].id);
    }
  }, [videos, activeVideoId, resolvingInitial]);

  const activeVideo = useMemo(
    () => videos.find((v) => v.id === activeVideoId) || videos[0] || null,
    [videos, activeVideoId],
  );

  const moreLikeThis = useMemo(
    () => (activeVideo ? videos.filter((v) => v.id !== activeVideo.id) : []),
    [videos, activeVideo],
  );

  useEffect(() => {
    if (!activeVideo?.id) {
      setTopCommentText('');
      return;
    }
    if (activeVideo.topComment) {
      setTopCommentText(activeVideo.topComment);
      return;
    }
    let cancelled = false;
    setTopCommentText('');
    engagementV2Api
      .getComments(activeVideo.id)
      .then((res: any) => {
        if (cancelled) return;
        const list: any[] = Array.isArray(res?.comments)
          ? res.comments
          : Array.isArray(res?.data)
            ? res.data
            : Array.isArray(res)
              ? res
              : [];
        const firstText = String(list[0]?.content ?? list[0]?.text ?? list[0]?.body ?? '').trim();
        if (firstText) setTopCommentText(firstText);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeVideo?.id, activeVideo?.topComment]);

  const loadVisionFeed = useCallback(async (isRefresh = false, silent = false) => {
    if (isRefresh) setRefreshing(true);
    else if (!silent) setLoading(true);
    try {
      const { soft, throwIfEmpty } = trackFailures();
      const [res, listRes, vRes, cwRes]: any = await Promise.all([
        soft(feedV2Api.vision()),
        soft(postsV2Api.list({ type: 'vision' })),
        soft(visionV2Api.list({ limit: 20 })),
        soft(visionV2Api.continueWatching()),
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
      throwIfEmpty(deduped.size === 0);
      setLoadError(null);
      const mapped: VisionItem[] = Array.from(deduped.values()).map(toVisionItem);
      // A video opened by id may not be in the lists: keep it while it is the one on screen.
      const opened = openedItemRef.current;
      setVideos(opened && !mapped.some((m) => m.id === opened.id) ? [opened, ...mapped] : mapped);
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
    } catch (err: unknown) {
      setLoadError(err);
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
  const backLockRef = useRef(false);
  const goHomeFromVision = useCallback(() => {
    if (backLockRef.current) return;
    backLockRef.current = true;
    setTimeout(() => {
      backLockRef.current = false;
    }, 450);
    pauseAllPlayback();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.navigate('/(tabs)/explore-screen' as never);
    }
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

  const privateAuthorId = String(openError?.author?.id ?? openError?.details?.author?.id ?? '');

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
        <Pressable
          onPress={goHomeFromVision}
          hitSlop={12}
          accessibilityLabel="Back"
          style={{ position: 'absolute', left: fx(14), top: topOffset + fx(2), width: fx(34), height: fx(34), alignItems: 'center', justifyContent: 'center' }}
        >
          <ChevronLeft size={fx(26)} color="#0D1117" />
        </Pressable>
        <Pressable onPress={onShorts} hitSlop={10} style={styles.vTabBtn}>
          <Text style={[styles.topTitleText, { color: 'rgba(9,17,25,0.45)' }]}>Shorts</Text>
        </Pressable>
        <View style={styles.vTabBtn}>
          <Text style={[styles.topTitleText, { color: '#0D1117' }]}>Vision</Text>
        </View>
      </View>

      {(loading && videos.length === 0) || (resolvingInitial && !loadError) ? (
        <View style={{ paddingVertical: fx(80), alignItems: 'center' }}>
          <ActivityIndicator size="small" color="#5F03FF" />
        </View>
      ) : openError ? (
        isPrivateError(openError) ? (
          <View style={{ paddingVertical: fx(80), paddingHorizontal: fx(28), alignItems: 'center', gap: fx(14) }}>
            <Text style={[styles.vTitle, { textAlign: 'center' }]}>
              {openError.code === 'PRIVATE_COMMUNITY' ? 'Join this community to see this video' : 'This account is private'}
            </Text>
            {privateAuthorId ? (
              <Pressable
                onPress={() => router.push(`/user/${encodeURIComponent(privateAuthorId)}` as never)}
                style={[styles.vSubscribe, { paddingHorizontal: fx(18), height: fx(38), backgroundColor: '#5F03FF' }]}
              >
                <Text style={styles.vSubscribeText}>View profile</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <LoadError error={openError} onRetry={() => setOpenTry((n) => n + 1)} />
        )
      ) : !activeVideo && loadError ? (
        <LoadError error={loadError} onRetry={() => loadVisionFeed()} />
      ) : !activeVideo ? (
        <View style={{ paddingVertical: fx(80), alignItems: 'center' }}>
          <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(14), color: '#667085' }}>
            No Vision videos available yet.
          </Text>
        </View>
      ) : (
        <Animated.View style={[{ flex: 1 }, settle]}>
        <RefreshShine active={refreshing} />
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadVisionFeed(true)} tintColor="#5F03FF" />}
          contentContainerStyle={{ paddingBottom: tabBarH + fx(90) }}
        >
          <VisionHeroSection
            key={activeVideo.id}
            item={{ ...activeVideo, topComment: topCommentText || activeVideo.topComment }}
            active={isFocused}
            muted={muted}
            onToggleMute={() => setMuted((m) => !m)}
            onComment={() => openComments({ postId: activeVideo.id })}
            onRemoved={(removedId) => {
              if (openedItemRef.current?.id === removedId) openedItemRef.current = null;
              setVideos((prev) => prev.filter((v) => v.id !== removedId));
            }}
          />

          {moreLikeThis.length > 0 ? (
            <View style={{ paddingHorizontal: fx(16), marginTop: fx(20) }}>
              <Text style={[styles.vMoreTitle, { marginBottom: fx(12) }]}>More like this</Text>
              {moreLikeThis.map((item) => {
                const dur = formatDurationLabel(item.durationSeconds);
                const itemThumb = item.thumbUri || posterFor(item.videoUri);
                const itemMeta = `${formatCompactCount(item.viewsCount)} views${item.timeAgo ? ` · ${item.timeAgo}` : ''}`;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      setActiveVideoId(item.id);
                      scrollRef.current?.scrollTo({ y: 0, animated: true });
                    }}
                    style={[
                      styles.vCard,
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        padding: fx(10),
                        marginBottom: fx(12),
                        gap: fx(12),
                      },
                    ]}
                  >
                    <View style={[styles.vThumb, { width: fx(124), height: fx(74), backgroundColor: '#0D1117' }]}>
                      {itemThumb ? (
                        <Image source={{ uri: itemThumb }} style={styles.fill} contentFit="cover" />
                      ) : null}
                      {dur ? (
                        <View
                          style={{
                            position: 'absolute',
                            right: fx(5),
                            bottom: fx(5),
                            paddingHorizontal: fx(6),
                            paddingVertical: fx(2),
                            borderRadius: fx(4),
                            backgroundColor: 'rgba(0,0,0,0.78)',
                          }}
                        >
                          <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(10), color: '#FFFFFF' }}>
                            {dur}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={{ flex: 1, gap: fx(4) }}>
                      {item.title ? (
                        <Text style={styles.vMoreCardTitle} numberOfLines={2}>
                          {item.title}
                        </Text>
                      ) : null}
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(6), marginTop: fx(2) }}>
                        <UserAvatar uri={item.avatar} size={fx(22)} />
                        <Text style={[styles.vChannelName, { flex: 1 }]} numberOfLines={1}>
                          {item.channel}
                        </Text>
                      </View>
                      <Text style={styles.vMoreMeta} numberOfLines={1}>
                        {itemMeta}
                      </Text>
                    </View>

                    <PlayCircle size={fx(24)} color="#101318" strokeWidth={1.6} />
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </ScrollView>
        </Animated.View>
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
