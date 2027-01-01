import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { Video as ExpoVideo } from '../media/ExpoVideo';
import { pauseAllPlayback } from '../../services/media/playbackManager';
import {
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  Heart,
  MoreHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react-native';

const FEED_ICONS = {
  like: require('../../assets/figma/feed/like.svg'),
  comment: require('../../assets/figma/feed/comment.svg'),
  repost: require('../../assets/figma/feed/repost.svg'),
  share: require('../../assets/figma/feed/share.svg'),
};
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { engagementV2Api } from '../../services/infliqApi';
import { realtime } from '../../services/realtimeClient';
import { appStore, useAppStore } from '../../store';
import { fx, infliqFonts } from '../../theme';
import { PostSocialFooter } from '../feed/PostSocialFooter';
import { FingerHeartBurst } from '../ui/FingerHeartBurst';
import { showInfliqToast } from '../ui/InfliqToast';
import { PostOptionsSheet, type PostOptionsTarget } from '../ui/PostOptionsSheet';
import { ShareToFriendsModal, type ShareTargetItem } from '../ui/ShareToFriendsModal';
import { UserAvatar } from '../ui/UserAvatar';

export interface ProfileFeedPost {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string | null;
  imageUrl: string | null;
  videoUrl?: string;
  isVideo?: boolean;
  type?: string;
  isVision?: boolean;
  isShort?: boolean;
  caption: string;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  createdAt?: string;
  isSaved?: boolean;
}

interface Props {
  visible: boolean;
  title?: string;
  posts: ProfileFeedPost[];
  initialIndex: number;
  currentUserId?: string;
  onClose: () => void;
  onDeleted?: (id: string) => void;
  /** Called near the end of the list, to load older posts. */
  onEndReached?: () => void;
  onToggleSave?: (id: string, saved: boolean) => void;
  onToggleRepost?: (id: string, reposted: boolean) => void;
  autoOpenComments?: boolean;
  highlightCommentId?: string | null;
}

export function ProfilePostsFeedModal({
  visible,
  title = 'Posts',
  posts,
  initialIndex,
  currentUserId,
  onClose,
  onDeleted,
  onEndReached,
  onToggleSave,
  onToggleRepost,
  autoOpenComments = false,
  highlightCommentId = null,
}: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const listRef = useRef<FlatList<ProfileFeedPost>>(null);
  const [shareItem, setShareItem] = useState<ShareTargetItem | null>(null);
  const [moreItem, setMoreItem] = useState<PostOptionsTarget | null>(null);
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const activePostIdRef = useRef<string | null>(null);
  activePostIdRef.current = activePostId;
  const [muted, setMuted] = useState(false);
  const [isFocused, setIsFocused] = useState(true);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [metricsMap, setMetricsMap] = useState<Record<string, { likesCount?: number; commentsCount?: number; sharesCount?: number }>>({});

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => {
        setIsFocused(false);
        pauseAllPlayback();
      };
    }, []),
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const nextActive = state === 'active';
      setAppActive(nextActive);
      if (!nextActive) pauseAllPlayback();
    });
    return () => sub.remove();
  }, []);

  const isOverlayOpen = Boolean(shareItem || moreItem);
  useEffect(() => {
    if (!visible || isOverlayOpen || !isFocused || !appActive) {
      pauseAllPlayback();
    }
  }, [visible, isOverlayOpen, isFocused, appActive]);

  useEffect(() => {
    if (!visible) {
      setActivePostId(null);
      return;
    }
    const target = posts[initialIndex];
    if (target && (target.videoUrl || target.isVideo)) {
      setActivePostId(target.id);
    } else {
      setActivePostId(null);
    }
  }, [visible, initialIndex, posts]);

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 75,
    minimumViewTime: 100,
  }).current;

  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (!Array.isArray(viewableItems) || viewableItems.length === 0) {
      setActivePostId(null);
      return;
    }
    const eligible = viewableItems.filter(
      (v: any) => v?.isViewable && v?.item?.id && (v.item.videoUrl || v.item.isVideo),
    );
    if (eligible.length === 0) {
      setActivePostId(null);
      return;
    }
    const currentId = activePostIdRef.current;
    const stillVisible = eligible.some((v: any) => v.item.id === currentId);
    if (!stillVisible) {
      setActivePostId(eligible[0].item.id);
      return;
    }
    if (eligible.length > 1) {
      const next = eligible.find((v: any) => v.item.id !== currentId);
      if (next?.item?.id) setActivePostId(next.item.id);
    }
  }).current;

  useEffect(() => {
    if (!visible || posts.length === 0) return;
    // The server accepts at most 100 ids per request, so ask for the posts around the opened one.
    const start = Math.max(0, initialIndex - 50);
    const ids = posts.slice(start, start + 100).map((p) => p.id).filter(Boolean);
    if (!ids.length) return;
    const fetchMetrics = () => {
      engagementV2Api
        .batchMetrics(ids)
        .then((res: any) => {
          if (res?.metrics && typeof res.metrics === 'object') {
            setMetricsMap(res.metrics);
            appStore.getState().syncPostMetrics(res.metrics);
          }
        })
        .catch(() => {});
    };
    fetchMetrics();
    const timer = setInterval(fetchMetrics, 8000);
    const offLike = realtime.on('post:like', (data: any) => {
      if (data?.postId && typeof data?.likesCount === 'number') {
        appStore.getState().setPostLikeCount(String(data.postId), data.likesCount);
      }
    });
    return () => {
      clearInterval(timer);
      offLike();
    };
  }, [visible, posts, initialIndex]);

  // Jump to the tapped post once per opening, not again each time older posts are added.
  const didJumpRef = useRef(false);
  useEffect(() => {
    if (!visible) didJumpRef.current = false;
    if (!visible || didJumpRef.current || initialIndex <= 0 || initialIndex >= posts.length) return;
    const t = setTimeout(() => {
      didJumpRef.current = true;
      listRef.current?.scrollToIndex({ index: initialIndex, animated: false });
    }, 60);
    return () => clearTimeout(t);
  }, [visible, initialIndex, posts.length]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <StatusBar barStyle="dark-content" />
      <View style={[styles.root, { paddingTop: Math.max(insets.top, fx(16)) }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} hitSlop={10} style={styles.backBtn} accessibilityLabel="Back">
            <ChevronLeft size={26} color="#101828" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{title}</Text>
          <View style={{ width: fx(36) }} />
        </View>

        <FlatList
          ref={listRef}
          data={posts}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, fx(20)) + fx(24) }}
          viewabilityConfig={viewabilityConfig}
          onViewableItemsChanged={onViewableItemsChanged}
          removeClippedSubviews
          onScrollToIndexFailed={() => {}}
          onEndReached={onEndReached}
          onEndReachedThreshold={1.5}
          renderItem={({ item }) => {
            const m = metricsMap[item.id];
            const hydrated: ProfileFeedPost = m
              ? {
                  ...item,
                  likesCount: typeof m.likesCount === 'number' ? m.likesCount : item.likesCount,
                  commentsCount: typeof m.commentsCount === 'number' ? m.commentsCount : item.commentsCount,
                  sharesCount: typeof m.sharesCount === 'number' ? m.sharesCount : item.sharesCount,
                }
              : item;
            const isVideoActive = visible && isFocused && appActive && !isOverlayOpen && activePostId === hydrated.id;
            return (
            <PostCardRow
              item={hydrated}
              width={screenW}
              currentUserId={currentUserId}
              isActive={isVideoActive}
              muted={muted}
              onToggleMute={() => setMuted((prev) => !prev)}
              onOpenVideo={() => {
                pauseAllPlayback();
                onClose();
                if (hydrated.isShort || String(hydrated.type || '').toLowerCase() === 'short') {
                  router.push({
                    pathname: '/(tabs)/shorts',
                    params: { tab: 'shorts', shortId: hydrated.id, returnTo: 'profile' },
                  } as never);
                } else {
                  router.push({
                    pathname: '/(tabs)/shorts',
                    params: { tab: 'vision', visionId: hydrated.id, returnTo: 'profile' },
                  } as never);
                }
              }}
              onComment={() => {
                pauseAllPlayback();
                onClose();
                router.push(`/comments?postId=${encodeURIComponent(hydrated.id)}` as never);
              }}
              onShare={() => {
                engagementV2Api.sharePost(hydrated.id, 'in_app').catch(() => {});
                setShareItem({
                  id: hydrated.id,
                  author: hydrated.authorName,
                  title: hydrated.caption || '',
                  thumbnail: hydrated.imageUrl ? { uri: hydrated.imageUrl } : undefined,
                });
              }}
              onMore={() =>
                setMoreItem({
                  id: hydrated.id,
                  authorId: hydrated.authorId,
                  authorName: hydrated.authorName,
                  caption: hydrated.caption,
                  thumbnailUri: hydrated.imageUrl || undefined,
                  likesCount: hydrated.likesCount,
                  commentsCount: hydrated.commentsCount,
                  sharesCount: hydrated.sharesCount,
                })
              }
              defaultSaved={title === 'Saved'}
              onToggleSave={onToggleSave}
              onToggleRepost={onToggleRepost}
              autoOpenComments={autoOpenComments}
              highlightCommentId={highlightCommentId}
            />
            );
          }}
        />

        <ShareToFriendsModal visible={!!shareItem} item={shareItem} onClose={() => setShareItem(null)} />
        <PostOptionsSheet
          visible={!!moreItem}
          variant="post"
          item={moreItem}
          isOwner={Boolean(currentUserId && moreItem?.authorId === currentUserId)}
          onClose={() => setMoreItem(null)}
          onDeleted={(id) => {
            onDeleted?.(id);
            if (posts.length <= 1) onClose();
          }}
        />
      </View>
    </Modal>
  );
}

