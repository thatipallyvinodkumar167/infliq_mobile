import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './useAuth';
import { socialV2Api } from '../services/infliqApi';

const STORAGE_KEY = 'infliq_following_v2';

export interface FollowingPerson {
  id: string;
  name: string;
  handle: string;
  about: string;
  avatar?: string | null;
}

interface FollowingContextValue {
  followingList: FollowingPerson[];
  followingCount: number;
  isFollowing: (id: string) => boolean;
  toggleFollow: (person: FollowingPerson) => void;
  refreshFollowing: () => Promise<void>;
}

const FollowingContext = createContext<FollowingContextValue | null>(null);

export function FollowingProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const [followingList, setFollowingList] = useState<FollowingPerson[]>([]);

  const persist = useCallback((list: FollowingPerson[]) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list)).catch(() => {});
  }, []);

  const refreshFollowing = useCallback(async () => {
    if (!isAuthenticated || !user?.id) {
      setFollowingList([]);
      return;
    }
    try {
      const res: any = await socialV2Api.getFollowing(user.id);
      const rows: any[] = Array.isArray(res?.following)
        ? res.following
        : Array.isArray(res?.users)
          ? res.users
          : Array.isArray(res?.data)
            ? res.data
            : Array.isArray(res)
              ? res
              : [];
      const mapped: FollowingPerson[] = rows
        .map((u) => ({
          id: String(u.id || u.userId || ''),
          name: String(u.name || u.username || 'User'),
          handle: String(u.username || u.handle || 'user'),
          about: String(u.bio || u.about || ''),
          avatar: u.avatar ? String(u.avatar) : null,
        }))
        .filter((u) => !!u.id);
      setFollowingList(mapped);
      persist(mapped);
    } catch {
      AsyncStorage.getItem(STORAGE_KEY)
        .then((raw) => {
          if (!raw) return;
          const parsed = JSON.parse(raw) as FollowingPerson[];
          if (Array.isArray(parsed)) setFollowingList(parsed);
        })
        .catch(() => {});
    }
  }, [isAuthenticated, user?.id, persist]);

  useEffect(() => {
    refreshFollowing();
  }, [refreshFollowing]);

  const isFollowing = useCallback(
    (id: string) => followingList.some((p) => p.id === id),
    [followingList],
  );

  const toggleFollow = useCallback(
    (person: FollowingPerson) => {
      const currentlyFollowing = followingList.some((p) => p.id === person.id);
      setFollowingList((prev) => {
        const exists = prev.some((p) => p.id === person.id);
        const next = exists ? prev.filter((p) => p.id !== person.id) : [person, ...prev];
        persist(next);
        return next;
      });
      if (currentlyFollowing) {
        socialV2Api.unfollow(person.id).catch(() => {});
      } else {
        socialV2Api.follow(person.id).catch(() => {});
      }
    },
    [followingList, persist],
  );

  const followingCount = followingList.length;

  const value = useMemo(
    () => ({ followingList, followingCount, isFollowing, toggleFollow, refreshFollowing }),
    [followingList, followingCount, isFollowing, toggleFollow, refreshFollowing],
  );

  return <FollowingContext.Provider value={value}>{children}</FollowingContext.Provider>;
}

export function useFollowing() {
  const ctx = useContext(FollowingContext);
  if (!ctx) throw new Error('useFollowing must be used within FollowingProvider');
  return ctx;
}
