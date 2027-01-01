import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { Bell, CalendarCheck, CheckCheck, ChevronLeft, Trash2 } from 'lucide-react-native';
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
import { pollWhileActive } from '../services/poll';
import { realtime } from '../services/realtimeClient';
import { appStore } from '../store';
import { fx, infliqFonts, useTheme } from '../theme';

type NotifType = 'like' | 'comment' | 'reply' | 'comment_like' | 'follow' | 'follow_request' | 'booking' | 'other';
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
  if (!Number.isFinite(diffMs) || diffMs < 60000) return 'now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  return `${Math.floor(days / 7)}w`;
}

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
  const resolvedPostId = n.postId || n.post_id || post.id || n.targetId || n.target_id;
  const resolvedStoryId = n.storyId || n.story_id || (targetType === 'story' ? resolvedPostId : null);
  const resolvedShotId = n.shotId || n.shot_id || (targetType === 'short' ? resolvedPostId : null);

  let fallbackMsg = 'interacted with you.';
  if (type === 'comment_like') fallbackMsg = 'liked your comment.';
  else if (type === 'like') {
    if (targetType === 'story') fallbackMsg = 'liked your story.';
    else if (targetType === 'short') fallbackMsg = 'liked your Short.';
    else fallbackMsg = 'liked your post.';
  } else if (type === 'comment') {
    if (targetType === 'story') fallbackMsg = n.commentPreview ? `replied to your story: ${n.commentPreview}` : 'commented on your story.';
    else fallbackMsg = n.commentPreview ? `commented: ${n.commentPreview}` : 'commented on your post.';
  } else if (type === 'reply') fallbackMsg = n.commentPreview ? `replied: ${n.commentPreview}` : 'replied to your comment.';
  else if (type === 'follow') fallbackMsg = 'started following you.';
  else if (type === 'follow_request') fallbackMsg = 'requested to follow you.';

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
    message: String(n.message || n.body || fallbackMsg),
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
  const [nextCursor, setNextCursor] = useState<string | null>(null);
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
  const pagedRef = useRef(false);

  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#101828';
  const textSecondary = theme.isDark ? theme.colors.textSecondary : '#667085';
  const cardBg = theme.isDark ? theme.colors.surfaceCard : '#FFFFFF';
  const unreadBg = theme.isDark ? 'rgba(95, 3, 255, 0.14)' : 'rgba(95, 3, 255, 0.06)';
  const circleBg = theme.isDark ? theme.colors.surfaceElevated : '#F3F4F6';
  const borderCol = theme.isDark ? theme.colors.borderSubtle : '#EAECF0';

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
          notificationsV2Api.list(undefined, 30),
          socialV2Api.getIncomingRequests().catch(() => null),
        ]);

        const rawList: any[] = Array.isArray(notifRes?.notifications)
          ? notifRes.notifications
          : Array.isArray(notifRes?.data)
            ? notifRes.data
            : Array.isArray(notifRes)
              ? notifRes
              : [];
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
            message: 'requested to follow you.',
            isRead: false,
            createdAt: String(r.createdAt || r.created_at || new Date().toISOString()),
          }));

        const merged = [...reqItems, ...parsed].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
        setErrorMsg(null);
        const cursor = notifRes?.nextCursor ?? notifRes?.cursor ?? null;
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
          setNextCursor(cursor);
        }

        // Hydrate missing thumbnails & target types for post/story/shot notifications
        const idsToFetch = Array.from(
          new Set(
            merged
              .filter((m) => (m.postId || m.storyId || m.shotId) && (!m.postThumb || m.targetType === 'unknown'))
              .map((m) => String(m.postId || m.storyId || m.shotId)),
          ),
        ).filter((id) => !postCacheRef.current.has(id));
        if (idsToFetch.length > 0) {
          Promise.all(
            idsToFetch.slice(0, 15).map((id) =>
              postsV2Api
                .getById(id)
                .then((res: any) => {
                  const p = res?.post ?? res?.data ?? res;
                  if (p?.id) postCacheRef.current.set(String(p.id), p);
                })
                .catch(() => {}),
            ),
          ).then(() => {
            setItems((prev) =>
              prev.map((m) => {
                const key = m.postId || m.storyId || m.shotId;
                const p = key ? postCacheRef.current.get(key) : null;
                if (!p) return m;
                const med = Array.isArray(p.media) ? p.media[0] : null;
                const thumb = med?.thumbnail_url || med?.cdn_url || med?.url || m.postThumb;
                const pType = String(p.type || '').toLowerCase();
                const nextTarget: TargetKind =
                  pType === 'story'
                    ? 'story'
                    : pType === 'short'
                      ? 'short'
                      : pType === 'vision'
                        ? 'vision'
                        : m.targetType !== 'unknown'
                          ? m.targetType
                          : 'post';
                let nextMsg = m.message;
                if (nextTarget === 'story' && m.type === 'like') nextMsg = 'liked your story.';
                else if (nextTarget === 'story' && m.type === 'comment' && !m.commentPreview) nextMsg = 'replied to your story.';
                return {
                  ...m,
                  postThumb: thumb ? String(thumb) : m.postThumb,
                  targetType: nextTarget,
                  message: nextMsg,
                  postAuthorId: p.author?.id || p.authorId ? String(p.author?.id || p.authorId) : m.postAuthorId,
                  storyId: nextTarget === 'story' ? String(p.id) : m.storyId,
                  shotId: nextTarget === 'short' ? String(p.id) : m.shotId,
                };
              }),
            );
          });
        }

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
    [isAuthenticated],
  );

  const loadMore = useCallback(() => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    notificationsV2Api
      .list(nextCursor, 30)
      .then((res: any) => {
        const rawList: any[] = Array.isArray(res?.notifications)
          ? res.notifications
          : Array.isArray(res?.data)
            ? res.data
            : Array.isArray(res)
              ? res
              : [];
        const parsed = rawList.map(normalizeNotification).filter(Boolean) as NotificationItem[];
        setItems((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...parsed.filter((p) => !seen.has(p.id))];
        });
        pagedRef.current = true;
        setNextCursor(res?.nextCursor ?? res?.cursor ?? null);
      })
      .catch(() => {})
      .finally(() => setLoadingMore(false));
  }, [nextCursor, loadingMore]);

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
        appStore.getState().setUnreadNotificationsCount(
          appStore.getState().unreadNotificationsCount + (item.isRead ? 0 : 1),
        );
      });
      return () => {
        stopPolling();
        offNew();
      };
    }, [loadNotifications, refreshFollowing]),
  );

  const handleMarkAllRead = () => {
    readAllNotes();
    setItems((prev) => prev.map((it) => ({ ...it, isRead: true })));
    appStore.getState().setUnreadNotificationsCount(0);
    notificationsV2Api.markAllRead().catch(() => loadNotifications(true));
  };

  const handlePressNotification = async (item: NotificationItem) => {
    if (item.eventId) return openBooking(item);
    if (!item.isRead && !item.requestId) {
      setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, isRead: true } : it)));
      appStore.getState().setUnreadNotificationsCount(
        Math.max(0, appStore.getState().unreadNotificationsCount - 1),
      );
      notificationsV2Api.markRead(item.id).catch(() => {});
    }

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
        message: `is booked. ${n.dateLabel} in ${n.city}.`,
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
        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + fx(28) }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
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

              {sec.data.map((item) => {
                const following = item.actorId ? isFollowing(item.actorId) : false;
                const reqAccepted = !!acceptedReq[item.id];
                const isOwnActor = Boolean(authUser?.id && item.actorId === authUser.id);
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => handlePressNotification(item)}
                    style={[
                      styles.row,
                      {
                        backgroundColor: item.isRead ? cardBg : unreadBg,
                        borderBottomColor: borderCol,
                      },
                    ]}
                  >
                    <View style={styles.avatarWrap}>
                      {item.eventId ? (
                        <View style={styles.bookingIcon}>
                          <CalendarCheck size={fx(22)} color="#FFFFFF" />
                        </View>
                      ) : (
                        <UserAvatar uri={item.actorAvatar} size={fx(46)} />
                      )}
                      {!item.isRead ? <View style={styles.unreadDot} /> : null}
                    </View>

                    <View style={styles.rowCenter}>
                      <Text style={[styles.rowText, { color: textPrimary }]} numberOfLines={2}>
                        <Text style={styles.bold}>{item.actorUsername} </Text>
                        <Text style={{ color: textSecondary }}>{item.message}</Text>
                        <Text style={[styles.timeText, { color: textSecondary }]}>
                          {' '}
                          {formatNotifTime(item.createdAt)}
                        </Text>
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
                      <Image
                        source={{ uri: item.postThumb }}
                        style={styles.thumb}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                      />
                    ) : (
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          handleDelete(item);
                        }}
                        hitSlop={8}
                        accessibilityLabel="Delete notification"
                      >
                        <Trash2 size={16} color={textSecondary} />
                      </Pressable>
                    )}
                  </Pressable>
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
      )}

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
    width: fx(46),
    height: fx(46),
    borderRadius: fx(23),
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
    paddingHorizontal: fx(16),
    paddingVertical: fx(12),
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  avatarWrap: {
    position: 'relative',
  },
  unreadDot: {
    position: 'absolute',
    right: -1,
    top: -1,
    width: fx(10),
    height: fx(10),
    borderRadius: fx(5),
    backgroundColor: '#5F03FF',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  rowCenter: {
    flex: 1,
  },
  rowText: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(13.5),
    lineHeight: fx(19),
  },
  bold: {
    fontFamily: infliqFonts.bold,
  },
  timeText: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(12),
  },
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
    width: fx(44),
    height: fx(44),
    borderRadius: fx(8),
  },
});
