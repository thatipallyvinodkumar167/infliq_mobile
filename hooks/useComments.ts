import { tr } from '../i18n/app';
import { useCallback, useEffect, useRef, useState } from 'react';
import { COMMENTS_PAGE_SIZE, engagementV2Api } from '../services/infliqApi';
import { appStore } from '../store';

export type CommentSort = 'top' | 'newest';
export type CommentItem = {
  id: string;
  authorId?: string;
  name: string;
  username: string;
  avatar: string | null;
  time: string;
  createdAt: number;
  text: string;
  likes: number;
  liked: boolean;
  /** How many replies the server says there are. */
  replies: number;
};
type Replies = { open: boolean; items: CommentItem[]; loading: boolean; ended: boolean; error: unknown };
type Me = { id?: string; name?: string; username?: string; avatar?: string | null } | null | undefined;

/** Short age, like "5m", "3h" or "12w". */
export function shortAge(at: number, now = Date.now()): string {
  const mins = Math.floor((now - at) / 60000);
  if (!Number.isFinite(mins) || mins < 1) return tr('now');
  if (mins < 60) return tr('{0}m', [mins]);
  const hours = Math.floor(mins / 60);
  if (hours < 24) return tr('{0}h', [hours]);
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d` : `${Math.floor(days / 7)}w`;
}

export function toComment(raw: any): CommentItem {
  const author = raw.author ?? raw.user ?? {};
  const authorId = author.id || raw.author_id || raw.user_id;
  const at = new Date(raw.created_at || raw.createdAt || Date.now()).getTime();
  return {
    id: String(raw.id),
    authorId: authorId ? String(authorId) : undefined,
    name: String(author.name || author.username || 'User'),
    username: String(author.username || author.name || 'user'),
    avatar: author.avatar || null,
    time: shortAge(at),
    createdAt: at,
    text: String(raw.body || raw.text || raw.content || ''),
    likes: Number(raw.likes_count ?? raw.likesCount ?? 0),
    liked: Boolean(raw.isLiked ?? raw.is_liked ?? raw.viewer_liked ?? false),
    replies: Number(raw.repliesCount ?? raw.replies_count ?? 0),
  };
}

/** Says why comments are unavailable when the server gave a reason; other errors keep the general wording. */
export function commentsErrorText(err: unknown): unknown {
  const e = err as { status?: number; code?: string } | null;
  if (e?.code === 'PRIVATE_ACCOUNT') return 'This account is private.';
  if (e?.code === 'PRIVATE_COMMUNITY') return 'Join this community to see this post.';
  if (e?.status === 404) return 'This post is no longer available.';
  return err;
}

const without = (list: CommentItem[], shown: CommentItem[]) => {
  const ids = new Set(shown.map((x) => x.id));
  return list.filter((x) => !ids.has(x.id));
};
const oldestFirst = (list: CommentItem[]) => [...list].sort((a, b) => a.createdAt - b.createdAt);

/**
 * The comments of one post. With `focusId` (from a notification) that comment, or the thread its
 * reply is in, comes first.
 */
export function useComments(postId: string, focusId: string | null, me: Me) {
  const [sort, setSortState] = useState<CommentSort>(focusId ? 'newest' : 'top');
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [replies, setReplies] = useState<Record<string, Replies>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<unknown>(null);

  const repliesRef = useRef(replies);
  repliesRef.current = replies;
  const meId = me?.id ? String(me.id) : '';
  /** Offset of the next page; false once the last page is loaded. */
  const nextRef = useRef<number | false>(false);
  const busyRef = useRef(false);
  const loadIdRef = useRef(0);
  /** The comment posted last from here, so the list can animate it in. */
  const lastAddedRef = useRef<string | null>(null);
  const likingRef = useRef(new Set<string>());

  useEffect(
    () => () => {
      loadIdRef.current += 1;
    },
    [],
  );

  const fetchPage = useCallback(
    async (by: CommentSort, offset: number, parentId?: string) => {
      const res: any = await engagementV2Api.getComments(postId, by, parentId, offset);
      const raw: any[] = Array.isArray(res?.comments) ? res.comments : Array.isArray(res) ? res : [];
      return { items: raw.map(toComment), last: raw.length < COMMENTS_PAGE_SIZE };
    },
    [postId],
  );

  const load = useCallback(
    async (by: CommentSort) => {
      const loadId = ++loadIdRef.current;
      busyRef.current = false;
      setLoadingMore(false);
      setMoreError(null);
      setLoading(true);
      setError(null);
      try {
        const first = await fetchPage(by, 0);
        let items = first.items;
        let next: number | false = first.last ? false : COMMENTS_PAGE_SIZE;
        let opened: Record<string, Replies> = {};
        if (focusId) {
          // The server cannot look up one comment, so check the newest pages and their likeliest threads.
          let page = items;
          for (let pages = 1; ; pages += 1) {
            let found = page.find((x) => x.id === focusId);
            if (!found) {
              const threads = page
                .filter((x) => x.replies > 0)
                .sort((a, b) => Number(b.authorId === meId) - Number(a.authorId === meId))
                .slice(0, 6);
              const loaded = await Promise.all(
                threads.map((x) => fetchPage('newest', 0, x.id).then((r) => ({ x, r })).catch(() => null)),
              );
              const hit = loaded.find((l) => l?.r.items.some((i) => i.id === focusId));
              if (hit) {
                found = hit.x;
                opened = { [hit.x.id]: { open: true, items: oldestFirst(hit.r.items), loading: false, ended: hit.r.last, error: null } };
              }
            }
            if (found) {
              const top = found;
              items = [top, ...items.filter((x) => x.id !== top.id)];
              break;
            }
            if (next === false || pages >= 3 || loadId !== loadIdRef.current) break;
            const more = await fetchPage(by, next).catch(() => null);
            if (!more) break;
            page = without(more.items, items);
            items = [...items, ...page];
            next = more.last ? false : next + COMMENTS_PAGE_SIZE;
          }
        }
        if (loadId !== loadIdRef.current) return;
        nextRef.current = next;
        setComments(items);
        setReplies(opened);
      } catch (err: unknown) {
        if (loadId === loadIdRef.current) setError(err);
      } finally {
        if (loadId === loadIdRef.current) setLoading(false);
      }
    },
    [fetchPage, focusId, meId],
  );

  useEffect(() => {
    void load(sort);
  }, [load, sort]);

  const loadMore = useCallback(async () => {
    if (busyRef.current || nextRef.current === false) return;
    const loadId = loadIdRef.current;
    const offset = nextRef.current;
    busyRef.current = true;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const page = await fetchPage(sort, offset);
      if (loadId !== loadIdRef.current) return;
      nextRef.current = page.last ? false : offset + COMMENTS_PAGE_SIZE;
      // New comments shift the pages, so the same comment can arrive twice.
      setComments((prev) => [...prev, ...without(page.items, prev)]);
    } catch (err: unknown) {
      if (loadId === loadIdRef.current) setMoreError(err);
    } finally {
      if (loadId === loadIdRef.current) {
        busyRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [fetchPage, sort]);

  const patchReplies = (id: string, patch: (r: Replies) => Partial<Replies>) =>
    setReplies((all) => {
      const now = all[id] ?? { open: false, items: [], loading: false, ended: false, error: null };
      return { ...all, [id]: { ...now, ...patch(now) } };
    });

  /** Shows a thread's replies, or the next page of them if it is already open. */
  const openReplies = useCallback(
    async (id: string) => {
      const now = repliesRef.current[id];
      if (now?.loading) return;
      if (now && !now.open && now.items.length > 0) {
        patchReplies(id, () => ({ open: true }));
        return;
      }
      const loadId = loadIdRef.current;
      patchReplies(id, () => ({ loading: true, error: null }));
      try {
        const page = await fetchPage('newest', now?.items.length ?? 0, id);
        if (loadId !== loadIdRef.current) return;
        patchReplies(id, (r) => ({
          open: true,
          loading: false,
          ended: page.last,
          items: oldestFirst([...r.items, ...without(page.items, r.items)]),
        }));
      } catch (err: unknown) {
        if (loadId === loadIdRef.current) patchReplies(id, () => ({ loading: false, error: err }));
      }
    },
    [fetchPage],
  );
  const hideReplies = useCallback((id: string) => patchReplies(id, () => ({ open: false })), []);

  /** Updates the comment number shown on the post itself. */
  const syncCount = () => {
    engagementV2Api
      .batchMetrics([postId])
      .then((res: any) => appStore.getState().syncPostMetrics(res?.metrics))
      .catch(() => undefined);
  };

  const patchItem = (id: string, threadId: string | null, patch: (x: CommentItem) => Partial<CommentItem>) => {
    const apply = (list: CommentItem[]) => list.map((x) => (x.id === id ? { ...x, ...patch(x) } : x));
    if (threadId) patchReplies(threadId, (r) => ({ items: apply(r.items) }));
    else setComments(apply);
  };

  const add = async (body: string, threadId?: string) => {
    const res: any = await engagementV2Api.addComment(postId, body, threadId);
    const raw = res?.comment ?? res?.data;
    syncCount();
    if (!raw?.id || error) {
      void load(sort);
      return;
    }
    const made = toComment({
      ...raw,
      body: raw.body || body,
      author: raw.author ?? { id: me?.id, name: me?.name, username: me?.username, avatar: me?.avatar },
    });
    lastAddedRef.current = made.id;
    if (threadId) {
      patchReplies(threadId, (r) => ({ open: true, items: [...without(r.items, [made]), made] }));
      setComments((prev) => prev.map((x) => (x.id === threadId ? { ...x, replies: x.replies + 1 } : x)));
    } else {
      setComments((prev) => [made, ...without(prev, [made])]);
    }
  };

  const remove = async (item: CommentItem, threadId: string | null) => {
    try {
      await engagementV2Api.deleteComment(item.id);
    } catch (err) {
      // Already gone: show it as deleted.
      if ((err as { status?: number })?.status !== 404) throw err;
    }
    syncCount();
    if (threadId) {
      patchReplies(threadId, (r) => ({ items: r.items.filter((x) => x.id !== item.id) }));
      setComments((prev) => prev.map((x) => (x.id === threadId ? { ...x, replies: Math.max(0, x.replies - 1) } : x)));
    } else {
      setComments((prev) => prev.filter((x) => x.id !== item.id));
    }
  };

  const toggleLike = async (item: CommentItem, threadId: string | null) => {
    if (likingRef.current.has(item.id)) return;
    likingRef.current.add(item.id);
    const next = !item.liked;
    patchItem(item.id, threadId, (x) => ({ liked: next, likes: Math.max(0, x.likes + (next ? 1 : -1)) }));
    try {
      await (next ? engagementV2Api.likeComment(item.id) : engagementV2Api.unlikeComment(item.id));
    } catch (err) {
      patchItem(item.id, threadId, () => ({ liked: item.liked, likes: item.likes }));
      throw err;
    } finally {
      likingRef.current.delete(item.id);
    }
  };

  return {
    lastAddedRef,
    sort,
    setSort: setSortState,
    comments,
    replies,
    loading,
    error,
    loadingMore,
    moreError,
    reload: () => load(sort),
    loadMore,
    openReplies,
    hideReplies,
    add,
    remove,
    toggleLike,
  };
}
