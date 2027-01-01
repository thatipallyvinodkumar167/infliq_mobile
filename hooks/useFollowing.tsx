import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './useAuth';
import { PEOPLE_PAGE_SIZE, socialV2Api } from '../services/infliqApi';

const STORAGE_KEY = 'infliq_following_v2';
/** Safety stop for the page loop. The server itself works with at most 5,000 followed accounts. */
const MAX_FOLLOWING = 5000;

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
  /** Set when the latest refresh failed, so an old or empty list is not mistaken for the real one. */
  followingError: unknown;
}

const FollowingContext = createContext<FollowingContextValue | null>(null);

export function FollowingProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const [followingList, setFollowingList] = useState<FollowingPerson[]>([]);
  const [followingError, setFollowingError] = useState<unknown>(null);
  const refreshIdRef = useRef(0);
  /** Follow/unfollow taps made while pages are still loading; null means unfollowed. */
  const tapsRef = useRef(new Map<string, FollowingPerson | null>());

  const persist = useCallback((list: FollowingPerson[]) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list)).catch(() => {});
  }, []);

  const refreshFollowing = useCallback(async () => {
    const refreshId = ++refreshIdRef.current;
    if (!isAuthenticated || !user?.id) {
      setFollowingList([]);
      setFollowingError(null);
      return;
    }
    tapsRef.current.clear();
    const byId = new Map<string, FollowingPerson>();
    try {
      for (let offset = 0; offset < MAX_FOLLOWING; offset += PEOPLE_PAGE_SIZE) {
        const res: any = await socialV2Api.getFollowing(user.id, offset);
        if (refreshId !== refreshIdRef.current) return;
        const rows: any[] = Array.isArray(res?.following)
          ? res.following
          : Array.isArray(res?.users)
            ? res.users
            : Array.isArray(res?.data)
              ? res.data
              : Array.isArray(res)
                ? res
                : [];
        const sizeBefore = byId.size;
        for (const u of rows) {
          const id = String(u?.id || u?.userId || '');
          if (!id) continue;
          byId.set(id, {
            id,
            name: String(u.name || u.username || 'User'),
            handle: String(u.username || u.handle || 'user'),
            about: String(u.bio || u.about || ''),
            avatar: u.avatar ? String(u.avatar) : null,
          });
        }
        if (rows.length < PEOPLE_PAGE_SIZE || byId.size === sizeBefore) break;
      }
      let list = [...byId.values()];
      for (const [id, person] of tapsRef.current) {
        list = list.filter((p) => p.id !== id);
        if (person) list.unshift(person);
      }
      setFollowingList(list);
      setFollowingError(null);
      persist(list);
    } catch (error) {
      if (refreshId !== refreshIdRef.current) return;
      setFollowingError(error);
      // Keep what is already on screen; otherwise use the last saved list plus the pages that did load.
      const raw = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
      if (refreshId !== refreshIdRef.current) return;
      let saved: FollowingPerson[] = [];
      try {
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) saved = parsed;
      } catch {
        // An unreadable cache is the same as no cache.
      }
      setFollowingList((prev) =>
        prev.length > 0 ? prev : [...byId.values(), ...saved.filter((p) => !byId.has(p.id))],
      );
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
      if (!person.id || (user?.id && person.id === user.id)) return;
      const currentlyFollowing = followingList.some((p) => p.id === person.id);
      tapsRef.current.set(person.id, currentlyFollowing ? null : person);
      setFollowingList((prev) => {
        const exists = prev.some((p) => p.id === person.id);
        const next = exists ? prev.filter((p) => p.id !== person.id) : [person, ...prev];
        persist(next);
        return next;
      });
      const req = currentlyFollowing
        ? socialV2Api.unfollow(person.id)
        : socialV2Api.follow(person.id);
      req.catch(() => {
        tapsRef.current.delete(person.id);
        setFollowingList((prev) => {
          const exists = prev.some((p) => p.id === person.id);
          if (currentlyFollowing && !exists) {
            const next = [person, ...prev];
            persist(next);
            return next;
          }
          if (!currentlyFollowing && exists) {
            const next = prev.filter((p) => p.id !== person.id);
            persist(next);
            return next;
          }
          return prev;
        });
      });
    },
    [followingList, persist, user?.id],
  );

  const followingCount = followingList.length;

  const value = useMemo(
    () => ({ followingList, followingCount, isFollowing, toggleFollow, refreshFollowing, followingError }),
    [followingList, followingCount, isFollowing, toggleFollow, refreshFollowing, followingError],
  );

  return <FollowingContext.Provider value={value}>{children}</FollowingContext.Provider>;
}

export function useFollowing() {
  const ctx = useContext(FollowingContext);
  if (!ctx) throw new Error('useFollowing must be used within FollowingProvider');
  return ctx;
}
