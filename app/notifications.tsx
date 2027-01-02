import { tr, trNotice } from '../i18n/app';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { openComments } from '../components/comments/CommentsHost';
import { AtSign, Bell, CalendarCheck, Check, CheckCheck, CornerUpLeft, Ellipsis, MessageCircle, Play, Repeat2, Send, Trash2, User, UserPlus } from 'lucide-react-native';
import { ChevronLeft } from '../components/ui/arrows';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventStack } from '../components/globe/EventStack';
import { ProfilePostsFeedModal, type ProfileFeedPost } from '../components/profile/ProfilePostsFeedModal';
import { StoryViewer } from '../components/stories/StoryViewer';
import type { StoryUser } from '../data/stories';
import { UserAvatar } from '../components/ui/UserAvatar';
import { NotificationsSkeleton } from '../components/ui/Skeleton';
import { useAuth } from '../hooks/useAuth';
import { useFollowing } from '../hooks/useFollowing';
import { usePulseEvents } from '../hooks/usePulseEvents';
import { useStories } from '../hooks/useStories';
import { notificationsV2Api, postsV2Api, socialV2Api } from '../services/infliqApi';
import { friendlyError } from '../services/http';
import { RefreshShine, RiseIn, useSettle } from '../components/ui/Motion';
import { pollWhileActive } from '../services/poll';
import { realtime } from '../services/realtimeClient';
import { appStore } from '../store';
import { fx, infliqFonts, useTheme } from '../theme';

const LIKE_ICON = require('../assets/figma/feed/like.svg');
const PAGE = 30;

type NotifType = 'like' | 'comment' | 'reply' | 'comment_like' | 'follow' | 'follow_request' | 'booking' | 'repost' | 'share' | 'mention' | 'other';
type TargetKind = 'post' | 'story' | 'short' | 'vision' | 'comment' | 'user' | 'unknown';

interface NotificationItem {
  id: string;
  type: NotifType;
  targetType: TargetKind;
  actorId: string;
  actorName: string;
  actorUsername: string;
  actorAvatar: string | null;
  postId: string | null;
  storyId: string | null;
  shotId: string | null;
  commentId: string | null;
  postThumb: string | null;
  isVideo?: boolean;
  postAuthorId: string | null;
  message: string;
  isRead: boolean;
  createdAt: string;
  requestId?: string;
  /** Set on a booking, which the app keeps itself. */
  eventId?: string;
}

function formatNotifTime(raw?: string): string {
  if (!raw) return '';
  const diffMs = Date.now() - new Date(raw).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 60000) return tr('now');
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return tr('{0}m', [mins]);
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return tr('{0}h', [hrs]);
  const days = Math.floor(hrs / 24);
  if (days < 7) return tr('{0}d', [days]);
  return tr('{0}w', [Math.floor(days / 7)]);
}

/** The small round sign on the corner of the picture. A like uses the finger heart, so it has no icon here. */
function badgeOf(type: NotifType): { icon: typeof Bell | null; color: string } {
  switch (type) {
    case 'like':
    case 'comment_like': return { icon: null, color: '#FF3B5C' };
    case 'comment': return { icon: MessageCircle, color: '#5F03FF' };
    case 'reply': return { icon: CornerUpLeft, color: '#5F03FF' };
    case 'follow':
    case 'follow_request': return { icon: UserPlus, color: '#5F03FF' };
    case 'repost': return { icon: Repeat2, color: '#067647' };
    case 'share': return { icon: Send, color: '#0B6E99' };
    case 'mention': return { icon: AtSign, color: '#5F03FF' };
    case 'booking': return { icon: Check, color: '#12B76A' };
    default: return { icon: Bell, color: '#5F03FF' };
  }
}

/** The server puts the person's name at the start of the text. The row already shows it in bold. */
function withoutName(text: string, names: string[]): string {
  for (const name of names) if (name && text.startsWith(`${name} `)) return text.slice(name.length + 1);
  return text;
}

/** Adds the post's picture and kind to a row. */
function withPost(m: NotificationItem, p: any): NotificationItem {
  if (!p) return m;
  const med = Array.isArray(p.media) ? p.media[0] : null;
  const isVideo = med?.kind === 'video';
  const thumb = med?.thumbnail_url || (isVideo ? null : med?.cdn_url || med?.url) || m.postThumb;
  const pType = String(p.type || '').toLowerCase();
  const target: TargetKind =
    pType === 'story' || pType === 'short' || pType === 'vision' ? pType : m.targetType !== 'unknown' ? m.targetType : 'post';
  let words = m.message;
  if (target === 'story' && m.type === 'like') words = 'liked your story';
  else if (target === 'story' && m.type === 'comment')
    words = words.startsWith('commented: ') ? `replied to your story: ${words.slice(11)}` : words.startsWith('replied to your story') ? words : 'replied to your story';
  return {
    ...m,
    message: words,
    isVideo,
    postThumb: thumb ? String(thumb) : null,
    targetType: target,
    postAuthorId: p.author?.id || p.authorId ? String(p.author?.id || p.authorId) : m.postAuthorId,
    storyId: target === 'story' ? String(p.id) : m.storyId,
    shotId: target === 'short' ? String(p.id) : m.shotId,
  };
}
const postKey = (m: NotificationItem) => m.postId || m.storyId || m.shotId;