function PostCardRow({
  item,
  width,
  currentUserId,
  isActive,
  muted,
  onToggleMute,
  onOpenVideo,
  onComment,
  onShare,
  onMore,
  defaultSaved,
  onToggleSave,
  onToggleRepost,
  autoOpenComments = false,
  highlightCommentId = null,
}: {
  item: ProfileFeedPost;
  width: number;
  currentUserId?: string;
  isActive: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onOpenVideo?: () => void;
  onComment: () => void;
  onShare: () => void;
  onMore: () => void;
  defaultSaved?: boolean;
  onToggleSave?: (id: string, saved: boolean) => void;
  onToggleRepost?: (id: string, reposted: boolean) => void;
  autoOpenComments?: boolean;
  highlightCommentId?: string | null;
}) {
  const liked = useAppStore((s) => !!s.likedPostIds[item.id]);
  const sharedLikeCount = useAppStore((s) => s.postLikeCounts[item.id]);
  const setPostLiked = useAppStore((s) => s.setPostLiked);
  const setPostLikeCount = useAppStore((s) => s.setPostLikeCount);
  const storeSaved = useAppStore((s) => s.savedPostIds[item.id]);
  const setPostSaved = useAppStore((s) => s.setPostSaved);
  const hideLikes = useAppStore((s) => !!s.hiddenLikePostIds[item.id]);
  const hideShares = useAppStore((s) => !!s.hiddenSharePostIds[item.id]);
  const commentsOff = useAppStore((s) => !!s.commentsDisabledPostIds[item.id]);
  const likingRef = useRef(false);
  const saved = storeSaved !== undefined ? storeSaved : Boolean(item.isSaved ?? defaultSaved);
  const storeReposted = useAppStore((s) => !!s.repostedPostIds[item.id]);
  const storeRepostCount = useAppStore((s) => s.postRepostCounts[item.id]);
  const [reposted, setReposted] = useState(storeReposted);
  const [repostsCount, setRepostsCount] = useState(0);
  const [inlineComments, setInlineComments] = useState<
    Array<{
      id: string;
      authorId?: string;
      author: string;
      avatar: string | null;
      time: string;
      text: string;
      likesCount: number;
      liked: boolean;
      repliesCount: number;
      replies?: Array<{ id: string; authorId?: string; author: string; avatar: string | null; time: string; text: string; likesCount: number; liked: boolean }>;
      repliesExpanded?: boolean;
    }>
  >([]);
  const [inlineLoading, setInlineLoading] = useState(false);
  const [inlineDraft, setInlineDraft] = useState('');
  const [replyTo, setReplyTo] = useState<{ id: string; author: string } | null>(null);

  const fmtTime = (raw?: string) => {
    if (!raw) return 'now';
    const ms = Date.now() - new Date(raw).getTime();
    if (!Number.isFinite(ms) || ms < 60000) return 'now';
    const m = Math.floor(ms / 60000);
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h`;
    const d = Math.floor(h / 24);
    if (d < 7) return `${d}d`;
    return `${Math.floor(d / 7)}w`;
  };

  useEffect(() => {
    if (!autoOpenComments || !item.id) return;
    setInlineLoading(true);
    engagementV2Api
      .getComments(item.id, 'newest')
      .then((res: any) => {
        const raw: any[] = Array.isArray(res?.comments) ? res.comments : Array.isArray(res) ? res : [];
        setInlineComments(
          raw.map((c: any) => ({
            id: String(c.id),
            authorId: c.author?.id || c.author_id || c.user?.id ? String(c.author?.id || c.author_id || c.user?.id) : undefined,
            author: String(c.author?.username || c.author?.name || c.user?.username || 'User'),
            avatar: c.author?.avatar || c.user?.avatar || null,
            time: fmtTime(c.created_at || c.createdAt),
            text: String(c.body || c.text || c.content || ''),
            likesCount: Number(c.likes_count ?? c.likesCount ?? 0),
            liked: Boolean(c.isLiked ?? c.is_liked ?? c.viewer_liked ?? false),
            repliesCount: Number(c.replies_count ?? c.repliesCount ?? 0),
            replies: Array.isArray(c.replies)
              ? c.replies.map((r: any) => ({
                  id: String(r.id),
                  authorId: r.author?.id || r.author_id ? String(r.author?.id || r.author_id) : undefined,
                  author: String(r.author?.username || r.author?.name || 'User'),
                  avatar: r.author?.avatar || null,
                  time: fmtTime(r.created_at || r.createdAt),
                  text: String(r.body || r.text || r.content || ''),
                  likesCount: Number(r.likes_count ?? r.likesCount ?? 0),
                  liked: Boolean(r.isLiked ?? r.is_liked ?? false),
                }))
              : undefined,
            repliesExpanded: false,
          })),
        );
      })
      .catch(() => {})
      .finally(() => setInlineLoading(false));
  }, [autoOpenComments, item.id]);
  const [burstKey, setBurstKey] = useState(0);
  const lastTapRef = useRef(0);

  const likeTotal = typeof sharedLikeCount === 'number' ? sharedLikeCount : item.likesCount;

  const setLikeState = (next: boolean) => {
    if (likingRef.current || next === liked) return;
    likingRef.current = true;
    const prevCount = likeTotal;
    const optimisticCount = Math.max(0, prevCount + (next ? 1 : -1));
    setPostLiked(item.id, next);
    setPostLikeCount(item.id, optimisticCount);
    const req = next ? engagementV2Api.likePost(item.id) : engagementV2Api.unlikePost(item.id);
    req
      .then((res: any) => {
        const srvCnt = res?.likesCount ?? res?.likes_count;
        if (typeof srvCnt === 'number' && Number.isFinite(srvCnt)) {
          setPostLikeCount(item.id, srvCnt);
        }
      })
      .catch((err: any) => {
        setPostLiked(item.id, !next);
        setPostLikeCount(item.id, prevCount);
        const msg = String(err?.message || '');
        if (/No refresh token|Token refresh failed|401|Unauthorized/i.test(msg)) {
          showInfliqToast({
            title: 'Session Expired',
            message: 'Please sign in again to like posts.',
            kind: 'info',
          });
        }
      })
      .finally(() => {
        likingRef.current = false;
      });
  };

  const handleMediaTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      lastTapRef.current = 0;
      setBurstKey((k) => k + 1);
      if (!liked) {
        setLikeState(true);
      }
    } else {
      lastTapRef.current = now;
      if (item.videoUrl || item.isVideo) {
        setTimeout(() => {
          if (lastTapRef.current === now) {
            lastTapRef.current = 0;
            onOpenVideo?.();
          }
        }, 290);
      }
    }
  };

  const handleLike = () => {
    setLikeState(!liked);
  };

  const handleSave = () => {
    const next = !saved;
    setPostSaved(item.id, next);
    const req = next ? engagementV2Api.savePost(item.id) : engagementV2Api.unsavePost(item.id);
    req
      .then(() => {
        onToggleSave?.(item.id, next);
      })
      .catch(() => setPostSaved(item.id, !next));
  };

  return (
    <View style={styles.card}>
      {/* Author Row (Home PostCard style) */}
      <View style={styles.authorRow}>
        <UserAvatar uri={item.authorAvatar} size={fx(40)} />
        <View style={{ flex: 1 }}>
          <Text style={styles.authorName} numberOfLines={1}>
            {item.authorUsername || item.authorName}
          </Text>
          {item.authorName && item.authorName !== item.authorUsername ? (
            <Text style={styles.authorSub} numberOfLines={1}>
              {item.authorName}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Rounded Media (Home PostCard style) */}
      {(() => {
        const cardInnerW = width - fx(56);
        const mediaH = Math.round(cardInnerW * 1.15);
        if (item.videoUrl || item.isVideo) {
          return (
            <Pressable onPress={handleMediaTap} style={[styles.mediaWrap, { width: cardInnerW, height: mediaH, backgroundColor: '#000000' }]}>
              {isActive ? (
                <ExpoVideo
                  source={{ uri: item.videoUrl || item.imageUrl || '' }}
                  poster={item.imageUrl || undefined}
                  style={StyleSheet.absoluteFill}
                  resizeMode="contain"
                  shouldPlay={isActive}
                  isLooping
                  isMuted={muted}
                />
              ) : item.imageUrl ? (
                <Image
                  source={{ uri: item.imageUrl }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
              ) : null}
              <TouchableOpacity
                onPress={onToggleMute}
                hitSlop={10}
                accessibilityLabel={muted ? 'Unmute video' : 'Mute video'}
                style={{
                  position: 'absolute',
                  right: fx(10),
                  bottom: fx(10),
                  width: fx(32),
                  height: fx(32),
                  borderRadius: fx(16),
                  backgroundColor: 'rgba(0,0,0,0.58)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {muted ? <VolumeX size={16} color="#FFFFFF" /> : <Volume2 size={16} color="#FFFFFF" />}
              </TouchableOpacity>
              <FingerHeartBurst triggerKey={burstKey} size={84} width={cardInnerW} height={mediaH} />
            </Pressable>
          );
        }
        if (item.imageUrl) {
          return (
            <Pressable onPress={handleMediaTap} style={[styles.mediaWrap, { width: cardInnerW, height: mediaH, backgroundColor: '#F3F4F6' }]}>
              <Image
                source={{ uri: item.imageUrl }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
              <FingerHeartBurst triggerKey={burstKey} size={84} width={cardInnerW} height={mediaH} />
            </Pressable>
          );
        }
        return (
          <View style={[styles.textPostBox, { width: cardInnerW }]}>
            <Text style={styles.textPostBody}>{item.caption || 'Post'}</Text>
          </View>
        );
      })()}

      {/* Caption (Home PostCard style: above action bar) */}
      {item.caption && !/^shared (via infliq|a new (post|story|short|video) on infliq)\.?$/i.test(item.caption.trim()) ? (
        <View style={styles.captionWrap}>
          <Text style={styles.captionLine}>
            <Text style={styles.captionAuthor}>{item.authorUsername || item.authorName} </Text>
            {item.caption}
          </Text>
        </View>
      ) : null}

      {/* Action Bar (Home PostCard style: Like, Comment, Repost, Share + 3-dots on right) */}
      <View style={styles.actionsRow}>
        <View style={styles.actionsLeft}>
          <TouchableOpacity onPress={handleLike} hitSlop={8} style={styles.actionBtn} accessibilityLabel="Like">
            <Image
              source={FEED_ICONS.like}
              tintColor={liked ? '#FF3B5C' : '#101828'}
              style={{ width: fx(22), height: fx(22), tintColor: liked ? '#FF3B5C' : '#101828' }}
              contentFit="contain"
            />
            <Text style={[styles.actionCount, liked && { color: '#FF3B5C' }]}>{hideLikes ? '' : likeTotal}</Text>
          </TouchableOpacity>

          <View style={styles.actionDivider} />

          <TouchableOpacity
            onPress={() => {
              if (commentsOff) {
                showInfliqToast({ title: 'Comments Off', message: 'Commenting is turned off for this post.', kind: 'info' });
                return;
              }
              onComment();
            }}
            hitSlop={8}
            style={styles.actionBtn}
            accessibilityLabel="Comment"
          >
            <Image
              source={FEED_ICONS.comment}
              style={{ width: fx(21), height: fx(21), tintColor: '#101828' }}
              contentFit="contain"
            />
            <Text style={styles.actionCount}>{commentsOff ? 'Off' : item.commentsCount}</Text>
          </TouchableOpacity>

          <View style={styles.actionDivider} />

          <TouchableOpacity
            onPress={() => {
              const next = !reposted;
              const prevCount = typeof storeRepostCount === 'number' ? storeRepostCount : repostsCount;
              setReposted(next);
              setRepostsCount(Math.max(0, prevCount + (next ? 1 : -1)));
              appStore.getState().setPostReposted(item.id, next);
              appStore.getState().setPostRepostCount(item.id, Math.max(0, prevCount + (next ? 1 : -1)));
              onToggleRepost?.(item.id, next);
              const req = next ? engagementV2Api.repostPost(item.id) : engagementV2Api.unrepostPost(item.id);
              req
                .then((res: any) => {
                  const srv = res?.repostsCount ?? res?.reposts_count ?? res?.data?.repostsCount;
                  if (typeof srv === 'number' && Number.isFinite(srv)) {
                    setRepostsCount(srv);
                    appStore.getState().setPostRepostCount(item.id, srv);
                  }
                })
                .catch(() => {
                  setReposted(!next);
                  setRepostsCount(prevCount);
                  appStore.getState().setPostReposted(item.id, !next);
                  appStore.getState().setPostRepostCount(item.id, prevCount);
                  onToggleRepost?.(item.id, !next);
                });
            }}
            hitSlop={8}
            style={styles.actionBtn}
            accessibilityLabel="Repost"
          >
            <Image
              source={FEED_ICONS.repost}
              style={{ width: fx(22), height: fx(22), tintColor: reposted ? '#5F03FF' : '#101828' }}
              contentFit="contain"
            />
            <Text style={[styles.actionCount, reposted && { color: '#5F03FF' }]}>
              {typeof storeRepostCount === 'number' ? storeRepostCount : repostsCount}
            </Text>
          </TouchableOpacity>

          <View style={styles.actionDivider} />

          <TouchableOpacity onPress={onShare} hitSlop={8} style={styles.actionBtn} accessibilityLabel="Share">
            <Image
              source={FEED_ICONS.share}
              style={{ width: fx(22), height: fx(22), tintColor: '#101828' }}
              contentFit="contain"
            />
            <Text style={styles.actionCount}>{hideShares ? '' : item.sharesCount}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={onMore}
          hitSlop={10}
          accessibilityLabel="More options"
          style={{ width: fx(32), height: fx(32), alignItems: 'center', justifyContent: 'center' }}
        >
          <MoreHorizontal size={20} color="#101828" style={{ transform: [{ rotate: '90deg' }] }} />
        </TouchableOpacity>
      </View>

      {!hideLikes ? (
        <PostSocialFooter
          postId={item.id}
          likesCount={likeTotal}
          commentsCount={item.commentsCount}
          onOpenComments={onComment}
        />
      ) : null}

      {/* Instagram-Style Comments Sheet (when opened from a comment notification) */}
      {autoOpenComments ? (
        <View style={styles.inlineCommentsBox}>
          <View style={styles.sheetHandle} />
          <Text style={styles.inlineCommentsHeading}>Comments</Text>
          {inlineLoading ? (
            <ActivityIndicator size="small" color="#5F03FF" style={{ marginVertical: fx(16) }} />
          ) : inlineComments.length === 0 ? (
            <Text style={styles.inlineCommentsEmpty}>No comments yet. Be the first to comment!</Text>
          ) : (
            inlineComments.map((c) => {
              const isHi = Boolean(highlightCommentId && c.id === highlightCommentId);
              const toggleReplies = () => {
                if (c.repliesExpanded) {
                  setInlineComments((prev) => prev.map((x) => (x.id === c.id ? { ...x, repliesExpanded: false } : x)));
                  return;
                }
                if (c.replies && c.replies.length > 0) {
                  setInlineComments((prev) => prev.map((x) => (x.id === c.id ? { ...x, repliesExpanded: true } : x)));
                  return;
                }
                engagementV2Api
                  .getComments(item.id, 'newest', c.id)
                  .then((res: any) => {
                    const raw: any[] = Array.isArray(res?.comments) ? res.comments : Array.isArray(res) ? res : [];
                    const mapped = raw.map((r: any) => ({
                      id: String(r.id),
                      authorId: r.author?.id || r.author_id ? String(r.author?.id || r.author_id) : undefined,
                      author: String(r.author?.username || r.author?.name || 'User'),
                      avatar: r.author?.avatar || null,
                      time: fmtTime(r.created_at || r.createdAt),
                      text: String(r.body || r.text || r.content || ''),
                      likesCount: Number(r.likes_count ?? r.likesCount ?? 0),
                      liked: Boolean(r.isLiked ?? r.is_liked ?? false),
                    }));
                    setInlineComments((prev) =>
                      prev.map((x) => (x.id === c.id ? { ...x, replies: mapped, repliesExpanded: true } : x)),
                    );
                  })
                  .catch(() => {});
              };
              return (
                <View key={c.id} style={{ gap: fx(4) }}>
                  <View style={[styles.inlineCommentRow, isHi && styles.inlineCommentHi]}>
                    <UserAvatar uri={c.avatar} size={fx(34)} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(12.5), color: '#101828' }}>
                        {c.author}{' '}
                        <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(11.5), color: '#667085' }}>
                          {c.time}
                        </Text>
                      </Text>
                      <Text style={[styles.inlineCommentText, { marginTop: fx(2) }]}>{c.text}</Text>
                      <TouchableOpacity onPress={() => setReplyTo({ id: c.id, author: c.author })} hitSlop={6} style={{ marginTop: fx(4), alignSelf: 'flex-start' }}>
                        <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(11.5), color: '#667085' }}>
                          Reply
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        const nextLiked = !c.liked;
                        setInlineComments((prev) =>
                          prev.map((x) =>
                            x.id === c.id
                              ? { ...x, liked: nextLiked, likesCount: Math.max(0, x.likesCount + (nextLiked ? 1 : -1)) }
                              : x,
                          ),
                        );
                        const req = nextLiked
                          ? engagementV2Api.likeComment(c.id)
                          : engagementV2Api.unlikeComment(c.id);
                        req.catch(() => {
                          setInlineComments((prev) =>
                            prev.map((x) =>
                              x.id === c.id
                                ? { ...x, liked: !nextLiked, likesCount: Math.max(0, x.likesCount + (nextLiked ? -1 : 1)) }
                                : x,
                            ),
                          );
                        });
                      }}
                      hitSlop={8}
                      style={{ alignItems: 'center', paddingHorizontal: fx(6) }}
                      accessibilityLabel="Like comment"
                    >
                      <Image
                        source={FEED_ICONS.like}
                        tintColor={c.liked ? '#FF3B5C' : '#667085'}
                        style={{ width: fx(16), height: fx(16), tintColor: c.liked ? '#FF3B5C' : '#667085' }}
                        contentFit="contain"
                      />
                      {c.likesCount > 0 ? (
                        <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(11), color: '#667085', marginTop: fx(1) }}>
                          {c.likesCount}
                        </Text>
                      ) : null}
                    </TouchableOpacity>
                  </View>

                  {c.repliesExpanded && c.replies && c.replies.length > 0 ? (
                    <View style={{ paddingLeft: fx(44), gap: fx(8), marginTop: fx(2) }}>
                      {c.replies.map((r) => (
                        <View key={r.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: fx(8) }}>
                          <UserAvatar uri={r.avatar} size={fx(26)} />
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(12), color: '#101828' }}>
                              {r.author}{' '}
                              <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(11), color: '#667085' }}>
                                {r.time}
                                {r.authorId && r.authorId === item.authorId ? ' · Author' : ''}
                              </Text>
                            </Text>
                            <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(13), color: '#101828', marginTop: fx(1) }}>
                              {r.text}
                            </Text>
                            <TouchableOpacity onPress={() => setReplyTo({ id: c.id, author: r.author })} hitSlop={6} style={{ marginTop: fx(2), alignSelf: 'flex-start' }}>
                              <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(11), color: '#667085' }}>Reply</Text>
                            </TouchableOpacity>
                          </View>
                          <TouchableOpacity
                            onPress={() => {
                              const nextLiked = !r.liked;
                              setInlineComments((prev) =>
                                prev.map((x) =>
                                  x.id === c.id
                                    ? {
                                        ...x,
                                        replies: (x.replies || []).map((rep) =>
                                          rep.id === r.id
                                            ? { ...rep, liked: nextLiked, likesCount: Math.max(0, rep.likesCount + (nextLiked ? 1 : -1)) }
                                            : rep,
                                        ),
                                      }
                                    : x,
                                ),
                              );
                              (nextLiked ? engagementV2Api.likeComment(r.id) : engagementV2Api.unlikeComment(r.id)).catch(() => {});
                            }}
                            hitSlop={8}
                            style={{ alignItems: 'center', paddingHorizontal: fx(6) }}
                          >
                            <Image
                              source={FEED_ICONS.like}
                              tintColor={r.liked ? '#FF3B5C' : '#667085'}
                              style={{ width: fx(14), height: fx(14), tintColor: r.liked ? '#FF3B5C' : '#667085' }}
                              contentFit="contain"
                            />
                            {r.likesCount > 0 ? (
                              <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(10.5), color: '#667085' }}>{r.likesCount}</Text>
                            ) : null}
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {c.repliesCount > 0 || (c.replies && c.replies.length > 0) ? (
                    <TouchableOpacity onPress={toggleReplies} style={{ paddingLeft: fx(50), paddingVertical: fx(2) }}>
                      <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(11.5), color: '#667085' }}>
                        {c.repliesExpanded
                          ? 'Hide replies'
                          : `View ${c.repliesCount || c.replies?.length || 1} more ${(c.repliesCount || c.replies?.length || 1) === 1 ? 'reply' : 'replies'}`}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              );
            })
          )}

          {!commentsOff ? (
            <View style={{ gap: fx(6), marginTop: fx(6), borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#EAECF0', paddingTop: fx(8) }}>
              {replyTo ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: fx(10), paddingVertical: fx(6), backgroundColor: '#F3F4F6', borderRadius: fx(8) }}>
                  <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(12), color: '#475467' }}>
                    Replying to {replyTo.author}
                  </Text>
                  <TouchableOpacity onPress={() => setReplyTo(null)} hitSlop={8}>
                    <X size={15} color="#475467" />
                  </TouchableOpacity>
                </View>
              ) : null}
              <View style={{ flexDirection: 'row', justifyContent: 'space-around', paddingVertical: fx(2) }}>
                {['❤️', '🙌', '🔥', '👏', '😢', '😍', '😮', '😂'].map((em) => (
                  <TouchableOpacity key={em} onPress={() => setInlineDraft((d) => `${d}${em}`)} hitSlop={6}>
                    <Text style={{ fontSize: fx(20) }}>{em}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.inlineCommentInputRow}>
                <TextInput
                  value={inlineDraft}
                  onChangeText={setInlineDraft}
                  placeholder={replyTo ? 'Add a reply...' : 'Add a comment...'}
                  placeholderTextColor="#667085"
                  style={styles.inlineCommentInput}
                />
                <TouchableOpacity
                  onPress={() => {
                    const text = inlineDraft.trim();
                    if (!text) return;
                    const parentId = replyTo?.id;
                    setInlineDraft('');
                    setReplyTo(null);
                    engagementV2Api
                      .addComment(item.id, text, parentId)
                      .then((res: any) => {
                        const created = res?.comment ?? res?.data;
                        const newEntry = {
                          id: String(created?.id || `c-${Date.now()}`),
                          authorId: currentUserId,
                          author: String(created?.author?.username || 'You'),
                          avatar: created?.author?.avatar || null,
                          time: 'now',
                          text,
                          likesCount: 0,
                          liked: false,
                          repliesCount: 0,
                        };
                        if (parentId) {
                          setInlineComments((prev) =>
                            prev.map((x) =>
                              x.id === parentId
                                ? {
                                    ...x,
                                    repliesCount: x.repliesCount + 1,
                                    replies: [...(x.replies || []), newEntry],
                                    repliesExpanded: true,
                                  }
                                : x,
                            ),
                          );
                        } else {
                          setInlineComments((prev) => [newEntry, ...prev]);
                        }
                      })
                      .catch(() => setInlineDraft(text));
                  }}
                  style={styles.inlineCommentSend}
                >
                  <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(13), color: '#5F03FF' }}>Post</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: fx(14),
    paddingVertical: fx(10),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E7EB',
  },
  backBtn: {
    width: fx(36),
    height: fx(36),
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(18),
    color: '#101828',
  },
  card: {
    marginHorizontal: fx(14),
    marginTop: fx(14),
    borderRadius: fx(24),
    padding: fx(14),
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFEFEF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(10),
    marginBottom: fx(12),
  },
  mediaWrap: {
    borderRadius: fx(20),
    overflow: 'hidden',
  },
  authorName: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(15),
    color: '#101828',
  },
  authorSub: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(12),
    color: '#667085',
  },
  textPostBox: {
    paddingHorizontal: fx(18),
    paddingVertical: fx(32),
    borderRadius: fx(20),
    backgroundColor: '#F9FAFB',
  },
  textPostBody: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(16),
    color: '#101828',
    lineHeight: fx(24),
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: fx(12),
  },
  actionsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(12),
  },
  actionDivider: {
    width: 1,
    height: fx(16),
    backgroundColor: '#EFEFEF',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(5),
  },
  actionCount: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(13),
    color: '#101828',
  },
  captionWrap: {
    marginTop: fx(12),
  },
  captionLine: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
    color: '#101828',
    lineHeight: fx(20),
  },
  captionAuthor: {
    fontFamily: infliqFonts.bold,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: fx(38),
    height: fx(4),
    borderRadius: fx(2),
    backgroundColor: '#D0D5DD',
    marginBottom: fx(8),
  },
  inlineCommentsBox: {
    marginTop: fx(10),
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: fx(22),
    borderTopRightRadius: fx(22),
    paddingHorizontal: fx(14),
    paddingTop: fx(10),
    paddingBottom: fx(16),
    borderTopWidth: 1,
    borderTopColor: '#EAECF0',
    gap: fx(10),
  },
  inlineCommentsHeading: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(15),
    color: '#101828',
    textAlign: 'center',
    marginBottom: fx(4),
  },
  inlineCommentsEmpty: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(13),
    color: '#667085',
  },
  inlineCommentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(8),
    paddingVertical: fx(6),
    paddingHorizontal: fx(8),
    borderRadius: fx(10),
  },
  inlineCommentHi: {
    backgroundColor: 'rgba(95, 3, 255, 0.10)',
  },
  inlineCommentText: {
    flex: 1,
    fontFamily: infliqFonts.regular,
    fontSize: fx(13.5),
    color: '#101828',
  },
  inlineCommentInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(8),
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#EAECF0',
    borderRadius: fx(12),
    paddingHorizontal: fx(12),
    height: fx(42),
    marginTop: fx(4),
  },
  inlineCommentInput: {
    flex: 1,
    fontFamily: infliqFonts.regular,
    fontSize: fx(13.5),
    color: '#101828',
  },
  inlineCommentSend: {
    paddingHorizontal: fx(6),
    paddingVertical: fx(4),
  },
});
