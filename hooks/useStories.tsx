import { tr } from '../i18n/app';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { pollWhileActive } from '../services/poll';
import { pickVideoUrl } from '../services/media/videoSource';
import type { StoryItem, StoryUser } from '../data/stories';
import { useAuth } from './useAuth';
import { engagementV2Api, postsV2Api } from '../services/infliqApi';

const STORAGE_KEY = 'infliq_stories_state_v1';
const STORY_TTL_MS = 24 * 60 * 60 * 1000;

function isStoryActive24h(s: any): boolean {
  const now = Date.now();
  const expRaw = s?.expires_at || s?.expiresAt;
  if (expRaw) {
    const expMs = new Date(expRaw).getTime();
    if (Number.isFinite(expMs) && expMs <= now) return false;
  }
  const createdRaw = s?.createdAt || s?.created_at;
  if (createdRaw) {
    const createdMs = new Date(createdRaw).getTime();
    if (Number.isFinite(createdMs) && now - createdMs >= STORY_TTL_MS) return false;
  }
  return true;
}

interface StoriesContextValue {
  orderedUsers: StoryUser[];
  loading: boolean;
  refreshStories: () => Promise<void>;
  viewedStoryIds: Record<string, boolean>;
  likedStoryIds: Record<string, boolean>;
  isUserFullyViewed: (user: StoryUser) => boolean;
  markStoryViewed: (storyId: string) => void;
  toggleLikeStory: (storyId: string) => void;
}

const STORIES_CONTEXT_KEY = '__INFLIQ_STORIES_CONTEXT__';
const StoriesContext: React.Context<StoriesContextValue | null> =
  ((globalThis as Record<string, unknown>)[STORIES_CONTEXT_KEY] as React.Context<StoriesContextValue | null> | undefined) ??
  (((globalThis as Record<string, unknown>)[STORIES_CONTEXT_KEY] = createContext<StoriesContextValue | null>(null)) as React.Context<StoriesContextValue | null>);

function formatStoryTime(raw?: string): string {
  if (!raw) return tr('now');
  const diffMs = Date.now() - new Date(raw).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 60000) return tr('now');
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return tr('{0}m ago', [mins]);
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return tr('{0}h ago', [hrs]);
  return tr('{0}d ago', [Math.floor(hrs / 24)]);
}

