import { tr } from '../../i18n/app';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Eye, Heart, MessageCircle, MoreVertical, Plus, Send, Trash2, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { StoryUser, StoryViewerUser } from '../../data/stories';
import { useAuth } from '../../hooks/useAuth';
import { ReportModal } from '../safety/ReportModal';
import { useFollowing } from '../../hooks/useFollowing';
import { useStories } from '../../hooks/useStories';
import { engagementV2Api, postsV2Api } from '../../services/infliqApi';
import { pollWhileActive } from '../../services/poll';
import { realtime } from '../../services/realtimeClient';
import { infliqFonts } from '../../theme';
import { UserAvatar } from '../ui/UserAvatar';
import { ShareToFriendsModal, type ShareTargetItem } from '../ui/ShareToFriendsModal';
import { StoryHeader } from './StoryHeader';
import { StoryLoveBurst } from './StoryLoveBurst';
import { StoryMedia } from './StoryMedia';
import { StoryMessageInput } from './StoryMessageInput';
import { StoryProgressBar } from './StoryProgressBar';

export interface HighlightViewerConfig {
  highlightId: string;
  title: string;
  isOwner: boolean;
  onAddStories: () => void;
  onEditHighlight: () => void;
  onEditCover: () => void;
  onRemoveStory: (storyId: string) => Promise<void> | void;
  onDeleteHighlight: () => Promise<void> | void;
}

interface Props {
  visible: boolean;
  initialUserId: string | null;
  initialStoryId?: string | null;
  customUser?: StoryUser | null;
  highlightConfig?: HighlightViewerConfig | null;
  onClose: () => void;
}