const rowsOf = (res: any): any[] =>
  Array.isArray(res?.notifications) ? res.notifications : Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];

function getTimeBucket(raw?: string): 'Today' | 'Yesterday' | 'This Week' | 'Earlier' {
  if (!raw) return 'Today';
  const d = new Date(raw);
  const ms = d.getTime();
  if (!Number.isFinite(ms)) return 'Today';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOfWeek = startOfToday - 6 * 24 * 60 * 60 * 1000;
  if (ms >= startOfToday) return 'Today';
  if (ms >= startOfYesterday) return 'Yesterday';
  if (ms >= startOfWeek) return 'This Week';
  return 'Earlier';
}

function normalizeNotification(n: any): NotificationItem | null {
  if (!n || !n.id) return null;
  const actor = n.actor ?? n.fromUser ?? n.sender ?? {};
  const post = n.post ?? n.target ?? {};
  const rawType = String(n.type || '').toLowerCase();
  const rawTarget = String(n.targetType || n.target_type || n.entityType || post.type || '').toLowerCase();

  let targetType: TargetKind = 'unknown';
  if (rawTarget === 'story' || rawType.includes('story') || n.storyId || n.story_id) targetType = 'story';
  else if (rawTarget === 'short' || rawType.includes('short') || rawType.includes('shot') || n.shotId || n.shot_id) targetType = 'short';
  else if (rawTarget === 'vision' || rawType.includes('vision')) targetType = 'vision';
  else if (rawTarget === 'comment' || rawType.includes('comment_like')) targetType = 'comment';
  else if (rawTarget === 'post' || n.postId || n.post_id || post.id) targetType = 'post';
  else if (rawTarget === 'user' || rawType.includes('follow')) targetType = 'user';

  let type: NotifType = 'other';
  if (rawType.includes('comment_like') || (rawType.includes('like') && rawTarget === 'comment')) type = 'comment_like';
  else if (rawType.includes('like')) type = 'like';
  else if (rawType.includes('reply')) type = 'reply';
  else if (rawType.includes('comment')) type = 'comment';
  else if (rawType.includes('request')) type = 'follow_request';
  else if (rawType.includes('follow')) type = 'follow';
  else if (rawType.includes('repost')) type = 'repost';
  else if (rawType.includes('share')) type = 'share';
  else if (rawType.includes('mention') || rawType.includes('tag')) type = 'mention';

  const actorName = String(actor.name || actor.username || n.actorName || 'Someone');
  const actorUsername = String(actor.username || actor.name || n.actorUsername || 'user');
  const actorAvatar = actor.avatar || n.actorAvatar || null;
  const firstMedia = Array.isArray(post.media) ? post.media[0] : null;
  const postThumb =
    n.postThumbnail ||
    n.thumbnailUrl ||
    firstMedia?.thumbnail_url ||
    firstMedia?.cdn_url ||
    firstMedia?.url ||
    post.thumbnailUrl ||
    null;

  // The server sends the comment's id inside `data`.
  const commentId = n.data?.commentId || n.commentId || n.comment_id || n.replyId || n.reply_id;
  // For a comment or a person the target id is not a post's id.
  const targetId = targetType === 'user' || rawTarget === 'comment' ? null : n.targetId || n.target_id;
  const resolvedPostId = n.data?.postId || n.postId || n.post_id || post.id || targetId;
  const resolvedStoryId = n.storyId || n.story_id || (targetType === 'story' ? resolvedPostId : null);
  const resolvedShotId = n.shotId || n.shot_id || (targetType === 'short' ? resolvedPostId : null);

  let fallbackMsg = 'interacted with you';
  if (type === 'comment_like') fallbackMsg = 'liked your comment';
  else if (type === 'like') {
    if (targetType === 'story') fallbackMsg = 'liked your story';
    else if (targetType === 'short') fallbackMsg = 'liked your Short';
    else fallbackMsg = 'liked your post';
  } else if (type === 'comment') {
    if (targetType === 'story') fallbackMsg = n.commentPreview ? `replied to your story: ${n.commentPreview}` : 'commented on your story';
    else fallbackMsg = n.commentPreview ? `commented: ${n.commentPreview}` : 'commented on your post';
  } else if (type === 'reply') fallbackMsg = n.commentPreview ? `replied: ${n.commentPreview}` : 'replied to your comment';
  else if (type === 'follow') fallbackMsg = 'started following you';
  else if (type === 'follow_request') fallbackMsg = 'requested to follow you';

  return {
    id: String(n.id),
    type,
    targetType,
    actorId: String(actor.id || n.actorUserId || n.actor_id || ''),
    actorName,
    actorUsername,
    actorAvatar: actorAvatar ? String(actorAvatar) : null,
    postId: resolvedPostId ? String(resolvedPostId) : null,
    storyId: resolvedStoryId ? String(resolvedStoryId) : null,
    shotId: resolvedShotId ? String(resolvedShotId) : null,
    commentId: commentId ? String(commentId) : null,
    postThumb: postThumb ? String(postThumb) : null,
    postAuthorId: post.author?.id || post.authorId ? String(post.author?.id || post.authorId) : null,
    message: withoutName(String(n.message || n.body || fallbackMsg), [actorName, actorUsername, 'Someone']),
    isVideo: firstMedia?.kind === 'video',
    isRead: Boolean(n.isRead ?? n.is_read ?? n.readAt),
    createdAt: String(n.createdAt || n.created_at || new Date().toISOString()),
  };
}

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { isAuthenticated, user: authUser } = useAuth();
  const { isFollowing, toggleFollow, refreshFollowing } = useFollowing();
  const { orderedUsers } = useStories();
  const { events, notes, refresh: refreshEvents, readNote, readAllNotes, removeNote } = usePulseEvents();
  const [bookedTarget, setBookedTarget] = useState<{ eventId: string } | null>(null);

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const settle = useSettle(refreshing);
  const [hasMore, setHasMore] = useState(false);
  const [menuFor, setMenuFor] = useState<NotificationItem | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [acceptedReq, setAcceptedReq] = useState<Record<string, boolean>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [openStory, setOpenStory] = useState<{ userId: string; storyId: string; customUser?: StoryUser | null } | null>(null);
  const [openPostModal, setOpenPostModal] = useState<ProfileFeedPost | null>(null);
  const [openPostCommentMeta, setOpenPostCommentMeta] = useState<{ autoOpen: boolean; commentId: string | null }>({
    autoOpen: false,
    commentId: null,
  });
  const postCacheRef = useRef<Map<string, any>>(new Map());
  const failedRef = useRef<Set<string>>(new Set());
  const pagedRef = useRef(false);

  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#101828';
  const textSecondary = theme.isDark ? theme.colors.textSecondary : '#667085';
  const cardBg = theme.isDark ? theme.colors.surfaceCard : '#FFFFFF';
  const unreadBg = theme.isDark ? '#241A4D' : '#F1EAFF';
  const newColor = theme.isDark ? '#A98BFF' : '#5F03FF';
  const emptyAvatarBg = theme.isDark ? '#2D2459' : '#EAE4FA';
  const circleBg = theme.isDark ? theme.colors.surfaceElevated : '#F3F4F6';
  const borderCol = theme.isDark ? theme.colors.borderSubtle : '#EAECF0';

  /** Reads the posts behind these rows, a few at a time, then shows their pictures. */
  const loadPosts = useCallback(async (list: NotificationItem[]) => {
    const ids = Array.from(new Set(list.filter((m) => !m.postThumb || m.targetType === 'unknown').map(postKey))).filter(
      (id): id is string => !!id && !postCacheRef.current.has(id) && !failedRef.current.has(id),
    );
    for (let i = 0; i < ids.length; i += 6) {
      await Promise.all(
        ids.slice(i, i + 6).map(async (id) => {
          try {
            const res: any = await postsV2Api.getById(id);
            const p = res?.post ?? res?.data ?? res;
            if (p?.id) postCacheRef.current.set(id, p);
            else failedRef.current.add(id);
          } catch {
            failedRef.current.add(id);
          }
        }),
      );
      setItems((prev) => prev.map((m) => withPost(m, postCacheRef.current.get(postKey(m) ?? ''))));
    }
  }, []);

  const loadNotifications = useCallback(
    async (silent = false) => {
      if (!isAuthenticated) {
        setItems([]);
        setLoading(false);
        return;
      }
      if (!silent) {
        setLoading(true);
        setErrorMsg(null);
      }
      try {
        const [notifRes, reqRes]: any[] = await Promise.all([
          notificationsV2Api.list(0, PAGE),
          socialV2Api.getIncomingRequests().catch(() => null),
        ]);

        const rawList = rowsOf(notifRes);
        const parsed = rawList.map(normalizeNotification).filter(Boolean) as NotificationItem[];

        const reqList: any[] = Array.isArray(reqRes?.requests)
          ? reqRes.requests
          : Array.isArray(reqRes?.data)
            ? reqRes.data
            : Array.isArray(reqRes)
              ? reqRes
              : [];
        const reqItems: NotificationItem[] = reqList
          .filter((r: any) => r?.id && !parsed.some((p) => p.requestId === String(r.id)))
          .map((r: any) => ({
            id: `req-${r.id}`,
            requestId: String(r.id),
            type: 'follow_request' as const,
            targetType: 'user' as const,
            actorId: String(r.fromUser?.id || r.from_user_id || ''),
            actorName: String(r.fromUser?.name || r.fromUser?.username || 'User'),
            actorUsername: String(r.fromUser?.username || r.fromUser?.name || 'user'),
            actorAvatar: r.fromUser?.avatar ? String(r.fromUser.avatar) : null,
            postId: null,
            storyId: null,
            shotId: null,
            commentId: null,
            postThumb: null,
            postAuthorId: null,
            message: 'requested to follow you',
            isRead: false,
            createdAt: String(r.createdAt || r.created_at || new Date().toISOString()),
          }));

        const merged = [...reqItems, ...parsed]
          .map((m) => withPost(m, postCacheRef.current.get(postKey(m) ?? '')))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setErrorMsg(null);
        if (silent && pagedRef.current) {
          // A background refresh must not throw away the older pages already on screen.
          const fresh = new Set(merged.map((m) => m.id));
          const oldest = parsed.length ? Math.min(...parsed.map((p) => new Date(p.createdAt).getTime())) : Infinity;
          setItems((prev) => [
            ...merged,
            ...prev.filter((p) => !fresh.has(p.id) && new Date(p.createdAt).getTime() <= oldest),
          ]);
        } else {
          pagedRef.current = false;
          setItems(merged);
          setHasMore(rawList.length >= PAGE);
        }

        void loadPosts(merged);

        const serverUnread = Number(
          notifRes?.unreadCount ??
            notifRes?.unread_count ??
            merged.filter((i) => !i.isRead).length,
        );
        appStore.getState().setUnreadNotificationsCount(Number.isFinite(serverUnread) ? serverUnread : 0);
      } catch (err: any) {
        if (!silent) setErrorMsg(friendlyError(err, 'Unable to load notifications.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAuthenticated, loadPosts],
  );

  const loadMore = useCallback(() => {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    // The server counts from the newest one. Follow requests come from another list, so they don't count.
    notificationsV2Api
      .list(items.filter((i) => !i.requestId).length, PAGE)
      .then((res: any) => {
        const rawList = rowsOf(res);
        const parsed = (rawList.map(normalizeNotification).filter(Boolean) as NotificationItem[]).map((m) =>
          withPost(m, postCacheRef.current.get(postKey(m) ?? '')),
        );
        setItems((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...parsed.filter((p) => !seen.has(p.id))];
        });
        pagedRef.current = true;
        setHasMore(rawList.length >= PAGE);
        void loadPosts(parsed);
      })
      .catch(() => {})
      .finally(() => setLoadingMore(false));
  }, [hasMore, loadingMore, items, loadPosts]);

  useFocusEffect(
    useCallback(() => {
      loadNotifications();
      refreshFollowing();
      // New ones arrive live; this only catches what a dropped connection missed.
      const stopPolling = pollWhileActive(() => loadNotifications(true), 25_000);
      const offNew = realtime.on('notification:new', (payload: any) => {
        const item = normalizeNotification(payload?.notification ?? payload);
        if (!item) {
          loadNotifications(true);
          return;
        }
        setItems((prev) => {
          if (prev.some((p) => p.id === item.id)) return prev;
          return [item, ...prev];
        });
        void loadPosts([item]);
        appStore.getState().setUnreadNotificationsCount(
          appStore.getState().unreadNotificationsCount + (item.isRead ? 0 : 1),
        );
      });
      return () => {
        stopPolling();
        offNew();
      };
    }, [loadNotifications, loadPosts, refreshFollowing]),
  );

  const handleMarkAllRead = () => {
    readAllNotes();
    setItems((prev) => prev.map((it) => ({ ...it, isRead: true })));
    appStore.getState().setUnreadNotificationsCount(0);
    notificationsV2Api.markAllRead().catch(() => loadNotifications(true));
  };

  const markRead = (item: NotificationItem) => {
    if (item.isRead || item.requestId) return;
    if (item.eventId) return readNote(item.id);
    setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, isRead: true } : it)));
    appStore.getState().setUnreadNotificationsCount(Math.max(0, appStore.getState().unreadNotificationsCount - 1));
    notificationsV2Api.markRead(item.id).catch(() => {});
  };

  const handlePressNotification = async (item: NotificationItem) => {
    if (item.eventId) return openBooking(item);
    markRead(item);

    if (item.type === 'follow' || item.type === 'follow_request') {
      if (item.actorId) {
        if (authUser?.id && item.actorId === authUser.id) {
          router.push('/(tabs)/profile' as never);
        } else {
          router.push(`/user/${encodeURIComponent(item.actorId)}?name=${encodeURIComponent(item.actorName)}` as never);
        }
      }
      return;
    }

    const openStoryWithFallback = async (targetStoryId: string, cachedPost?: any) => {
      const activeOwner = orderedUsers.find((u) => u.items.some((it) => it.id === targetStoryId));
      if (activeOwner) {
        setOpenStory({ userId: activeOwner.userId, storyId: targetStoryId });
        return true;
      }
      let p = cachedPost || postCacheRef.current.get(targetStoryId);
      if (!p) {
        const res: any = await postsV2Api.getById(targetStoryId).catch(() => null);
        p = res?.post ?? res?.data ?? res;
      }
      if (p?.id) {
        const med = Array.isArray(p.media) ? p.media[0] : null;
        const url = String(med?.cdn_url || med?.url || med?.hls_url || med?.thumbnail_url || item.postThumb || '');
        const thumb = String(med?.thumbnail_url || med?.thumbnailUrl || url);
        const isVid = med?.kind === 'video' || /\.(mp4|mov|webm|m3u8)$/i.test(url);
        const ownerId = String(p.author?.id || p.authorId || item.postAuthorId || authUser?.id || 'story');
        if (url) {
          setOpenStory({
            userId: ownerId,
            storyId: String(p.id),
            customUser: {
              userId: ownerId,
              username: String(p.author?.username || p.author?.name || authUser?.username || 'Story'),
              avatar: p.author?.avatar ? { uri: String(p.author.avatar) } : authUser?.avatar ? { uri: String(authUser.avatar) } : null,
              isSelf: Boolean(authUser?.id && ownerId === String(authUser.id)),
              items: [
                {
                  id: String(p.id),
                  type: isVid ? 'video' : 'image',
                  media: { uri: url },
                  thumbnailUrl: thumb,
                  duration: isVid ? 15000 : 5000,
                  timestamp: 'Story',
                  viewsCount: Number(p.views_count ?? p.viewsCount ?? 0),
                  likesCount: Number(p.likes_count ?? p.likesCount ?? 0),
                  commentsCount: Number(p.comments_count ?? p.commentsCount ?? 0),
                },
              ],
            },
          });
          return true;
        }
      }
      return false;
    };

    // 1. Story like / comment -> open exact story in StoryViewer
    if (item.targetType === 'story' || item.storyId) {
      const targetStoryId = item.storyId || item.postId || '';
      if (targetStoryId && (await openStoryWithFallback(targetStoryId))) {
        return;
      }
      Alert.alert('Story Expired', 'This story is no longer active.');
      return;
    }

    const isCommentNotif = item.type === 'comment' || item.type === 'reply' || item.type === 'comment_like';
    /** Opens the Short or video, with its comments over it when the notification is about a comment. */
    const openVideo = (kind: 'short' | 'vision', id: string) => {
      const to = encodeURIComponent(id);
      router.push(`/(tabs)/shorts?tab=${kind === 'short' ? 'shorts' : 'vision'}&${kind}Id=${to}&openedAt=${Date.now()}` as never);
      if (isCommentNotif) openComments({ postId: id, commentId: item.commentId });
    };

    // 2. Shot like / comment -> open exact Shot in Shorts viewer
    if (item.targetType === 'short' || item.shotId) {
      const targetShotId = item.shotId || item.postId;
      if (targetShotId) {
        openVideo('short', targetShotId);
        return;
      }
    }

    // 3. Vision video -> open exact Vision player
    if (item.targetType === 'vision' && item.postId) {
      openVideo('vision', item.postId);
      return;
    }

    // 4 & 5. Post like / comment / reply / comment_like -> open exact post in ProfilePostsFeedModal,
    // and for comment notifications also open the comments sheet above the post feed
    if (item.postId) {
      try {
        let p = postCacheRef.current.get(item.postId);
        if (!p) {
          const res: any = await postsV2Api.getById(item.postId);
          p = res?.post ?? res?.data ?? res;
          if (p?.id) postCacheRef.current.set(String(p.id), p);
        }
        if (p?.id) {
          const pType = String(p.type || '').toLowerCase();
          if (pType === 'story') {
            if (await openStoryWithFallback(String(p.id), p)) return;
          }
          if (pType === 'short') {
            openVideo('short', String(p.id));
            return;
          }
          if (pType === 'vision') {
            openVideo('vision', String(p.id));
            return;
          }
          const med = Array.isArray(p.media) ? p.media[0] : null;
          const rawCap = String(p.caption || '').trim();
          const cleanCap = /^shared (via infliq|a new (post|story|short|video) on infliq)/i.test(rawCap) ? '' : rawCap;
          setOpenPostCommentMeta({ autoOpen: isCommentNotif, commentId: item.commentId });
          setOpenPostModal({
            id: String(p.id),
            authorId: String(p.author?.id || p.authorId || authUser?.id || ''),
            authorName: String(p.author?.name || p.author?.username || authUser?.name || 'Creator'),
            authorUsername: String(p.author?.username || p.author?.name || authUser?.username || 'creator'),
            authorAvatar: p.author?.avatar ? String(p.author.avatar) : authUser?.avatar ?? null,
            imageUrl: med?.cdn_url || med?.url || med?.thumbnail_url || item.postThumb || null,
            caption: cleanCap,
            likesCount: Number(p.likesCount ?? p.likes_count ?? 0),
            commentsCount: Number(p.commentsCount ?? p.comments_count ?? 0),
            sharesCount: Number(p.sharesCount ?? p.shares_count ?? 0),
            createdAt: p.createdAt || p.created_at,
          });
          return;
        }
      } catch {
        Alert.alert('Post Unavailable', 'This post may have been deleted.');
        return;
      }
      openComments({ postId: item.postId, commentId: item.commentId });
      return;
    }

    if (item.actorId) {
      router.push(`/user/${encodeURIComponent(item.actorId)}?name=${encodeURIComponent(item.actorName)}` as never);
    }
  };

  const handleDelete = (item: NotificationItem) => {
    if (item.eventId) return removeNote(item.id);
    if (item.requestId) return;
    setItems((prev) => prev.filter((it) => it.id !== item.id));
    if (!item.isRead) {
      appStore.getState().setUnreadNotificationsCount(
        Math.max(0, appStore.getState().unreadNotificationsCount - 1),
      );
    }
    notificationsV2Api.remove(item.id).catch(() => loadNotifications(true));
  };

  const eventsRef = useRef(events);
  eventsRef.current = events;
  const openBooking = async (item: NotificationItem) => {
    readNote(item.id);
    const has = () => eventsRef.current.some((e) => e.id === item.eventId);
    // Real events load with the globe, so they may not be here yet.
    if (!has()) {
      await refreshEvents();
      await new Promise<void>((r) => setTimeout(r, 50));
    }
    if (has()) setBookedTarget({ eventId: item.eventId! });
    else Alert.alert(item.actorUsername, 'This event is over or could not be loaded.');
  };

  const bookings = useMemo<NotificationItem[]>(
    () =>
      notes.map((n) => ({
        id: n.id,
        type: 'booking',
        targetType: 'unknown',
        actorId: '',
        actorName: n.title,
        actorUsername: n.title,
        actorAvatar: null,
        postId: null,
        storyId: null,
        shotId: null,
        commentId: null,
        postThumb: null,
        postAuthorId: null,
        message: `is booked. ${n.dateLabel} in ${n.city}`,
        isRead: n.read,
        createdAt: n.createdAt,
        eventId: n.eventId,
      })),
    [notes],
  );
  const allItems = useMemo(
    () =>
      bookings.length
        ? [...bookings, ...items].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        : items,
    [bookings, items],
  );

  const sections = useMemo(() => {
    const order: ('Today' | 'Yesterday' | 'This Week' | 'Earlier')[] = [
      'Today',
      'Yesterday',
      'This Week',
      'Earlier',
    ];
    const map = new Map<string, NotificationItem[]>();
    for (const key of order) map.set(key, []);
    for (const item of allItems) {
      map.get(getTimeBucket(item.createdAt))!.push(item);
    }
    return order
      .map((label) => ({ label, data: map.get(label)! }))
      .filter((sec) => sec.data.length > 0);
  }, [allItems]);

  const hasUnread = allItems.some((i) => !i.isRead);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.surfaceDefault }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      {!theme.isDark && (
        <LinearGradient
          pointerEvents="none"
          colors={['#E4E4E4', 'rgba(255,255,255,0)']}
          locations={[0.3, 0.95]}
          style={[styles.topFade, { height: insets.top + fx(140) }]}
        />
      )}

      {/* Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, fx(16)) + fx(6),
            borderBottomColor: borderCol,
          },
        ]}
      >
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/explore-screen' as never))}
          style={[styles.headerBtn, { backgroundColor: circleBg }]}
          accessibilityLabel="Back"
        >
          <ChevronLeft size={22} color={textPrimary} />
        </Pressable>

        <Text style={[styles.title, { color: textPrimary }]}>Notifications</Text>

        {hasUnread ? (
          <Pressable
            onPress={handleMarkAllRead}
            style={[styles.headerBtn, { backgroundColor: circleBg }]}
            accessibilityLabel="Mark all as read"
          >
            <CheckCheck size={19} color="#5F03FF" />
          </Pressable>
        ) : (
          <View style={{ width: fx(40) }} />
        )}
      </View>

      {loading ? (
        <NotificationsSkeleton />
      ) : errorMsg && allItems.length === 0 ? (
        <View style={styles.center}>
          <Text style={[styles.emptyTitle, { color: '#D92D20' }]}>
            {/No refresh token|Token refresh failed/i.test(errorMsg)
              ? 'Session expired. Please sign in again.'
              : errorMsg}
          </Text>
          <TouchableOpacity
            onPress={() =>
              /No refresh token|Token refresh failed/i.test(errorMsg)
                ? router.replace('/login' as never)
                : loadNotifications()
            }
            style={styles.retryBtn}
          >
            <Text style={styles.retryText}>
              {/No refresh token|Token refresh failed/i.test(errorMsg) ? 'Sign In' : 'Retry'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : allItems.length === 0 ? (
        <View style={styles.center}>
          <View style={[styles.emptyIcon, { backgroundColor: circleBg }]}>
            <Bell size={28} color={textSecondary} />
          </View>
          <Text style={[styles.emptyTitle, { color: textPrimary }]}>No notifications yet</Text>
          <Text style={[styles.emptySub, { color: textSecondary }]}>
            Likes, comments, replies, and new followers will appear here.
          </Text>
        </View>
      ) : (
        <Animated.View style={[{ flex: 1 }, settle]}>
        <RefreshShine active={refreshing} />
        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + fx(28) }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                failedRef.current.clear();
                loadNotifications(true);
              }}
              tintColor="#5F03FF"
            />
          }
          onScroll={({ nativeEvent }) => {
            const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
            if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 120) {
              loadMore();
            }
          }}
          scrollEventThrottle={250}
        >
          {sections.map((sec) => (
            <View key={sec.label} style={styles.section}>
              <View style={styles.pillWrap}>
                <View style={[styles.pill, { backgroundColor: circleBg }]}>
                  <Text style={[styles.pillText, { color: textPrimary }]}>{sec.label}</Text>
                </View>
              </View>

              {sec.data.map((item, index) => {
                const badge = badgeOf(item.type);
                const following = item.actorId ? isFollowing(item.actorId) : false;
                const reqAccepted = !!acceptedReq[item.id];
                const isOwnActor = Boolean(authUser?.id && item.actorId === authUser.id);
                return (
                  <RiseIn key={item.id} index={index}>
                  <Pressable
                    onPress={() => handlePressNotification(item)}
                    style={[styles.row, { backgroundColor: item.isRead ? 'transparent' : unreadBg }]}
                    accessibilityRole="button"
                  >
                    <View>
                      {item.eventId ? (
                        <View style={styles.bookingIcon}>
                          <CalendarCheck size={fx(22)} color="#FFFFFF" />
                        </View>
                      ) : item.actorAvatar ? (
                        <UserAvatar uri={item.actorAvatar} size={fx(48)} />
                      ) : (
                        <View style={[styles.emptyAvatar, { backgroundColor: emptyAvatarBg }]}>
                          <User size={fx(24)} color={textSecondary} strokeWidth={1.9} />
                        </View>
                      )}
                      <View
                        style={[
                          styles.badge,
                          { backgroundColor: badge.color, borderColor: item.isRead ? theme.colors.surfaceDefault : unreadBg },
                        ]}
                      >
                        {badge.icon ? (
                          <badge.icon size={fx(11)} color="#FFFFFF" strokeWidth={2.6} />
                        ) : (
                          <Image source={LIKE_ICON} tintColor="#FFFFFF" style={styles.likeIcon} contentFit="contain" />
                        )}
                      </View>
                    </View>

                    <View style={styles.rowCenter}>
                      <Text style={[styles.rowText, { color: textPrimary }]} numberOfLines={3}>
                        <Text style={styles.bold}>{item.actorUsername} </Text>
                        {trNotice(item.message)}
                      </Text>
                      <Text
                        style={[
                          styles.timeText,
                          item.isRead ? { color: textSecondary } : { color: newColor, fontFamily: infliqFonts.semiBold },
                        ]}
                      >
                        {formatNotifTime(item.createdAt)}
                        {item.isRead ? '' : ' · New'}
                      </Text>
                    </View>

                    {item.type === 'follow_request' && item.requestId ? (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={(e) => {
                          e.stopPropagation();
                          const next = !reqAccepted;
                          setAcceptedReq((m) => ({ ...m, [item.id]: next }));
                          if (next) socialV2Api.acceptRequest(item.requestId!).catch(() => {});
                          else socialV2Api.rejectRequest(item.requestId!).catch(() => {});
                        }}
                        style={[
                          styles.followBtn,
                          { backgroundColor: reqAccepted ? circleBg : '#5F03FF' },
                        ]}
                      >
                        <Text style={[styles.followBtnText, { color: reqAccepted ? textPrimary : '#FFFFFF' }]}>
                          {reqAccepted ? 'Accepted' : 'Accept'}
                        </Text>
                      </TouchableOpacity>
                    ) : item.type === 'follow' && item.actorId && !isOwnActor ? (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={(e) => {
                          e.stopPropagation();
                          toggleFollow({
                            id: item.actorId,
                            name: item.actorName,
                            handle: item.actorUsername,
                            about: '',
                            avatar: item.actorAvatar,
                          });
                        }}
                        style={[
                          styles.followBtn,
                          { backgroundColor: following ? circleBg : '#5F03FF' },
                        ]}
                      >
                        <Text style={[styles.followBtnText, { color: following ? textPrimary : '#FFFFFF' }]}>
                          {following ? 'Following' : 'Follow Back'}
                        </Text>
                      </TouchableOpacity>
                    ) : item.postThumb ? (
                      <View style={styles.thumb}>
                        <Image
                          source={{ uri: item.postThumb }}
                          style={StyleSheet.absoluteFill}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                        />
                        {item.isVideo ? (
                          <View style={styles.play}>
                            <Play size={fx(12)} color="#FFFFFF" fill="#FFFFFF" />
                          </View>
                        ) : null}
                      </View>
                    ) : null}

                    {item.requestId ? null : (
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          setMenuFor(item);
                        }}
                        hitSlop={6}
                        style={styles.more}
                        accessibilityRole="button"
                        accessibilityLabel="Notification options"
                      >
                        <Ellipsis size={fx(19)} color={textSecondary} />
                      </Pressable>
                    )}
                  </Pressable>
                  </RiseIn>
                );
              })}
            </View>
          ))}

          {loadingMore ? (
            <View style={{ paddingVertical: fx(16), alignItems: 'center' }}>
              <ActivityIndicator size="small" color="#5F03FF" />
            </View>
          ) : null}
        </ScrollView>
        </Animated.View>
      )}

      <Modal visible={!!menuFor} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setMenuFor(null)}>
        <Pressable style={styles.menuShade} onPress={() => setMenuFor(null)} accessibilityLabel="Close">
          <View style={[styles.menu, { backgroundColor: cardBg, paddingBottom: insets.bottom + fx(12) }]}>
            {menuFor && !menuFor.isRead ? (
              <Pressable
                accessibilityRole="button"
                style={styles.menuRow}
                onPress={() => {
                  markRead(menuFor);
                  setMenuFor(null);
                }}
              >
                <Check size={fx(20)} color={textPrimary} />
                <Text style={[styles.menuText, { color: textPrimary }]}>Mark as read</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              style={styles.menuRow}
              onPress={() => {
                if (menuFor) handleDelete(menuFor);
                setMenuFor(null);
              }}
            >
              <Trash2 size={fx(20)} color="#D92D20" />
              <Text style={[styles.menuText, { color: '#D92D20' }]}>Delete notification</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      <EventStack target={bookedTarget} onClose={() => setBookedTarget(null)} />

      <StoryViewer
        visible={!!openStory}
        initialUserId={openStory?.userId ?? null}
        initialStoryId={openStory?.storyId ?? null}
        customUser={openStory?.customUser ?? null}
        onClose={() => setOpenStory(null)}
      />

      <ProfilePostsFeedModal
        visible={!!openPostModal}
        title="Post"
        posts={openPostModal ? [openPostModal] : []}
        initialIndex={0}
        autoOpenComments={openPostCommentMeta.autoOpen}
        highlightCommentId={openPostCommentMeta.commentId}
        onClose={() => {
          setOpenPostModal(null);
          setOpenPostCommentMeta({ autoOpen: false, commentId: null });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bookingIcon: {
    width: fx(48),
    height: fx(48),
    borderRadius: fx(24),
    backgroundColor: '#12B76A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: fx(16),
    paddingBottom: fx(12),
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBtn: {
    width: fx(40),
    height: fx(40),
    borderRadius: fx(20),
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(19),
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: fx(32),
    gap: fx(10),
  },
  emptyIcon: {
    width: fx(64),
    height: fx(64),
    borderRadius: fx(32),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: fx(4),
  },
  emptyTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(17),
    textAlign: 'center',
  },
  emptySub: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(13.5),
    textAlign: 'center',
    lineHeight: fx(19),
  },
  retryBtn: {
    backgroundColor: '#5F03FF',
    paddingHorizontal: fx(18),
    paddingVertical: fx(9),
    borderRadius: fx(18),
  },
  retryText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(13),
    color: '#FFFFFF',
  },
  section: {
    paddingTop: fx(14),
  },
  pillWrap: {
    alignItems: 'center',
    marginBottom: fx(8),
  },
  pill: {
    paddingHorizontal: fx(16),
    paddingVertical: fx(6),
    borderRadius: fx(20),
  },
  pillText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(13),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(12),
    paddingLeft: fx(16),
    paddingRight: fx(8),
    paddingVertical: fx(12),
    marginBottom: 2,
  },
  emptyAvatar: {
    width: fx(48),
    height: fx(48),
    borderRadius: fx(24),
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    right: -fx(4),
    bottom: -fx(2),
    width: fx(23),
    height: fx(23),
    borderRadius: fx(12),
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  likeIcon: { width: fx(13), height: fx(13) },
  rowCenter: { flex: 1, minWidth: 0, paddingLeft: fx(2) },
  rowText: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(15),
    lineHeight: fx(21),
  },
  bold: { fontFamily: infliqFonts.bold },
  timeText: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(13),
    lineHeight: fx(19),
  },
  more: { width: fx(36), height: fx(36), alignItems: 'center', justifyContent: 'center' },
  play: { position: 'absolute', right: fx(4), top: fx(4) },
  menuShade: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(12,14,28,0.5)' },
  menu: { borderTopLeftRadius: fx(22), borderTopRightRadius: fx(22), paddingTop: fx(12) },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: fx(14), paddingHorizontal: fx(22), paddingVertical: fx(15) },
  menuText: { fontFamily: infliqFonts.semiBold, fontSize: fx(15.5) },
  followBtn: {
    paddingHorizontal: fx(12),
    paddingVertical: fx(7),
    borderRadius: fx(14),
  },
  followBtnText: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(12),
  },
  thumb: {
    width: fx(48),
    height: fx(48),
    borderRadius: fx(10),
    overflow: 'hidden',
  },
});
