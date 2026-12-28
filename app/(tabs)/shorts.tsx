import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  LayoutChangeEvent,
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
import { ChevronLeft, Volume2, VolumeX } from 'lucide-react-native';
import { Video as ExpoVideo } from '../../components/media/ExpoVideo';
import { FingerHeartBurst } from '../../components/ui/FingerHeartBurst';
import { PostOptionsSheet } from '../../components/ui/PostOptionsSheet';
import { ShareToFriendsModal, type ShareTargetItem } from '../../components/ui/ShareToFriendsModal';
import { useTabBarHeight } from '../../components/ui/InfliqTabBar';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { useAuth } from '../../hooks/useAuth';
import { useFollowing } from '../../hooks/useFollowing';
import { engagementV2Api, feedV2Api, postsV2Api } from '../../services/infliqApi';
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
  commentsCount: number;
  sharesCount: number;
};

/** Top of the overlay block in Figma; it is anchored to the tab bar (Figma y 832). */
const OV_TOP = 500;
const TAB_TOP = 832;
const STATUS_H = 44;

export default function VideosScreen() {
  const [mode, setMode] = useState<'shorts' | 'vision'>('shorts');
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
  const [shorts, setShorts] = useState<Short[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const topOffset = Math.max(insets.top, fx(STATUS_H)) - fx(STATUS_H);

  const loadShorts = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res: any = filterAuthorId
        ? await postsV2Api.list({ type: 'short', authorId: filterAuthorId })
        : await feedV2Api.shorts();
      const rawAll: any[] = Array.isArray(res?.shorts)
        ? res.shorts
        : Array.isArray(res?.posts)
          ? res.posts
          : Array.isArray(res?.data)
            ? res.data
            : Array.isArray(res)
              ? res
              : [];
      const raw = filterAuthorId
        ? rawAll.filter((s) => String(s?.author?.id || s?.author_id || '') === filterAuthorId)
        : rawAll;
      const mapped: Short[] = raw.map((s) => {
        const m = s?.media?.[0];
        const isVideo = m?.kind === 'video' || (m?.mime_type || '').startsWith('video/') || !!m?.hls_url;
        const uri = m?.cdn_url || m?.url || m?.hls_url;
        const thumb = m?.thumbnail_url || m?.cdn_url || m?.url;
        const firstTag = Array.isArray(s.hashtags) && s.hashtags[0] ? String(s.hashtags[0]) : '#Shorts';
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
          likesCount: Number(s.likes_count ?? 0),
          commentsCount: Number(s.comments_count ?? 0),
          sharesCount: Number(s.shares_count ?? 0),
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
    loadShorts();
  }, [loadShorts]);

  const onLayout = (e: LayoutChangeEvent) => setPageH(e.nativeEvent.layout.height);
  const viewCfg = useRef({ itemVisiblePercentThreshold: 60 }).current;
  const onViewable = useRef(({ viewableItems }: { viewableItems: { index?: number | null; isViewable: boolean }[] }) => {
    if (viewableItems[0]?.index != null) setActive(viewableItems[0].index);
  }).current;

  return (
    <View style={styles.root} onLayout={onLayout}>
      <StatusBar barStyle="light-content" />
      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="small" color="#FFFFFF" />
        </View>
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
            onViewableItemsChanged={onViewable}
            viewabilityConfig={viewCfg}
            renderItem={({ item, index }) => (
              <ShortItem
                item={item}
                height={pageH}
                active={index === active}
                onDeleted={(deletedId) => setShorts((prev) => prev.filter((s) => s.id !== deletedId))}
              />
            )}
          />
        )
      )}

      {/* Shorts | Vision — Figma x123 / x218, y47, DM Sans SemiBold 25 */}
      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { top: topOffset }]}>
        {filterAuthorId ? (
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/shorts' as never))}
            hitSlop={10}
            accessibilityLabel="Back from profile shorts"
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
  onDeleted,
}: {
  item: Short;
  height: number;
  active: boolean;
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
  const [liked, setLiked] = useState(false);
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

  const handleVideoPress = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      lastTapRef.current = 0;
      setBurstKey((k) => k + 1);
      if (!liked) {
        setLiked(true);
        engagementV2Api.likePost(item.id).catch(() => {});
      }
    } else {
      lastTapRef.current = now;
    }
  };
  const { isFollowing, toggleFollow } = useFollowing();
  const shortAuthorId = item.authorId || item.authorUsername;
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
          shouldPlay
          isLooping
          isMuted={muted}
          volume={1.0}
        />
      ) : item.posterUri ? (
        <Image source={{ uri: item.posterUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : null}

      {/* Double-tap anywhere on the Short to like */}
      <Pressable onPress={handleVideoPress} style={StyleSheet.absoluteFill} />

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
          onPress={() => {
            const next = !liked;
            setLiked(next);
            if (next) engagementV2Api.likePost(item.id).catch(() => {});
            else engagementV2Api.unlikePost(item.id).catch(() => {});
          }}
          style={p(363, 504, 36.77, 42.04)}
          hitSlop={6}
        >
          <Image source={S.like} style={{ width: '100%', height: '100%', tintColor: liked ? '#FF3B5C' : undefined }} />
        </Pressable>
        <Text style={[styles.count, label(363, 538.1), { textAlign: 'left', color: liked ? '#FF3B5C' : '#FFFFFF' }]}>
          {String(item.likesCount + (liked ? 1 : 0))}
        </Text>

        {/* Comment */}
        <Pressable
          onPress={() => router.push(`/comments?postId=${encodeURIComponent(item.id)}` as never)}
          style={p(366.04, 582, 30.7, 30.7)}
          hitSlop={6}
        >
          <Image source={S.comment} style={styles.fill} />
        </Pressable>
        <Text style={[styles.count, label(363, 609.1)]}>{String(item.commentsCount)}</Text>

        {/* Repost */}
        <Pressable style={p(366.75, 651.75, 29.5, 28.5)} hitSlop={6}>
          <Image source={S.repost} style={styles.fill} />
        </Pressable>
        <Text style={[styles.count, label(363, 679.1)]}>0</Text>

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
          style={p(366, 723, 31, 24)}
          hitSlop={6}
        >
          <Image source={S.share} style={styles.fill} />
        </Pressable>
        <Text style={[styles.count, label(363, 748.1)]}>{String(item.sharesCount)}</Text>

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

        {/* Follow 73×27 */}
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
          likesCount: item.likesCount,
          commentsCount: item.commentsCount,
          sharesCount: item.sharesCount,
        }}
        isOwner={Boolean(currentUser?.id && shortAuthorId === currentUser.id)}
        autoScroll={autoScroll}
        onToggleAutoScroll={setAutoScroll}
        onClose={() => setMoreOpen(false)}
        onDeleted={onDeleted}
      />
    </View>
  );
}