export function StoryViewer({ visible, initialUserId, initialStoryId, customUser, highlightConfig, onClose }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const { user: authUser } = useAuth();
  const { isFollowing, toggleFollow, refreshFollowing } = useFollowing();
  const { orderedUsers, viewedStoryIds, likedStoryIds, markStoryViewed, toggleLikeStory, refreshStories } = useStories();

  // Snapshot user order while viewer is open so background re-ordering doesn't shift indices mid-session.
  const [sessionUsers, setSessionUsers] = useState<StoryUser[]>([]);
  const [userIndex, setUserIndex] = useState(0);
  const [storyIndex, setStoryIndex] = useState(0);
  const [manualPaused, setManualPaused] = useState(false);
  const [holdPaused, setHoldPaused] = useState(false);
  const [inputPaused, setInputPaused] = useState(false);
  const [shareItem, setShareItem] = useState<ShareTargetItem | null>(null);
  const [appPaused, setAppPaused] = useState(false);
  const [viewersOpen, setViewersOpen] = useState(false);
  const [storyReportOpen, setStoryReportOpen] = useState(false);
  const [highlightMenuOpen, setHighlightMenuOpen] = useState(false);
  const [highlightCommentOpen, setHighlightCommentOpen] = useState(false);
  const [viewersLoading, setViewersLoading] = useState(false);
  const [viewersList, setViewersList] = useState<StoryViewerUser[]>([]);
  const [viewsCount, setViewsCount] = useState(0);
  const [viewersCount, setViewersCount] = useState(0);
  const [likesCount, setLikesCount] = useState(0);
  const [commentsCount, setCommentsCount] = useState(0);
  const [loveBurstKey, setLoveBurstKey] = useState(0);
  const [muted, setMuted] = useState(false);
  const lastTapRef = useRef(0);
  const seenLikerIdsRef = useRef<Set<string>>(new Set());
  const baselineLoadedForStoryRef = useRef<string | null>(null);
  const recordedViewIdsRef = useRef<Set<string>>(new Set());

  const progress = useRef(new Animated.Value(0)).current;
  const progressValueRef = useRef(0);
  const animRef = useRef<Animated.CompositeAnimation | null>(null);
  const advancingRef = useRef(false);

  useEffect(() => {
    const id = progress.addListener(({ value }) => {
      progressValueRef.current = value;
    });
    return () => progress.removeListener(id);
  }, [progress]);

  // Pause when app/browser tab becomes inactive
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      setAppPaused(state !== 'active');
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!visible) {
      animRef.current?.stop();
      advancingRef.current = false;
      setLoveBurstKey(0);
      seenLikerIdsRef.current.clear();
      baselineLoadedForStoryRef.current = null;
      setManualPaused(false);
      setHoldPaused(false);
      setInputPaused(false);
      setHighlightMenuOpen(false);
      setHighlightCommentOpen(false);
      return;
    }
    if (customUser) {
      setSessionUsers([customUser]);
      setUserIndex(0);
      setStoryIndex(0);
      progress.setValue(0);
      progressValueRef.current = 0;
      advancingRef.current = false;
      return;
    }
    const isOpeningOwn = Boolean(authUser?.id && initialUserId && initialUserId === authUser.id);
    const list = isOpeningOwn
      ? orderedUsers.filter((u) => u.userId === authUser!.id)
      : initialUserId
        ? orderedUsers.filter((u) => !authUser?.id || u.userId !== authUser.id)
        : [...orderedUsers];
    setSessionUsers(list);
    const startIdx = initialUserId ? Math.max(0, list.findIndex((u) => u.userId === initialUserId)) : 0;
    const startUser = list[startIdx];
    const firstUnseen =
      startUser && !isOpeningOwn
        ? startUser.items.findIndex((it) => !viewedStoryIds[it.id])
        : 0;
    const exactStoryIdx =
      initialStoryId && startUser
        ? startUser.items.findIndex((it) => it.id === initialStoryId)
        : -1;
    setUserIndex(startIdx);
    setStoryIndex(exactStoryIdx >= 0 ? exactStoryIdx : firstUnseen >= 0 ? firstUnseen : 0);
    progress.setValue(0);
    progressValueRef.current = 0;
    advancingRef.current = false;
    refreshFollowing();
  }, [visible, initialUserId, customUser, progress]); // eslint-disable-line react-hooks/exhaustive-deps

  const currentUser = sessionUsers[userIndex];
  const currentItem = currentUser?.items[storyIndex];
  const isOwnStory = Boolean(authUser?.id && currentUser?.userId === authUser.id);
  const paused = manualPaused || holdPaused || inputPaused || appPaused || viewersOpen || highlightMenuOpen || highlightCommentOpen;

  const parseViewersPayload = useCallback(
    (
      viewersRes: any,
      postRes?: any,
      likesRes?: any,
      commentsRes?: any,
      metricsRes?: any,
      fallback?: StoryViewerUser[],
    ) => {
      const post = postRes?.post ?? postRes;
      const rawViewers: any[] = Array.isArray(viewersRes?.viewers)
        ? viewersRes.viewers
        : Array.isArray(viewersRes?.users)
          ? viewersRes.users
          : Array.isArray(viewersRes?.data)
            ? viewersRes.data
            : Array.isArray(viewersRes)
              ? viewersRes
              : Array.isArray(post?.viewers)
                ? post.viewers
                : Array.isArray(post?.viewedBy)
                  ? post.viewedBy
                  : Array.isArray(post?.views)
                    ? post.views
                    : fallback ?? [];
      const rawLikes: any[] = Array.isArray(likesRes?.likes)
        ? likesRes.likes
        : Array.isArray(likesRes?.users)
          ? likesRes.users
          : Array.isArray(likesRes?.data)
            ? likesRes.data
            : Array.isArray(likesRes)
              ? likesRes
              : [];
      const rawComments: any[] = Array.isArray(commentsRes?.comments)
        ? commentsRes.comments
        : Array.isArray(commentsRes?.data)
          ? commentsRes.data
          : Array.isArray(commentsRes)
            ? commentsRes
            : [];

      const merged = new Map<string, StoryViewerUser>();
      for (const v of rawViewers) {
        const u = v?.user ?? v?.viewer ?? v;
        const uid = String(u?.id || u?.userId || v?.userId || v?.viewer_id || '');
        if (!uid || merged.has(uid)) continue;
        merged.set(uid, {
          id: uid,
          name: String(u?.name || u?.username || 'User'),
          username: String(u?.username || 'user'),
          avatar: u?.avatar ? String(u.avatar) : null,
          viewedAt: String(v?.viewedAt || v?.viewed_at || v?.createdAt || v?.created_at || ''),
          liked: Boolean(v?.liked),
          commentText: v?.commentText ? String(v.commentText) : undefined,
        });
      }

      for (const l of rawLikes) {
        const u = l?.user ?? l;
        const uid = String(u?.id || u?.userId || l?.userId || '');
        if (!uid) continue;
        const existing = merged.get(uid);
        if (existing) {
          existing.liked = true;
        } else {
          merged.set(uid, {
            id: uid,
            name: String(u?.name || u?.username || 'User'),
            username: String(u?.username || 'user'),
            avatar: u?.avatar ? String(u.avatar) : null,
            liked: true,
          });
        }
      }

      for (const c of rawComments) {
        const u = c?.author ?? c?.user ?? {};
        const uid = String(u?.id || u?.userId || c?.authorId || c?.userId || '');
        const text = String(c?.body || c?.content || c?.text || '');
        const cid = c?.id ? String(c.id) : undefined;
        if (!uid || !text) continue;
        const existing = merged.get(uid);
        if (existing) {
          if (!existing.commentText) {
            existing.commentText = text;
            existing.commentId = cid;
          }
        } else {
          merged.set(uid, {
            id: uid,
            name: String(u?.name || u?.username || 'User'),
            username: String(u?.username || 'user'),
            avatar: u?.avatar ? String(u.avatar) : null,
            commentText: text,
            commentId: cid,
          });
        }
      }

      const list = Array.from(merged.values()).filter(
        (v) => !authUser?.id || String(v.id) !== String(authUser.id),
      );
      const itemMetrics = currentItem?.id ? metricsRes?.metrics?.[currentItem.id] : null;
      const vCount = Number(viewersRes?.viewersCount ?? viewersRes?.viewers_count ?? list.length);
      const uniqueViews = Math.max(vCount, list.length);
      const lCount = Number(itemMetrics?.likesCount ?? post?.likes_count ?? rawLikes.length);
      const cCount = Number(commentsRes?.totalComments ?? itemMetrics?.commentsCount ?? post?.comments_count ?? rawComments.length);
      return {
        list,
        viewersCount: uniqueViews,
        viewsCount: uniqueViews,
        likesCount: Math.max(lCount, rawLikes.length),
        commentsCount: Math.max(cCount, rawComments.length),
      };
    },
    [currentItem?.id],
  );

  // Preload next 2-3 upcoming story images for smooth zero-blank transitions
  useEffect(() => {
    if (!visible || !currentUser) return;
    const upcoming: string[] = [];
    for (let i = storyIndex + 1; i <= Math.min(storyIndex + 3, currentUser.items.length - 1); i++) {
      const st = currentUser.items[i];
      if (st?.type === 'image' && typeof st.media === 'object' && 'uri' in st.media && st.media.uri) {
        upcoming.push(String(st.media.uri));
      } else if (st?.thumbnailUrl) {
        upcoming.push(st.thumbnailUrl);
      }
    }
    const nextUser = sessionUsers[userIndex + 1];
    if (upcoming.length < 3 && nextUser?.items[0]) {
      const st = nextUser.items[0];
      if (st.type === 'image' && typeof st.media === 'object' && 'uri' in st.media && st.media.uri) {
        upcoming.push(String(st.media.uri));
      } else if (st.thumbnailUrl) {
        upcoming.push(st.thumbnailUrl);
      }
    }
    if (upcoming.length > 0) {
      Image.prefetch(upcoming).catch(() => {});
    }
  }, [visible, currentUser, storyIndex, userIndex, sessionUsers]);

  const fetchOwnerInsights = useCallback(
    (showSpinner: boolean) => {
      if (!currentItem) return;
      if (showSpinner) setViewersLoading(true);
      Promise.all([
        isOwnStory ? postsV2Api.getViewers(currentItem.id).catch(() => null) : Promise.resolve(null),
        postsV2Api.getById(currentItem.id).catch(() => null),
        engagementV2Api.getPostLikes(currentItem.id).catch(() => null),
        engagementV2Api.getStoryComments(currentItem.id).catch(() => engagementV2Api.getComments(currentItem.id, 'newest').catch(() => null)),
        engagementV2Api.batchMetrics([currentItem.id]).catch(() => null),
      ])
        .then(([viewersRes, postRes, likesRes, commentsRes, metricsRes]: any[]) => {
          const parsed = parseViewersPayload(
            viewersRes,
            postRes,
            likesRes,
            commentsRes,
            metricsRes,
            currentItem.viewers,
          );
          setViewsCount(Math.max(parsed.viewsCount, currentItem.viewsCount ?? 0));
          setViewersCount(parsed.viewersCount);
          setLikesCount(parsed.likesCount);
          setCommentsCount(parsed.commentsCount);
          setViewersList(parsed.list);

          const currentLikers = parsed.list.filter((u) => u.liked && u.id);
          if (baselineLoadedForStoryRef.current !== currentItem.id) {
            baselineLoadedForStoryRef.current = currentItem.id;
            seenLikerIdsRef.current = new Set(currentLikers.map((u) => u.id));
            if (parsed.likesCount > 0 || currentLikers.length > 0) {
              setLoveBurstKey((k) => k + 1);
            }
          } else {
            let hasNewLike = false;
            for (const u of currentLikers) {
              if (!seenLikerIdsRef.current.has(u.id)) {
                seenLikerIdsRef.current.add(u.id);
                if (!authUser?.id || u.id !== authUser.id) {
                  hasNewLike = true;
                }
              }
            }
            if (hasNewLike) {
              setLoveBurstKey((k) => k + 1);
            }
          }
        })
        .finally(() => {
          if (showSpinner) setViewersLoading(false);
        });
    },
    [currentItem, parseViewersPayload, authUser?.id],
  );

  useEffect(() => {
    if (!visible || !currentItem) return;
    setLoveBurstKey(0);
    const initialUnique = currentItem.viewersCount ?? currentItem.viewers?.length ?? currentItem.viewsCount ?? 0;
    setViewsCount(initialUnique);
    setViewersCount(initialUnique);
    setLikesCount(currentItem.likesCount ?? 0);
    setCommentsCount(currentItem.commentsCount ?? 0);
    setViewersList(currentItem.viewers ?? []);
    if (!isOwnStory) {
      const viewKey = `${authUser?.id || 'anon'}:${currentItem.id}`;
      if (!recordedViewIdsRef.current.has(viewKey)) {
        recordedViewIdsRef.current.add(viewKey);
        postsV2Api
          .incrementView(currentItem.id)
          .then((res: any) => {
            const unique =
              typeof res?.viewersCount === 'number'
                ? res.viewersCount
                : typeof res?.viewers_count === 'number'
                  ? res.viewers_count
                  : typeof res?.viewsCount === 'number'
                    ? res.viewsCount
                    : undefined;
            if (typeof unique === 'number') {
              setViewsCount(unique);
              setViewersCount(unique);
            }
          })
          .catch(() => {
            recordedViewIdsRef.current.delete(viewKey);
          });
      }
    } else {
      baselineLoadedForStoryRef.current = null;
      seenLikerIdsRef.current.clear();
      fetchOwnerInsights(false);
    }
  }, [visible, currentItem, isOwnStory, fetchOwnerInsights]);

  // Event-driven real-time like listener + background sync while owner watches their story
  useEffect(() => {
    if (!visible || !isOwnStory || !currentItem) return;
    const stopPolling = pollWhileActive(() => fetchOwnerInsights(false), 10_000);
    const handleLikeEvent = (payload: any) => {
      const targetId = String(payload?.postId || payload?.storyId || '');
      const actorId = String(payload?.userId || payload?.actorId || payload?.actorUserId || '');
      if (targetId !== currentItem.id || !actorId || actorId === authUser?.id) return;
      if (seenLikerIdsRef.current.has(actorId)) return;
      seenLikerIdsRef.current.add(actorId);
      setLoveBurstKey((k) => k + 1);
      fetchOwnerInsights(false);
    };
    const offLike = realtime.on('post:like', handleLikeEvent);
    const offNotif = realtime.on('notification:new', (payload: any) => {
      const n = payload?.notification ?? payload;
      if (String(n?.type || '').toLowerCase().includes('like')) {
        handleLikeEvent(n);
      }
    });
    return () => {
      stopPolling();
      offLike();
      offNotif();
    };
  }, [visible, isOwnStory, currentItem, authUser?.id, fetchOwnerInsights]);

  const openViewers = useCallback(() => {
    if (!currentItem || !isOwnStory) return;
    setViewersOpen(true);
    fetchOwnerInsights(true);
  }, [currentItem, isOwnStory, fetchOwnerInsights]);

  // Mark current story viewed when displayed and unlock navigation for the new item
  useEffect(() => {
    advancingRef.current = false;
    if (visible && currentItem) {
      markStoryViewed(currentItem.id);
    }
  }, [visible, currentItem, markStoryViewed]);

  const goNextStory = useCallback(() => {
    if (!currentUser || advancingRef.current) return;
    advancingRef.current = true;
    animRef.current?.stop();
    progress.setValue(0);
    progressValueRef.current = 0;
    if (storyIndex + 1 < currentUser.items.length) {
      setStoryIndex((i) => i + 1);
    } else if (userIndex + 1 < sessionUsers.length) {
      const nextIdx = userIndex + 1;
      const nextUser = sessionUsers[nextIdx];
      const firstUnseen = nextUser ? nextUser.items.findIndex((it) => !viewedStoryIds[it.id]) : 0;
      setUserIndex(nextIdx);
      setStoryIndex(firstUnseen >= 0 ? firstUnseen : 0);
    } else {
      onClose();
    }
  }, [currentUser, storyIndex, userIndex, sessionUsers, viewedStoryIds, progress, onClose]);

  const goPrevStory = useCallback(() => {
    if (!currentUser || advancingRef.current) return;
    advancingRef.current = true;
    animRef.current?.stop();
    progress.setValue(0);
    progressValueRef.current = 0;
    if (storyIndex > 0) {
      setStoryIndex((i) => i - 1);
    } else if (userIndex > 0) {
      const prevIdx = userIndex - 1;
      const prevUser = sessionUsers[prevIdx];
      setUserIndex(prevIdx);
      setStoryIndex(Math.max(0, (prevUser?.items.length ?? 1) - 1));
    } else {
      advancingRef.current = false;
      setStoryIndex(0);
    }
  }, [currentUser, storyIndex, userIndex, sessionUsers, progress]);

  const goNextUser = useCallback(() => {
    if (advancingRef.current) return;
    advancingRef.current = true;
    animRef.current?.stop();
    progress.setValue(0);
    progressValueRef.current = 0;
    if (userIndex + 1 < sessionUsers.length) {
      const nextIdx = userIndex + 1;
      const nextUser = sessionUsers[nextIdx];
      const firstUnseen = nextUser ? nextUser.items.findIndex((it) => !viewedStoryIds[it.id]) : 0;
      setUserIndex(nextIdx);
      setStoryIndex(firstUnseen >= 0 ? firstUnseen : 0);
    } else {
      onClose();
    }
  }, [userIndex, sessionUsers, viewedStoryIds, progress, onClose]);

  const goPrevUser = useCallback(() => {
    if (advancingRef.current) return;
    advancingRef.current = true;
    animRef.current?.stop();
    progress.setValue(0);
    progressValueRef.current = 0;
    if (userIndex > 0) {
      setUserIndex((u) => u - 1);
      setStoryIndex(0);
    } else {
      advancingRef.current = false;
      setStoryIndex(0);
    }
  }, [userIndex, progress]);

  // Automatic playback + progress bar animation with pause/resume
  useEffect(() => {
    if (!visible || !currentItem) return;
    animRef.current?.stop();

    if (paused) return;

    const remainingRatio = Math.max(0, 1 - progressValueRef.current);
    const remainingMs = Math.max(120, Math.round((currentItem.duration || 5000) * remainingRatio));

    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: remainingMs,
      useNativeDriver: false,
    });
    animRef.current = anim;
    anim.start(({ finished }) => {
      if (finished) {
        goNextStory();
      }
    });

    return () => {
      anim.stop();
    };
  }, [visible, currentItem, paused, progress, goNextStory]);

  // Gesture handling: separate tap (left/right story) vs hold (pause) vs swipe (left/right person)
  const pressStartRef = useRef(0);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const swipedRef = useRef(false);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 || Math.abs(g.dy) > 12,
        onPanResponderGrant: () => {
          pressStartRef.current = Date.now();
          swipedRef.current = false;
          if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
          holdTimerRef.current = setTimeout(() => {
            setHoldPaused(true);
          }, 180);
        },
        onPanResponderMove: (_, g) => {
          if (Math.abs(g.dx) > 18 && holdTimerRef.current) {
            clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
          }
        },
        onPanResponderRelease: (e, g) => {
          if (holdTimerRef.current) {
            clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
          }
          setHoldPaused(false);

          const isHorizontalSwipe = Math.abs(g.dx) > 45 && Math.abs(g.dx) > Math.abs(g.dy);
          if (isHorizontalSwipe) {
            swipedRef.current = true;
            if (g.dx < 0) goNextUser();
            else goPrevUser();
            return;
          }

          if (isOwnStory && g.dy < -45 && Math.abs(g.dy) > Math.abs(g.dx)) {
            swipedRef.current = true;
            openViewers();
            return;
          }

          const elapsed = Date.now() - pressStartRef.current;
          if (elapsed < 240 && Math.abs(g.dx) < 15 && Math.abs(g.dy) < 15) {
            const now = Date.now();
            if (!isOwnStory && now - lastTapRef.current < 260 && currentItem) {
              lastTapRef.current = 0;
              setLoveBurstKey((k) => k + 1);
              if (!likedStoryIds[currentItem.id]) {
                toggleLikeStory(currentItem.id);
              }
              return;
            }
            lastTapRef.current = now;
            const x = e.nativeEvent.locationX;
            if (x <= screenW * 0.35) goPrevStory();
            else goNextStory();
          }
        },
        onPanResponderTerminate: () => {
          if (holdTimerRef.current) {
            clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
          }
          setHoldPaused(false);
        },
      }),
    [screenW, goNextStory, goPrevStory, goNextUser, goPrevUser, isOwnStory, openViewers],
  );

  if (!visible || !currentUser || !currentItem) return null;

  return (
    <Modal visible={visible} animationType="fade" presentationStyle="fullScreen" onRequestClose={onClose}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView
        style={[styles.root, { paddingTop: Math.max(insets.top, 12), paddingBottom: Math.max(insets.bottom, 12) }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.mediaWrap}>
          <StoryMedia item={currentItem} paused={paused} muted={muted} />

          {/* Touch & Swipe Overlay */}
          <View style={StyleSheet.absoluteFill} {...panResponder.panHandlers} />

          {/* Instagram-style floating love animation (runs while liked story is active) */}
          <StoryLoveBurst
            active={visible && !paused && (isOwnStory ? likesCount > 0 : !!likedStoryIds[currentItem.id])}
            storyId={currentItem.id}
          />

          {/* Top Progress + Header */}
          <View style={styles.topOverlay} pointerEvents="box-none">
            <StoryProgressBar
              count={currentUser.items.length}
              currentIndex={storyIndex}
              progress={progress}
            />
            <StoryHeader
              avatar={currentUser.avatar}
              username={currentUser.username}
              timestamp={currentItem.timestamp}
              paused={paused}
              isVideo={currentItem.type === 'video'}
              muted={muted}
              showFollow={!isOwnStory}
              isFollowing={isFollowing(currentUser.userId)}
              onToggleFollow={() =>
                toggleFollow({
                  id: currentUser.userId,
                  name: currentUser.username,
                  handle: currentUser.username,
                  about: 'Story creator',
                  avatar:
                    typeof currentUser.avatar === 'object' &&
                    currentUser.avatar &&
                    'uri' in currentUser.avatar
                      ? String(currentUser.avatar.uri || '')
                      : null,
                })
              }
              onTogglePause={() => setManualPaused((p) => !p)}
              onToggleMute={() => setMuted((m) => !m)}
              onMore={
                highlightConfig
                  ? () => setHighlightMenuOpen(true)
                  : !isOwnStory
                    ? () => {
                        setManualPaused(true);
                        setStoryReportOpen(true);
                      }
                    : undefined
              }
              onClose={onClose}
              onOpenProfile={() => {
                onClose();
                if (authUser?.id && currentUser.userId === authUser.id) {
                  router.push('/(tabs)/profile' as never);
                } else {
                  router.push(
                    `/user/${encodeURIComponent(currentUser.userId)}?name=${encodeURIComponent(currentUser.username)}` as never,
                  );
                }
              }}
            />
          </View>
        </View>

        {highlightConfig ? (
          <View style={styles.hlBottomWrap}>
            {highlightCommentOpen ? (
              <StoryMessageInput
                liked={!!likedStoryIds[currentItem.id]}
                onToggleLike={() => {
                  const willLike = !likedStoryIds[currentItem.id];
                  if (willLike) setLoveBurstKey((k) => k + 1);
                  toggleLikeStory(currentItem.id);
                }}
                onFocusInput={() => setInputPaused(true)}
                onBlurInput={() => {
                  setInputPaused(false);
                  setHighlightCommentOpen(false);
                }}
                onSendMessage={(msg) => {
                  engagementV2Api
                    .addStoryComment(currentItem.id, msg)
                    .catch(() => engagementV2Api.addComment(currentItem.id, msg).catch(() => {}));
                  setHighlightCommentOpen(false);
                }}
              />
            ) : (
              <View style={styles.hlBar}>
                {highlightConfig.isOwner ? (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={openViewers}
                    style={styles.hlBarItem}
                    accessibilityLabel="Activity"
                  >
                    {viewersList.length > 0 ? (
                      <View style={styles.seenAvatarStack}>
                        {viewersList.slice(0, 2).map((v, idx) => (
                          <View key={v.id || idx} style={[styles.seenAvatarWrap, { marginLeft: idx === 0 ? 0 : -8 }]}>
                            <UserAvatar uri={v.avatar} size={20} />
                          </View>
                        ))}
                      </View>
                    ) : (
                      <Eye size={20} color="#FFFFFF" />
                    )}
                    <Text style={styles.hlBarLabel}>Seen {viewersCount}</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() =>
                      toggleFollow({
                        id: currentUser.userId,
                        name: currentUser.username,
                        handle: currentUser.username,
                        about: 'Story creator',
                        avatar: null,
                      })
                    }
                    style={[styles.hlBarItem, styles.hlFollowPill, isFollowing(currentUser.userId) && styles.hlFollowingPill]}
                  >
                    <Text style={styles.hlFollowText}>
                      {isFollowing(currentUser.userId) ? 'Following' : 'Follow'}
                    </Text>
                  </TouchableOpacity>
                )}

                <View style={styles.hlBarActions}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      const willLike = !likedStoryIds[currentItem.id];
                      if (willLike) setLoveBurstKey((k) => k + 1);
                      toggleLikeStory(currentItem.id);
                    }}
                    style={styles.hlBarItem}
                    accessibilityLabel="Like"
                  >
                    <Heart
                      size={21}
                      color={likedStoryIds[currentItem.id] ? '#FF3B5C' : '#FFFFFF'}
                      fill={likedStoryIds[currentItem.id] ? '#FF3B5C' : 'transparent'}
                    />
                    <Text style={styles.hlBarLabel}>Like</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setHighlightCommentOpen(true)}
                    style={styles.hlBarItem}
                    accessibilityLabel="Comment"
                  >
                    <MessageCircle size={21} color="#FFFFFF" />
                    <Text style={styles.hlBarLabel}>Comment</Text>
                  </TouchableOpacity>

                  {highlightConfig.isOwner ? (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => {
                        onClose();
                        highlightConfig.onAddStories();
                      }}
                      style={styles.hlBarItem}
                      accessibilityLabel="Add more stories"
                    >
                      <Plus size={22} color="#FFFFFF" />
                      <Text style={styles.hlBarLabel}>Add</Text>
                    </TouchableOpacity>
                  ) : null}

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      setManualPaused(true);
                      setShareItem({
                        id: currentItem?.id || currentUser?.userId || 'highlight',
                        title: highlightConfig.title || 'Story Highlight',
                        author: currentUser?.username || 'INFLIQ',
                        thumbnail: currentItem?.media,
                        contentType: 'story',
                      });
                    }}
                    style={styles.hlBarItem}
                    accessibilityLabel="Share"
                  >
                    <Send size={20} color="#FFFFFF" />
                    <Text style={styles.hlBarLabel}>Send</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setHighlightMenuOpen(true)}
                    style={styles.hlBarItem}
                    accessibilityLabel="More"
                  >
                    <MoreVertical size={20} color="#FFFFFF" />
                    <Text style={styles.hlBarLabel}>More</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        ) : isOwnStory ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={openViewers}
            accessibilityLabel="Story views"
            style={styles.seenByPill}
          >
            {viewersList.length > 0 ? (
              <View style={styles.seenAvatarStack}>
                {viewersList.slice(0, 3).map((v, idx) => (
                  <View key={v.id || idx} style={[styles.seenAvatarWrap, { marginLeft: idx === 0 ? 0 : -10 }]}>
                    <UserAvatar uri={v.avatar} size={24} />
                  </View>
                ))}
              </View>
            ) : (
              <Eye size={16} color="#FFFFFF" />
            )}
            <Text style={styles.seenByText}>
              Seen by {viewersCount}
            </Text>
          </TouchableOpacity>
        ) : (
          <StoryMessageInput
            liked={!!likedStoryIds[currentItem.id]}
            onToggleLike={() => {
              const willLike = !likedStoryIds[currentItem.id];
              if (willLike) setLoveBurstKey((k) => k + 1);
              toggleLikeStory(currentItem.id);
            }}
            onFocusInput={() => setInputPaused(true)}
            onBlurInput={() => setInputPaused(false)}
            onSendMessage={(msg) => {
              engagementV2Api
                .addStoryComment(currentItem.id, msg)
                .catch(() => engagementV2Api.addComment(currentItem.id, msg).catch(() => {}));
            }}
          />
        )}

        <Modal
          visible={viewersOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setViewersOpen(false)}
        >
          <Pressable style={styles.viewersBackdrop} onPress={() => setViewersOpen(false)}>
            <Pressable
              style={[styles.viewersSheet, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}
              onPress={() => {}}
            >
              <View style={styles.viewersHandle} />
              {currentUser.items.length > 1 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10, paddingBottom: 12 }}
                >
                  {currentUser.items.map((st, idx) => (
                    <Pressable
                      key={st.id}
                      onPress={() => {
                        progress.setValue(0);
                        progressValueRef.current = 0;
                        setStoryIndex(idx);
                      }}
                      style={{
                        width: 56,
                        height: 82,
                        borderRadius: 10,
                        overflow: 'hidden',
                        borderWidth: idx === storyIndex ? 2 : 0,
                        borderColor: '#5F03FF',
                        opacity: idx === storyIndex ? 1 : 0.65,
                      }}
                    >
                      <Image source={st.media} style={StyleSheet.absoluteFill} contentFit="cover" />
                    </Pressable>
                  ))}
                </ScrollView>
              ) : null}
              <View style={styles.viewersHeader}>
                <View style={styles.viewsRow}>
                  <View style={styles.viewersIconBadge}>
                    <Eye size={18} color="#A78BFA" />
                  </View>
                  <View>
                    <Text style={styles.viewersTitle}>Seen by {viewersCount}</Text>
                    <Text style={styles.viewersSub}>
                      {viewsCount} {viewsCount === 1 ? 'view' : 'views'}  ·  {likesCount}{' '}
                      {likesCount === 1 ? 'like' : 'likes'}  ·  {commentsCount}{' '}
                      {commentsCount === 1 ? 'comment' : 'comments'}
                    </Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Pressable
                    onPress={async () => {
                      if (authUser?.id) {
                        const archKey = `infliq_story_archive_${authUser.id}`;
                        const mediaUri =
                          typeof currentItem.media === 'object' && currentItem.media && 'uri' in currentItem.media
                            ? String(currentItem.media.uri)
                            : currentItem.thumbnailUrl || '';
                        const snap = {
                          id: currentItem.id,
                          authorId: authUser.id,
                          mediaUrl: mediaUri,
                          thumbnailUrl: currentItem.thumbnailUrl || mediaUri,
                          caption: currentItem.caption,
                          createdAt: new Date().toISOString(),
                          media: mediaUri
                            ? [
                                {
                                  kind: currentItem.type === 'video' ? 'video' : 'image',
                                  cdn_url: mediaUri,
                                  thumbnail_url: currentItem.thumbnailUrl || mediaUri,
                                },
                              ]
                            : [],
                        };
                        await AsyncStorage.getItem(archKey)
                          .then((raw) => {
                            const existing = raw ? JSON.parse(raw) : {};
                            return AsyncStorage.setItem(archKey, JSON.stringify({ ...existing, [currentItem.id]: snap }));
                          })
                          .catch(() => {});
                      }
                      postsV2Api
                        .update(currentItem.id, { archived: true })
                        .catch(() => postsV2Api.remove(currentItem.id))
                        .then(() => {
                          setViewersOpen(false);
                          refreshStories().catch(() => {});
                          onClose();
                        })
                        .catch(() => {});
                    }}
                    hitSlop={8}
                    style={styles.viewersHeaderBtn}
                    accessibilityLabel="Delete story"
                  >
                    <Trash2 size={18} color="#F97066" />
                  </Pressable>
                  <Pressable
                    onPress={() => setViewersOpen(false)}
                    hitSlop={8}
                    style={styles.viewersHeaderBtn}
                    accessibilityLabel="Close viewers"
                  >
                    <X size={18} color="#E5E7EB" />
                  </Pressable>
                </View>
              </View>

              {viewersLoading ? (
                <View style={{ paddingVertical: 28, alignItems: 'center' }}>
                  <ActivityIndicator size="small" color="#A78BFA" />
                </View>
              ) : viewersList.length === 0 ? (
                <View style={{ paddingVertical: 28, alignItems: 'center' }}>
                  <Text style={styles.viewersEmpty}>
                    {viewsCount > 0
                      ? `${viewsCount} ${viewsCount === 1 ? 'view' : 'views'} recorded.`
                      : 'No viewers yet.'}
                  </Text>
                </View>
              ) : (
                <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
                  {viewersList.map((v, i) => {
                    const diffLabel = (() => {
                      if (!v.viewedAt) return '';
                      const diffMs = Date.now() - new Date(v.viewedAt).getTime();
                      if (!Number.isFinite(diffMs) || diffMs < 60000) return 'just now';
                      const mins = Math.floor(diffMs / 60000);
                      if (mins < 60) return tr(mins === 1 ? '{0} minute ago' : '{0} minutes ago', [mins]);
                      const hrs = Math.floor(mins / 60);
                      if (hrs < 24) return tr(hrs === 1 ? 'about {0} hour ago' : 'about {0} hours ago', [hrs]);
                      const days = Math.floor(hrs / 24);
                      return tr('{0}d ago', [days]);
                    })();
                    return (
                      <Pressable
                        key={v.id || `viewer-${i}`}
                        onPress={() => {
                          setViewersOpen(false);
                          onClose();
                          router.push(`/user/${encodeURIComponent(v.id)}?name=${encodeURIComponent(v.name)}` as never);
                        }}
                        style={styles.viewerRow}
                      >
                        <UserAvatar uri={v.avatar} size={42} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.viewerName} numberOfLines={1}>
                            {v.name}
                          </Text>
                          <Text style={styles.viewerUsername} numberOfLines={1}>
                            @{v.username}
                            {v.commentText ? `  ·  "${v.commentText}"` : ''}
                          </Text>
                        </View>
                        {v.liked ? (
                          <Heart size={16} color="#FF3B5C" fill="#FF3B5C" />
                        ) : null}
                        {v.commentText && v.commentId ? (
                          <Pressable
                            onPress={(e) => {
                              e.stopPropagation();
                              engagementV2Api
                                .deleteStoryComment(currentItem.id, v.commentId!)
                                .then(() => fetchOwnerInsights(false))
                                .catch(() => {});
                            }}
                            hitSlop={8}
                            accessibilityLabel="Delete story comment"
                          >
                            <Trash2 size={15} color="#F97066" />
                          </Pressable>
                        ) : v.commentText ? (
                          <MessageCircle size={15} color="#A78BFA" />
                        ) : null}
                        {diffLabel ? (
                          <View style={styles.viewerTimePill}>
                            <Text style={styles.viewerTimeText}>{diffLabel}</Text>
                          </View>
                        ) : null}
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            setViewersOpen(false);
                            onClose();
                            router.push(`/chat/${encodeURIComponent(v.id)}?name=${encodeURIComponent(v.name)}` as never);
                          }}
                          hitSlop={8}
                          style={styles.viewerMsgBtn}
                          accessibilityLabel={`Message ${v.name}`}
                        >
                          <MessageCircle size={16} color="#D1D5DB" />
                        </Pressable>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            </Pressable>
          </Pressable>
        </Modal>

        {/* Highlight Three-Dot Menu Bottom Sheet */}
        {highlightConfig ? (
          <Modal
            visible={highlightMenuOpen}
            transparent
            animationType="slide"
            onRequestClose={() => setHighlightMenuOpen(false)}
          >
            <Pressable style={styles.viewersBackdrop} onPress={() => setHighlightMenuOpen(false)}>
              <Pressable
                style={[styles.hlMenuSheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}
                onPress={() => {}}
              >
                <View style={styles.hlMenuHandle} />
                {highlightConfig.isOwner ? (
                  <>
                    <TouchableOpacity
                      activeOpacity={0.75}
                      style={styles.hlMenuRow}
                      onPress={async () => {
                        const sid = currentItem.id;
                        setHighlightMenuOpen(false);
                        await highlightConfig.onRemoveStory(sid);
                        const remaining = currentUser.items.filter((it) => it.id !== sid);
                        if (remaining.length === 0) {
                          onClose();
                        } else {
                          setSessionUsers((prev) =>
                            prev.map((u, idx) => (idx === userIndex ? { ...u, items: remaining } : u)),
                          );
                          setStoryIndex((idx) => Math.min(idx, remaining.length - 1));
                          progress.setValue(0);
                          progressValueRef.current = 0;
                        }
                      }}
                    >
                      <Text style={styles.hlMenuDanger}>Remove from highlight</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.75}
                      style={styles.hlMenuRow}
                      onPress={() => {
                        setHighlightMenuOpen(false);
                        onClose();
                        highlightConfig.onEditHighlight();
                      }}
                    >
                      <Text style={styles.hlMenuText}>Edit highlight</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.75}
                      style={styles.hlMenuRow}
                      onPress={() => {
                        setHighlightMenuOpen(false);
                        onClose();
                        highlightConfig.onEditCover();
                      }}
                    >
                      <Text style={styles.hlMenuText}>Edit cover</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.75}
                      style={styles.hlMenuRow}
                      onPress={() => {
                        setHighlightMenuOpen(false);
                        onClose();
                        highlightConfig.onAddStories();
                      }}
                    >
                      <Text style={styles.hlMenuText}>Add stories to highlight</Text>
                    </TouchableOpacity>
                  </>
                ) : null}

                <TouchableOpacity
                  activeOpacity={0.75}
                  style={styles.hlMenuRow}
                  onPress={() => {
                    setHighlightMenuOpen(false);
                    setManualPaused(true);
                    setShareItem({
                      id: currentItem?.id || currentUser?.userId || 'highlight',
                      title: highlightConfig.title || 'Story Highlight',
                      author: currentUser?.username || 'INFLIQ',
                      thumbnail: currentItem?.media,
                      contentType: 'story',
                    });
                  }}
                >
                  <Text style={styles.hlMenuText}>Share</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.75}
                  style={[styles.hlMenuRow, { borderBottomWidth: 0 }]}
                  onPress={() => setHighlightMenuOpen(false)}
                >
                  <Text style={[styles.hlMenuText, { color: '#667085' }]}>Cancel</Text>
                </TouchableOpacity>
              </Pressable>
            </Pressable>
          </Modal>
        ) : null}
      </KeyboardAvoidingView>
      <ReportModal
        visible={storyReportOpen}
        targetType="story"
        targetId={currentItem.id}
        targetLabel="story"
        onClose={() => {
          setStoryReportOpen(false);
          setManualPaused(false);
        }}
      />
      <ShareToFriendsModal
        visible={!!shareItem}
        item={shareItem}
        onClose={() => {
          setShareItem(null);
          setManualPaused(false);
        }}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  mediaWrap: {
    flex: 1,
    position: 'relative',
  },
  topOverlay: {
    position: 'absolute',
    top: 10,
    left: 0,
    right: 0,
  },
  seenByPill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(20, 20, 24, 0.88)',
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginVertical: 6,
  },
  seenAvatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  seenAvatarWrap: {
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
  },
  seenByText: {
    fontFamily: infliqFonts.bold,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  viewsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  viewersBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  viewersSheet: {
    backgroundColor: '#131320',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  viewersHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#4B5563',
    marginBottom: 12,
  },
  viewersHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  viewersIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(95, 3, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewersTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: 16,
    color: '#FFFFFF',
  },
  viewersSub: {
    fontFamily: infliqFonts.regular,
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 1,
  },
  viewersHeaderBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewersEmpty: {
    fontFamily: infliqFonts.medium,
    fontSize: 14,
    color: '#9CA3AF',
  },
  viewerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.07)',
  },
  viewerName: {
    fontFamily: infliqFonts.bold,
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  viewerUsername: {
    fontFamily: infliqFonts.regular,
    fontSize: 12,
    color: '#9CA3AF',
  },
  viewerTimePill: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  viewerTimeText: {
    fontFamily: infliqFonts.medium,
    fontSize: 11.5,
    color: '#D1D5DB',
  },
  viewerMsgBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hlBottomWrap: {
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 4,
    backgroundColor: '#000000',
  },
  hlBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  hlBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  hlBarItem: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minWidth: 38,
  },
  hlBarLabel: {
    fontFamily: infliqFonts.medium,
    fontSize: 11,
    color: '#FFFFFF',
  },
  hlFollowPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#5F03FF',
  },
  hlFollowingPill: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  hlFollowText: {
    fontFamily: infliqFonts.bold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  hlMenuSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 10,
  },
  hlMenuHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D0D5DD',
    marginBottom: 10,
  },
  hlMenuRow: {
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#EAECF0',
  },
  hlMenuText: {
    fontFamily: infliqFonts.medium,
    fontSize: 16,
    color: '#101828',
  },
  hlMenuDanger: {
    fontFamily: infliqFonts.semiBold,
    fontSize: 16,
    color: '#D92D20',
  },
});
