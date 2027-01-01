import { useCallback, useEffect, useRef, useState } from 'react';
import { PEOPLE_PAGE_SIZE, socialV2Api } from '../services/infliqApi';
import type { FollowingPerson } from './useFollowing';

type ListName = 'followers' | 'following';

/** Followers or following of one user, loaded page by page. Pass an empty userId to load nothing. */
export function usePeoplePages(list: ListName, userId: string) {
  const [people, setPeople] = useState<FollowingPerson[]>([]);
  const [loading, setLoading] = useState(!!userId);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [hasMore, setHasMore] = useState(false);

  const peopleRef = useRef<FollowingPerson[]>([]);
  const offsetRef = useRef(0);
  const hasMoreRef = useRef(false);
  const busyRef = useRef(false);
  const loadIdRef = useRef(0);

  const loadPage = useCallback(
    async (reset: boolean) => {
      if (!userId || (!reset && (busyRef.current || !hasMoreRef.current))) return;
      const loadId = reset ? ++loadIdRef.current : loadIdRef.current;
      busyRef.current = true;
      setError(null);
      if (reset) {
        offsetRef.current = 0;
        peopleRef.current = [];
        setPeople([]);
        setLoading(true);
      } else {
        setLoadingMore(true);
      }
      try {
        const res: any =
          list === 'followers'
            ? await socialV2Api.getFollowers(userId, offsetRef.current)
            : await socialV2Api.getFollowing(userId, offsetRef.current);
        if (loadId !== loadIdRef.current) return;
        const rows: any[] = [res?.[list], res?.users, res?.data, res].find(Array.isArray) ?? [];
        const shown = new Set(peopleRef.current.map((p) => p.id));
        const fresh: FollowingPerson[] = [];
        for (const raw of rows) {
          const u = raw?.follower ?? raw?.user ?? raw;
          const id = String(u?.id || u?.userId || '');
          if (!id || shown.has(id)) continue;
          shown.add(id);
          fresh.push({
            id,
            name: String(u.name || u.username || 'User'),
            handle: String(u.username || u.handle || 'user'),
            about: String(u.bio || u.about || ''),
            avatar: u.avatar ? String(u.avatar) : null,
          });
        }
        peopleRef.current = [...peopleRef.current, ...fresh];
        setPeople(peopleRef.current);
        offsetRef.current += PEOPLE_PAGE_SIZE;
        hasMoreRef.current = rows.length >= PEOPLE_PAGE_SIZE && fresh.length > 0;
        setHasMore(hasMoreRef.current);
      } catch (e: unknown) {
        if (loadId === loadIdRef.current) setError(e);
      } finally {
        if (loadId === loadIdRef.current) {
          busyRef.current = false;
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [list, userId],
  );

  useEffect(() => {
    if (userId) loadPage(true);
    else setLoading(false);
    return () => {
      // Ignore replies for a user we have moved away from.
      loadIdRef.current += 1;
      busyRef.current = false;
    };
  }, [userId, loadPage]);

  const reload = useCallback(() => loadPage(true), [loadPage]);
  const loadMore = useCallback(() => loadPage(false), [loadPage]);

  return { people, loading, loadingMore, error, hasMore, reload, loadMore };
}