/* ─────────────────────────────── Vision ─────────────────────────────── */

type VisionItem = {
  id: string;
  title: string;
  channel: string;
  avatar: string | null;
  isVerified: boolean;
  thumbUri: string;
  viewsCount: string;
  hashtags: string[];
};

function VisionView({ onShorts }: { onShorts: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBarH = useTabBarHeight();
  const [videos, setVideos] = useState<VisionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [liked, setLiked] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [shareItem, setShareItem] = useState<ShareTargetItem | null>(null);
  const lastTapRef = useRef(0);

  useEffect(() => {
    let mounted = true;
    feedV2Api
      .vision()
      .then((res: any) => {
        if (!mounted) return;
        const raw: any[] = Array.isArray(res?.videos) ? res.videos : [];
        const mapped: VisionItem[] = raw.map((v) => ({
          id: String(v.id),
          title: String(v.caption || v.title || 'INFLIQ Vision'),
          channel: String(v.author?.name || v.author?.username || 'Creator'),
          avatar: v.author?.avatar ? String(v.author.avatar) : null,
          isVerified: Boolean(v.author?.isVerified),
          thumbUri: String(v.media?.[0]?.thumbnail_url || v.media?.[0]?.cdn_url || ''),
          viewsCount: String(v.views_count ?? '0'),
          hashtags: Array.isArray(v.hashtags) ? v.hashtags : [],
        }));
        setVideos(mapped);
        if (mapped[0]?.id) postsV2Api.incrementView(mapped[0].id).catch(() => {});
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const hero = videos[0];
  const suggested = videos.slice(1);

  const handleVideoPress = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      lastTapRef.current = 0;
      setBurstKey((k) => k + 1);
      if (!liked && hero?.id) {
        setLiked(true);
        engagementV2Api.likePost(hero.id).catch(() => {});
      }
    } else {
      lastTapRef.current = now;
    }
  };
  const [saved, setSaved] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const topOffset = Math.max(insets.top, fx(STATUS_H));
  const open = useCallback((id: string) => router.push(`/vision/${id}` as never), [router]);

  const abs = (x: number, y: number, w?: number, h?: number) => ({
    position: 'absolute' as const,
    left: fx(x),
    top: fx(y),
    ...(w != null ? { width: fx(w) } : null),
    ...(h != null ? { height: fx(h) } : null),
  });

  const pill = (x: number, w: number, icon: number | null, text: string, cx: number, onPress?: () => void) => (
    <Pressable onPress={onPress} style={[abs(x, 16, w, 38), styles.vPill]}>
      {icon != null && <Image source={icon} style={abs(15, 9.5, 19, 19)} />}
      <Text style={[styles.vPillText, { position: 'absolute', left: fx(cx - 40), width: fx(80), top: fx(9) }]}>{text}</Text>
    </Pressable>
  );

  return (
    <View style={styles.vRoot}>
      <StatusBar barStyle="dark-content" />

      {/* TabHeader: white, Figma height 104 (pt 44), items centred in 402px */}
      <View style={[styles.vHeader, { height: topOffset + fx(60), paddingTop: topOffset }]}>
        <Pressable onPress={onShorts} hitSlop={10} style={styles.vTabBtn}>
          <Text style={[styles.topTitleText, { color: 'rgba(9,17,25,0.45)' }]}>Shorts</Text>
        </Pressable>
        <View style={styles.vTabBtn}>
          <Text style={[styles.topTitleText, { color: '#0D1117' }]}>Vision</Text>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ height: fx(720 + Math.max(1, suggested.length) * 122) + tabBarH + fx(16) }}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={{ paddingVertical: fx(80), alignItems: 'center' }}>
            <ActivityIndicator size="small" color="#5F03FF" />
          </View>
        ) : !hero ? (
          <View style={{ paddingVertical: fx(80), alignItems: 'center' }}>
            <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(14), color: '#667085' }}>
              No Vision videos available yet.
            </Text>
          </View>
        ) : (
          <>
            <Pressable onPress={() => open(hero.id)} style={abs(0, 0, 432, 243)}>
              {hero.thumbUri ? (
                <Image source={{ uri: hero.thumbUri }} style={styles.fill} contentFit="cover" />
              ) : null}
            </Pressable>

            <View style={abs(0, 243, 430, 415.594)}>
              <Text style={[styles.vTitle, abs(16, 17, 370)]} numberOfLines={2}>{hero.title}</Text>

              <Text style={[styles.vMeta, abs(16, 76.5)]}>
                {hero.viewsCount} views
              </Text>

              {/* Video actions */}
              <View style={abs(16, 94, 398, 70)}>
                {pill(0, 84, V.heart, liked ? 'Liked' : 'Like', 54.5, () => {
                  const next = !liked;
                  setLiked(next);
                  if (next) engagementV2Api.likePost(hero.id).catch(() => {});
                  else engagementV2Api.unlikePost(hero.id).catch(() => {});
                })}
                {pill(92, 91, V.share, 'Share', 58, () => {
                  engagementV2Api.sharePost(hero.id, 'in_app').catch(() => {});
                  Share.share({ message: `${hero.title} — on INFLIQ Vision` });
                })}
                {pill(191, 85, V.download, saved ? 'Saved' : 'Save', 55, () => {
                  const next = !saved;
                  setSaved(next);
                  if (next) engagementV2Api.savePost(hero.id).catch(() => {});
                  else engagementV2Api.unsavePost(hero.id).catch(() => {});
                })}
                {pill(284, 45, null, '•••', 22.5)}
              </View>

              {/* Channel row */}
              <View style={[abs(16, 164, 398, 74), styles.vChannel]}>
                <View style={abs(0, 14, 45, 45)}>
                  <UserAvatar uri={hero.avatar} size={fx(45)} />
                </View>
                <Text style={[styles.vName, abs(55, 15.5)]}>{hero.channel}</Text>
                {hero.isVerified ? <Image source={V.verified} style={abs(155, 19.19, 14.43, 15.63)} /> : null}
                <Text style={[styles.vSubs, abs(55, 40.25)]}>INFLIQ Vision</Text>
                <Pressable
                  onPress={() => setSubscribed((v) => !v)}
                  style={[abs(303, 17.5, 95, 38), styles.vSubscribe, subscribed && { backgroundColor: '#F0F1F3' }]}
                >
                  <Text style={[styles.vSubscribeText, subscribed && { color: '#101318' }]}>
                    {subscribed ? 'Subscribed' : 'Subscribe'}
                  </Text>
                </Pressable>
              </View>

              {/* Description */}
              <Pressable style={[abs(16, 238, 398, 98.594), styles.vBox]}>
                <Text style={[styles.vDescHead, abs(13, 13)]}>{hero.viewsCount} views</Text>
                <Text style={[styles.vDesc, abs(13, 33.4, 344)]} numberOfLines={2}>
                  {hero.title}
                </Text>
              </Pressable>

              {/* Comments preview */}
              <Pressable
                onPress={() => router.push(`/comments?postId=${encodeURIComponent(hero.id)}` as never)}
                style={[abs(16, 348.59, 392, 67), styles.vBox]}
              >
                <Text style={[styles.vSmall, { color: '#656B72' }, abs(13, 13)]}>Comments</Text>
                <Text style={[styles.vSmall, abs(13, 36)]}>Tap to view or add a comment</Text>
                <Text style={[styles.vSmall, abs(352.7, 36)]}>›</Text>
              </Pressable>
            </View>

            {suggested.length > 0 ? (
              <Text style={[styles.vMoreTitle, abs(0, 682.59)]}>{'    More like this'}</Text>
            ) : null}

            {/* Suggested live Vision videos */}
            {suggested.map((s, i) => (
              <Pressable key={s.id} onPress={() => open(s.id)} style={[abs(16, 720 + i * 122, 398, 110), styles.vCard]}>
                <View style={[abs(10, 19, 120, 68), styles.vThumb]}>
                  {s.thumbUri ? <Image source={{ uri: s.thumbUri }} style={styles.fill} contentFit="cover" /> : null}
                  <View style={[styles.vDur, { width: fx(42) }]}>
                    <Text style={styles.vDurText}>Vision</Text>
                  </View>
                </View>
                <View style={abs(142, 10, 238, 86)}>
                  <Text numberOfLines={2} style={[styles.vCardTitle, abs(0, 0, 238)]}>{s.title}</Text>
                  <View style={abs(0, 46, 40, 40)}>
                    <UserAvatar uri={s.avatar} size={fx(40)} />
                  </View>
                  <Text numberOfLines={1} style={[styles.vChannelName, abs(48, 49, 190)]}>{s.channel}</Text>
                  <Text style={[styles.vCardMeta, abs(48, 67, 190)]}>{s.viewsCount} views</Text>
                </View>
                <Image source={V.play} style={abs(362, 41, 24, 24)} />
              </Pressable>
            ))}
          </>
        )}
      </ScrollView>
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
