import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StoryItem, StoryUser } from '../data/stories';
import { useAuth } from './useAuth';
import { postsV2Api } from '../services/infliqApi';

const STORAGE_KEY = 'infliq_stories_state_v1';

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

const StoriesContext = createContext<StoriesContextValue | null>(null);

function formatStoryTime(raw?: string): string {
  if (!raw) return 'now';
  const diffMs = Date.now() - new Date(raw).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 60000) return 'now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function StoriesProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [storyUsers, setStoryUsers] = useState<StoryUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [viewedStoryIds, setViewedStoryIds] = useState<Record<string, boolean>>({});
  const [likedStoryIds, setLikedStoryIds] = useState<Record<string, boolean>>({});

  const refreshStories = useCallback(async () => {
    if (!isAuthenticated) {
      setStoryUsers([]);
      return;
    }
    setLoading(true);
    try {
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
      for (const s of rows) {
        const uid = String(s.author_id || s.authorId || s.author?.id || s.userId || '');
        if (!uid) continue;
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
        const viewersRaw: any[] = Array.isArray(s.viewers) ? s.viewers : [];
        const item: StoryItem = {
          id: String(s.id),
          type: isVideo ? 'video' : 'image',
          media: { uri: mediaUrl },
          duration: isVideo ? 15000 : 5000,
          timestamp: formatStoryTime(s.createdAt || s.created_at),
          caption: s.caption ? String(s.caption) : undefined,
          viewsCount: Number(s.views_count ?? s.viewsCount ?? 0),
          viewers: viewersRaw.map((v: any) => ({
            id: String(v.id || v.userId || ''),
            name: String(v.name || v.username || 'User'),
            username: String(v.username || 'user'),
            avatar: v.avatar ? String(v.avatar) : null,
          })),
        };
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
            cardCover: { uri: String(firstMedia?.thumbnail_url || firstMedia?.thumbnailUrl || mediaUrl) },
            items: [item],
          });
        }
      }
      setStoryUsers(Array.from(byUser.values()));
    } catch {
      setStoryUsers([]);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshStories();
  }, [refreshStories]);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw) as {
          viewedStoryIds?: Record<string, boolean>;
          likedStoryIds?: Record<string, boolean>;
        };
        if (parsed.viewedStoryIds) setViewedStoryIds(parsed.viewedStoryIds);
        if (parsed.likedStoryIds) setLikedStoryIds(parsed.likedStoryIds);
      })
      .catch(() => {});
  }, []);

  const persist = useCallback((viewed: Record<string, boolean>, liked: Record<string, boolean>) => {
    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ viewedStoryIds: viewed, likedStoryIds: liked }),
    ).catch(() => {});
  }, []);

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
      setLikedStoryIds((prev) => {
        const next = { ...prev, [storyId]: !prev[storyId] };
        persist(viewedStoryIds, next);
        return next;
      });
    },
    [viewedStoryIds, persist],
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