export function StoriesProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user: authUser } = useAuth();
  const storageKey = authUser?.id ? `${STORAGE_KEY}_${authUser.id}` : STORAGE_KEY;
  const cacheKey = authUser?.id ? `infliq_stories_cache_${authUser.id}` : 'infliq_stories_cache';
  const [storyUsers, setStoryUsers] = useState<StoryUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [viewedStoryIds, setViewedStoryIds] = useState<Record<string, boolean>>({});
  const [likedStoryIds, setLikedStoryIds] = useState<Record<string, boolean>>({});
  const likingInFlightRef = useRef<Set<string>>(new Set());
  const inFlightRef = useRef<Promise<void> | null>(null);

  const persist = useCallback(
    (viewed: Record<string, boolean>, liked: Record<string, boolean>) => {
      AsyncStorage.setItem(
        storageKey,
        JSON.stringify({ viewedStoryIds: viewed, likedStoryIds: liked }),
      ).catch(() => {});
    },
    [storageKey],
  );

  const refreshStories = useCallback(async () => {
    if (!isAuthenticated) {
      setStoryUsers([]);
      return;
    }
    if (inFlightRef.current) {
      return inFlightRef.current;
    }
    const run = (async () => {
    setLoading(true);
    try {
      try {
        const cachedRaw = await AsyncStorage.getItem(cacheKey);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw);
          if (Array.isArray(cached) && cached.length > 0) {
            setStoryUsers((prev) => (prev.length === 0 ? cached : prev));
          }
        }
      } catch {
        // ignore cache read errors
      }
      const res: any = await postsV2Api.listStories();
      const rows: any[] = Array.isArray(res?.stories)
        ? res.stories
        : Array.isArray(res?.posts)
          ? res.posts
          : Array.isArray(res?.data)
            ? res.data
            : Array.isArray(res)
              ? res
              : [];

      const byUser = new Map<string, StoryUser>();
      const serverViewedIds: Record<string, boolean> = {};
      const ownArchiveUpdates: Record<string, any> = {};
      for (const s of rows) {
        const uid = String(s.author_id || s.authorId || s.author?.id || s.userId || '');
        if (!uid) continue;
        if (authUser?.id && uid === String(authUser.id) && s?.id) {
          ownArchiveUpdates[String(s.id)] = s;
        }
        if (!isStoryActive24h(s)) {
          // 24h expiry removes from active tray only; never permanently delete so it stays in Story Archive & Highlights.
          continue;
        }
        const firstMedia = Array.isArray(s.media) ? s.media[0] : null;
        const mediaUrl = String(
          firstMedia?.cdn_url ||
            firstMedia?.url ||
            firstMedia?.hls_url ||
            firstMedia?.thumbnail_url ||
            s.mediaUrl ||
            s.imageUrl ||
            s.thumbnailUrl ||
            '',
        );
        if (!mediaUrl) continue;
        const isVideo = firstMedia?.kind === 'video' || s.mediaType === 'video' || /\.(mp4|mov|webm|m3u8)$/i.test(mediaUrl);
        const playUrl = (isVideo && pickVideoUrl(firstMedia, s.playback)) || mediaUrl;
        const viewersRaw: any[] = Array.isArray(s.viewers)
          ? s.viewers
          : Array.isArray(s.viewedBy)
            ? s.viewedBy
            : Array.isArray(s.viewed_by)
              ? s.viewed_by
              : Array.isArray(s.storyViewers)
                ? s.storyViewers
                : Array.isArray(s.views)
                  ? s.views
                  : [];
        const thumbUrl = String(firstMedia?.thumbnail_url || firstMedia?.thumbnailUrl || mediaUrl);
        const item: StoryItem = {
          id: String(s.id),
          type: isVideo ? 'video' : 'image',
          media: { uri: playUrl },
          thumbnailUrl: thumbUrl,
          duration: isVideo ? 15000 : 5000,
          timestamp: formatStoryTime(s.createdAt || s.created_at),
          caption:
            s.caption && !/^Shared a new (story|post|short|video) on INFLIQ\.?$/i.test(String(s.caption).trim())
              ? String(s.caption)
              : undefined,
          viewsCount: Number(s.views_count ?? s.viewsCount ?? 0),
          likesCount: Number(s.likes_count ?? s.likesCount ?? 0),
          commentsCount: Number(s.comments_count ?? s.commentsCount ?? 0),
          viewers: viewersRaw.map((v: any) => ({
            id: String(v.id || v.userId || ''),
            name: String(v.name || v.username || 'User'),
            username: String(v.username || 'user'),
            avatar: v.avatar ? String(v.avatar) : null,
          })),
        };
        const rawLiked = s.viewer_liked ?? s.isLiked ?? s.liked;
        if (typeof rawLiked === 'boolean') {
          setLikedStoryIds((prev) => (!!prev[item.id] === rawLiked ? prev : { ...prev, [item.id]: rawLiked }));
        }
        const rawViewed =
          s.viewer_viewed ??
          s.isViewed ??
          s.viewed ??
          s.hasViewed ??
          s.seen ??
          (authUser?.id
            ? viewersRaw.some((v: any) => String(v?.id || v?.userId || '') === String(authUser.id))
            : false);
        if (rawViewed === true) {
          serverViewedIds[item.id] = true;
        }
        const existing = byUser.get(uid);
        if (existing) {
          existing.items.push(item);
        } else {
          const authorName = String(s.author?.name || s.author?.username || s.username || 'User');
          const avatarUrl = s.author?.avatar || s.avatar || null;
          byUser.set(uid, {
            userId: uid,
            username: authorName,
            avatar: avatarUrl ? { uri: String(avatarUrl) } : null,
            cardCover: { uri: thumbUrl },
            items: [item],
          });
        }
      }
      const users = Array.from(byUser.values());
      setStoryUsers(users);
      if (authUser?.id && Object.keys(ownArchiveUpdates).length > 0) {
        const archKey = `infliq_story_archive_${authUser.id}`;
        AsyncStorage.getItem(archKey)
          .then((raw) => {
            const existing = raw ? JSON.parse(raw) : {};
            return AsyncStorage.setItem(archKey, JSON.stringify({ ...existing, ...ownArchiveUpdates }));
          })
          .catch(() => {});
      }
      if (Object.keys(serverViewedIds).length > 0) {
        setViewedStoryIds((prev) => {
          const merged = { ...prev, ...serverViewedIds };
          persist(merged, likedStoryIds);
          return merged;
        });
      }
      // Lazy-prefetch only the first 3 visible story covers so startup stays fast
      const prefetchUrls: string[] = [];
      for (const u of users.slice(0, 3)) {
        const first = u.items[0];
        if (first && first.type === 'image' && typeof first.media === 'object' && 'uri' in first.media && first.media.uri) {
          prefetchUrls.push(String(first.media.uri));
        } else if (first?.thumbnailUrl) {
          prefetchUrls.push(first.thumbnailUrl);
        }
      }
      if (prefetchUrls.length > 0) {
        Image.prefetch(prefetchUrls).catch(() => {});
      }
      AsyncStorage.setItem(cacheKey, JSON.stringify(users)).catch(() => {});
    } catch {
      setStoryUsers((prev) => (prev.length > 0 ? prev : []));
    } finally {
      setLoading(false);
      inFlightRef.current = null;
    }
    })();
    inFlightRef.current = run;
    return run;
  }, [isAuthenticated, authUser?.id, cacheKey]);

  useEffect(() => {
    refreshStories();
    if (!isAuthenticated) return;
    return pollWhileActive(() => {
      refreshStories();
    }, 60_000);
  }, [refreshStories, isAuthenticated]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (!active) return;
        if (!raw) {
          setViewedStoryIds({});
          setLikedStoryIds({});
          return;
        }
        const parsed = JSON.parse(raw) as {
          viewedStoryIds?: Record<string, boolean>;
          likedStoryIds?: Record<string, boolean>;
        };
        setViewedStoryIds(parsed.viewedStoryIds || {});
        setLikedStoryIds(parsed.likedStoryIds || {});
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [storageKey]);

  const isUserFullyViewed = useCallback(
    (user: StoryUser) => user.items.length > 0 && user.items.every((it) => !!viewedStoryIds[it.id]),
    [viewedStoryIds],
  );

  const markStoryViewed = useCallback(
    (storyId: string) => {
      setViewedStoryIds((prev) => {
        if (prev[storyId]) return prev;
        const next = { ...prev, [storyId]: true };
        persist(next, likedStoryIds);
        return next;
      });
    },
    [likedStoryIds, persist],
  );

  const toggleLikeStory = useCallback(
    (storyId: string) => {
      if (!storyId || likingInFlightRef.current.has(storyId)) return;
      likingInFlightRef.current.add(storyId);
      const nextLiked = !likedStoryIds[storyId];
      setLikedStoryIds((prev) => {
        const next = { ...prev, [storyId]: nextLiked };
        persist(viewedStoryIds, next);
        return next;
      });
      const req = nextLiked ? engagementV2Api.likePost(storyId) : engagementV2Api.unlikePost(storyId);
      req
        .catch(() => {
          setLikedStoryIds((prev) => {
            const reverted = { ...prev, [storyId]: !nextLiked };
            persist(viewedStoryIds, reverted);
            return reverted;
          });
        })
        .finally(() => {
          likingInFlightRef.current.delete(storyId);
        });
    },
    [likedStoryIds, viewedStoryIds, persist],
  );

  // Unviewed & partially-viewed users stay first; fully-viewed users move to the end.
  const orderedUsers = useMemo(() => {
    const unviewed: StoryUser[] = [];
    const viewed: StoryUser[] = [];
    for (const u of storyUsers) {
      if (isUserFullyViewed(u)) viewed.push(u);
      else unviewed.push(u);
    }
    return [...unviewed, ...viewed];
  }, [storyUsers, isUserFullyViewed]);

  const value = useMemo(
    () => ({
      orderedUsers,
      loading,
      refreshStories,
      viewedStoryIds,
      likedStoryIds,
      isUserFullyViewed,
      markStoryViewed,
      toggleLikeStory,
    }),
    [orderedUsers, loading, refreshStories, viewedStoryIds, likedStoryIds, isUserFullyViewed, markStoryViewed, toggleLikeStory],
  );

  return <StoriesContext.Provider value={value}>{children}</StoriesContext.Provider>;
}

export function useStories() {
  const ctx = useContext(StoriesContext);
  if (!ctx) throw new Error('useStories must be used within StoriesProvider');
  return ctx;
}
