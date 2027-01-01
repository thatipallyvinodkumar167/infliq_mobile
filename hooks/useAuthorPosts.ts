import { useCallback, useRef, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { POSTS_PAGE_SIZE, postsV2Api } from '../services/infliqApi';

/**
 * Posts and Shorts of one author, loaded page by page. "Posts" are photo posts and Vision videos
 * together, which the server lists separately, so each kind keeps its own position.
 */

type Kind = 'post' | 'vision' | 'short';
type Tab = 'posts' | 'shorts';
type Next = Record<Kind, number | false>;

const KINDS: Record<Tab, Kind[]> = { posts: ['post', 'vision'], shorts: ['short'] };
const NOTHING: Next = { post: false, vision: false, short: false };
/** If a page holds nothing new, look a few pages further before stopping. */
const MAX_EMPTY_PAGES = 5;

const rowsOf = (res: any): any[] =>
  Array.isArray(res?.posts)
    ? res.posts
    : Array.isArray(res?.shorts)
      ? res.shorts
      : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res)
          ? res
          : [];

const kindOf = (p: any): Kind => (p?.type === 'vision' || p?.type === 'short' ? p.type : 'post');
/** Marks videos from the Vision list, so tapping one opens the Vision player. */
const asKind = (kind: Kind, rows: any[]): any[] =>
  kind === 'vision' ? rows.map((p) => ({ ...p, isVision: true, type: p?.type || 'vision' })) : rows;
const createdAt = (p: any): number => new Date(p?.created_at ?? p?.createdAt ?? 0).getTime() || 0;

/** Drops failed uploads and repeats of the same post or media file. */
function cleanPosts(rows: any[]): any[] {
  const ids = new Set<string>();
  const mediaKeys = new Set<string>();
  const visionIds = new Set(rows.filter((p) => p?.isVision).map((p) => String(p.id)));
  return rows.map((p) => (p?.id && !p.isVision && visionIds.has(String(p.id)) ? { ...p, isVision: true } : p)).filter((p) => {
    if (!p?.id || p.type === 'short' || p.type === 'story' || ids.has(String(p.id))) return false;
    const media = Array.isArray(p.media) ? p.media[0] : null;
    const size = Number(p.playback?.sizeBytes ?? media?.size_bytes ?? 9999);
    if (p.playback?.status === 'failed' || (Number.isFinite(size) && size > 0 && size < 100)) return false;
    const key = String(p.playback?.mediaId || media?.id || media?.cdn_url || '');
    if (key && mediaKeys.has(key)) return false;
    ids.add(String(p.id));
    if (key) mediaKeys.add(key);
    return true;
  });
}

function cleanShorts(rows: any[]): any[] {
  const ids = new Set<string>();
  return rows.filter((p) => p?.id && !ids.has(String(p.id)) && ids.add(String(p.id)));
}

const clean = (tab: Tab, rows: any[]) => (tab === 'posts' ? cleanPosts(rows) : cleanShorts(rows));

