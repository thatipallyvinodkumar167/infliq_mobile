import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  AppState,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ChevronUp, Eye, Trash2, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { StoryUser, StoryViewerUser } from '../../data/stories';
import { useAuth } from '../../hooks/useAuth';
import { useStories } from '../../hooks/useStories';
import { engagementV2Api, postsV2Api } from '../../services/infliqApi';
import { infliqFonts } from '../../theme';
import { UserAvatar } from '../ui/UserAvatar';
import { StoryHeader } from './StoryHeader';
import { StoryMedia } from './StoryMedia';
import { StoryMessageInput } from './StoryMessageInput';
import { StoryProgressBar } from './StoryProgressBar';

interface Props {
  visible: boolean;
  initialUserId: string | null;
  onClose: () => void;
}

export function StoryViewer({ visible, initialUserId, onClose }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const { user: authUser } = useAuth();
  const { orderedUsers, likedStoryIds, markStoryViewed, toggleLikeStory, refreshStories } = useStories();

  // Snapshot user order while viewer is open so background re-ordering doesn't shift indices mid-session.
  const [sessionUsers, setSessionUsers] = useState<StoryUser[]>([]);
  const [userIndex, setUserIndex] = useState(0);
  const [storyIndex, setStoryIndex] = useState(0);
  const [manualPaused, setManualPaused] = useState(false);
  const [holdPaused, setHoldPaused] = useState(false);
  const [inputPaused, setInputPaused] = useState(false);
  const [appPaused, setAppPaused] = useState(false);
  const [viewersOpen, setViewersOpen] = useState(false);
  const [viewersLoading, setViewersLoading] = useState(false);
  const [viewersList, setViewersList] = useState<StoryViewerUser[]>([]);
  const [viewsCount, setViewsCount] = useState(0);
  const [muted, setMuted] = useState(false);

  const progress = useRef(new Animated.Value(0)).current;
  const progressValueRef = useRef(0);
  const animRef = useRef<Animated.CompositeAnimation | null>(null);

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
      setManualPaused(false);
      setHoldPaused(false);
      setInputPaused(false);
      return;
    }
    const list = [...orderedUsers];
    setSessionUsers(list);
    const startIdx = initialUserId ? Math.max(0, list.findIndex((u) => u.userId === initialUserId)) : 0;
    setUserIndex(startIdx);
    setStoryIndex(0);
    progress.setValue(0);
    progressValueRef.current = 0;
  }, [visible, initialUserId, progress]); // eslint-disable-line react-hooks/exhaustive-deps

  const currentUser = sessionUsers[userIndex];
  const currentItem = currentUser?.items[storyIndex];
  const isOwnStory = Boolean(authUser?.id && currentUser?.userId === authUser.id);
  const paused = manualPaused || holdPaused || inputPaused || appPaused || viewersOpen;

  useEffect(() => {
    if (!visible || !currentItem) return;
    setViewsCount(currentItem.viewsCount ?? 0);
    setViewersList(currentItem.viewers ?? []);
    if (!isOwnStory) {
      postsV2Api.incrementView(currentItem.id).catch(() => {});
    }
  }, [visible, currentItem, isOwnStory]);

  const openViewers = useCallback(() => {
    if (!currentItem) return;
    setViewersOpen(true);
    setViewersLoading(true);
    Promise.all([
      postsV2Api.getById(currentItem.id).catch(() => null),
      engagementV2Api.getPostLikes(currentItem.id).catch(() => null),
    ])
      .then(([res, likesRes]: any[]) => {
        const post = res?.post ?? res;
        const cnt = Number(post?.views_count ?? post?.viewsCount ?? currentItem.viewsCount ?? 0);
        const rawViewers: any[] = Array.isArray(post?.viewers)
          ? post.viewers
          : Array.isArray(res?.viewers)
            ? res.viewers
            : currentItem.viewers ?? [];
        const rawLikes: any[] = Array.isArray(likesRes?.likes)
          ? likesRes.likes
          : Array.isArray(likesRes?.users)
            ? likesRes.users
            : Array.isArray(likesRes?.data)
              ? likesRes.data
              : Array.isArray(likesRes)
                ? likesRes
                : [];
        const merged = new Map<string, StoryViewerUser>();
        for (const v of [...rawViewers, ...rawLikes]) {
          const u = v?.user ?? v;
          const uid = String(u?.id || u?.userId || '');
          if (!uid || merged.has(uid)) continue;
          merged.set(uid, {
            id: uid,
            name: String(u?.name || u?.username || 'User'),
            username: String(u?.username || 'user'),
            avatar: u?.avatar ? String(u.avatar) : null,
          });
        }
        const list = Array.from(merged.values());
        setViewsCount(Math.max(cnt, list.length));
        setViewersList(list);
      })
      .finally(() => setViewersLoading(false));
  }, [currentItem]);

  // Mark current story viewed when displayed
  useEffect(() => {
    if (visible && currentItem) {
      markStoryViewed(currentItem.id);
    }
  }, [visible, currentItem, markStoryViewed]);

  const goNextStory = useCallback(() => {
    if (!currentUser) return;
    if (storyIndex + 1 < currentUser.items.length) {
      progress.setValue(0);
      progressValueRef.current = 0;
      setStoryIndex((i) => i + 1);
    } else if (userIndex + 1 < sessionUsers.length) {
      progress.setValue(0);
      progressValueRef.current = 0;
      setUserIndex((u) => u + 1);
      setStoryIndex(0);
    } else {
      onClose();
    }
  }, [currentUser, storyIndex, userIndex, sessionUsers.length, progress, onClose]);

  const goPrevStory = useCallback(() => {
    if (!currentUser) return;
    progress.setValue(0);
    progressValueRef.current = 0;
    if (storyIndex > 0) {
      setStoryIndex((i) => i - 1);
    } else if (userIndex > 0) {
      const prevUser = sessionUsers[userIndex - 1];
      setUserIndex((u) => u - 1);
      setStoryIndex(Math.max(0, prevUser.items.length - 1));
    }
  }, [currentUser, storyIndex, userIndex, sessionUsers, progress]);

  const goNextUser = useCallback(() => {
    if (userIndex + 1 < sessionUsers.length) {
      progress.setValue(0);
      progressValueRef.current = 0;
      setUserIndex((u) => u + 1);
      setStoryIndex(0);
    } else {
      onClose();
    }
  }, [userIndex, sessionUsers.length, progress, onClose]);

  const goPrevUser = useCallback(() => {
    if (userIndex > 0) {
      progress.setValue(0);
      progressValueRef.current = 0;
      setUserIndex((u) => u - 1);
      setStoryIndex(0);
    } else {
      progress.setValue(0);
      progressValueRef.current = 0;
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
              onTogglePause={() => setManualPaused((p) => !p)}
              onToggleMute={() => setMuted((m) => !m)}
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

        {isOwnStory ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={openViewers}
            accessibilityLabel="Story views"
            style={styles.viewsBar}
          >
            <ChevronUp size={18} color="#FFFFFF" />
            <View style={styles.viewsRow}>
              <Eye size={16} color="#FFFFFF" />
              <Text style={styles.viewsText}>
                {viewsCount} {viewsCount === 1 ? 'view' : 'views'}
              </Text>
            </View>
          </TouchableOpacity>
        ) : (
          <StoryMessageInput
            liked={!!likedStoryIds[currentItem.id]}
            onToggleLike={() => toggleLikeStory(currentItem.id)}
            onFocusInput={() => setInputPaused(true)}
            onBlurInput={() => setInputPaused(false)}
            onSendMessage={() => {}}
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
                  <Eye size={18} color="#101828" />
                  <Text style={styles.viewersTitle}>
                    {viewsCount} {viewsCount === 1 ? 'View' : 'Views'}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                  <Pressable
                    onPress={() => {
                      postsV2Api
                        .remove(currentItem.id)
                        .then(() => {
                          setViewersOpen(false);
                          refreshStories().catch(() => {});
                          onClose();
                        })
                        .catch(() => {});
                    }}
                    hitSlop={8}
                    accessibilityLabel="Delete story"
                  >
                    <Trash2 size={19} color="#D92D20" />
                  </Pressable>
                  <Pressable onPress={() => setViewersOpen(false)} hitSlop={8} accessibilityLabel="Close viewers">
                    <X size={20} color="#101828" />
                  </Pressable>
                </View>
              </View>

              {viewersLoading ? (
                <View style={{ paddingVertical: 28, alignItems: 'center' }}>
                  <ActivityIndicator size="small" color="#5F03FF" />
                </View>
              ) : viewersList.length === 0 ? (
                <View style={{ paddingVertical: 28, alignItems: 'center' }}>
                  <Text style={styles.viewersEmpty}>No viewers yet.</Text>
                </View>
              ) : (
                <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
                  {viewersList.map((v, i) => (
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
                          @{v.username}
                        </Text>
                        <Text style={styles.viewerUsername} numberOfLines={1}>
                          {v.name}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
              )}
            </Pressable>
          </Pressable>
        </Modal>
      </KeyboardAvoidingView>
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
  viewsBar: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 2,
  },
  viewsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  viewsText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  viewersBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  viewersSheet: {
    backgroundColor: '#FFFFFF',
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
    backgroundColor: '#D0D5DD',
    marginBottom: 12,
  },
  viewersHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E7EB',
  },
  viewersTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: 16,
    color: '#101828',
  },
  viewersEmpty: {
    fontFamily: infliqFonts.medium,
    fontSize: 14,
    color: '#667085',
  },
  viewerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  viewerName: {
    fontFamily: infliqFonts.semiBold,
    fontSize: 14,
    color: '#101828',
  },
  viewerUsername: {
    fontFamily: infliqFonts.regular,
    fontSize: 12,
    color: '#667085',
  },
});