export function useAuthorPosts() {
  const [items, setItems] = useState<Record<Tab, any[]>>({ posts: [], shorts: [] });
  const [errors, setErrors] = useState<Record<Tab, unknown>>({ posts: null, shorts: null });
  const [next, setNext] = useState<Next>(NOTHING);
  const [hasAnswer, setHasAnswer] = useState(false);
  const [loadingMore, setLoadingMore] = useState<Tab | null>(null);
  const [moreError, setMoreError] = useState<{ tab: Tab; error: unknown } | null>(null);

  // Always the latest values, for code that continues after a request.
  const itemsRef = useRef(items);
  const nextRef = useRef(next);
  const authorRef = useRef('');
  const refreshIdRef = useRef(0);
  const busyRef = useRef(false);

  const saveItems = (value: Record<Tab, any[]>) => {
    itemsRef.current = value;
    setItems(value);
  };
  const saveNext = (value: Next) => {
    nextRef.current = value;
    setNext(value);
  };

  /**
   * Loads the newest page of everything. Older pages already on screen stay, so coming back from a
   * post does not throw the user to the top. Returns null when a newer refresh replaced this one.
   */
  const refresh = useCallback(async (authorId: string) => {
    const refreshId = ++refreshIdRef.current;
    if (authorRef.current !== authorId) {
      authorRef.current = authorId;
      setHasAnswer(false);
      saveItems({ posts: [], shorts: [] });
      saveNext(NOTHING);
    }
    setMoreError(null);
    const failed: Partial<Record<Kind, unknown>> = {};
    const load = (type: Kind) =>
      postsV2Api
        .list({ type, authorId })
        .then((res: any) => asKind(type, rowsOf(res)))
        .catch((error: unknown) => {
          failed[type] = error;
          return null;
        });
    const [post, vision, short] = await Promise.all([load('post'), load('vision'), load('short')]);
    if (refreshId !== refreshIdRef.current) return null;

    const fresh: Record<Kind, any[] | null> = { post, vision, short };
    const nextPages = { ...nextRef.current };
    for (const kind of ['post', 'vision', 'short'] as Kind[]) {
      const rows = fresh[kind];
      if (!rows) {
        // Nothing of this kind loaded yet: the next scroll asks for its first page again.
        if (!itemsRef.current[kind === 'short' ? 'shorts' : 'posts'].some((p) => kindOf(p) === kind)) nextPages[kind] = 0;
      } else if (rows.length < POSTS_PAGE_SIZE) nextPages[kind] = false;
      else nextPages[kind] = Math.max(Number(nextPages[kind]) || 0, POSTS_PAGE_SIZE);
    }

    const merge = (tab: Tab) => {
      const newest = KINDS[tab].flatMap((kind) => fresh[kind] ?? []);
      const kept = itemsRef.current[tab].filter((p) => {
        const rows = fresh[tab === 'shorts' ? 'short' : kindOf(p)];
        if (!rows) return true;
        // Newer than the page's last row but not in it means it was deleted.
        return rows.length >= POSTS_PAGE_SIZE && createdAt(p) < createdAt(rows[rows.length - 1]);
      });
      return clean(tab, [...newest, ...kept]);
    };
    const merged = { posts: merge('posts'), shorts: merge('shorts') };
    saveItems(merged);
    saveNext(nextPages);
    setHasAnswer(true);
    setErrors({
      posts: merged.posts.length === 0 ? failed.post ?? failed.vision ?? null : null,
      shorts: merged.shorts.length === 0 ? failed.short ?? null : null,
    });
    return merged;
  }, []);

  const loadMore = useCallback(async (tab: Tab) => {
    if (busyRef.current || KINDS[tab].every((kind) => nextRef.current[kind] === false)) return;
    const authorId = authorRef.current;
    const isCurrent = () => authorRef.current === authorId;
    busyRef.current = true;
    setLoadingMore(tab);
    setMoreError(null);
    try {
      for (let attempt = 0; attempt < MAX_EMPTY_PAGES; attempt += 1) {
        const kinds = KINDS[tab].filter((kind) => nextRef.current[kind] !== false);
        if (kinds.length === 0) return;
        let failure: unknown = null;
        const pages = await Promise.all(
          kinds.map((type) =>
            postsV2Api
              .list({ type, authorId, offset: Number(nextRef.current[type]) })
              .then((res: any) => asKind(type, rowsOf(res)))
              .catch((error: unknown) => {
                failure = error;
                return null;
              }),
          ),
        );
        if (!isCurrent()) return;
        const nextPages = { ...nextRef.current };
        kinds.forEach((kind, i) => {
          const rows = pages[i];
          // A failed list keeps its position and is asked again next time.
          if (rows) nextPages[kind] = rows.length < POSTS_PAGE_SIZE ? false : Number(nextPages[kind]) + POSTS_PAGE_SIZE;
        });
        saveNext(nextPages);
        const before = itemsRef.current[tab].length;
        const after = clean(tab, [...itemsRef.current[tab], ...pages.flatMap((rows) => rows ?? [])]);
        if (after.length > before) {
          saveItems({ ...itemsRef.current, [tab]: after });
          return;
        }
        if (failure) throw failure;
      }
      const ended = { ...nextRef.current };
      for (const kind of KINDS[tab]) ended[kind] = false;
      saveNext(ended);
    } catch (error: unknown) {
      if (isCurrent()) setMoreError({ tab, error });
    } finally {
      busyRef.current = false;
      setLoadingMore(null);
    }
  }, []);

  const removePost = useCallback((id: string) => {
    saveItems({ ...itemsRef.current, posts: itemsRef.current.posts.filter((p) => String(p?.id) !== id) });
  }, []);

  const count = (tab: Tab) =>
    !hasAnswer || errors[tab] ? '–' : `${items[tab].length}${KINDS[tab].some((kind) => next[kind] !== false) ? '+' : ''}`;

  return {
    posts: items.posts,
    shorts: items.shorts,
    postsError: errors.posts,
    shortsError: errors.shorts,
    /** Loaded so far, with a "+" while there are more pages; a dash while unknown. */
    postsCount: count('posts'),
    shortsCount: count('shorts'),
    loadingMore,
    moreError,
    refresh,
    loadMore,
    removePost,
  };
}

/** True when a ScrollView is within about one screen of its end. */
export function isNearEnd({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>): boolean {
  const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
  return contentOffset.y + layoutMeasurement.height * 2 >= contentSize.height;
}
