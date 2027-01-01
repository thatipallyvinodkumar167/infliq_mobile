import { createStore, useStore } from './createStore';

export type HomeTab = 'verified' | 'pulse' | 'hashtags';

export interface AppStoreState {
  // Feed & Interactions
  likedPostIds: Record<string, boolean>;
  postLikeCounts: Record<string, number>;
  savedPostIds: Record<string, boolean>;
  repostedPostIds: Record<string, boolean>;
  postRepostCounts: Record<string, number>;
  postCommentCounts: Record<string, number>;
  hiddenLikePostIds: Record<string, boolean>;
  hiddenSharePostIds: Record<string, boolean>;
  commentsDisabledPostIds: Record<string, boolean>;
  unreadNotificationsCount: number;
  toggleLikePost: (postId: string) => void;
  setPostLiked: (postId: string, liked: boolean) => void;
  setPostLikeCount: (postId: string, count: number) => void;
  setUnreadNotificationsCount: (count: number) => void;
  syncPostMetrics: (metricsMap: Record<string, any>) => void;
  resetEngagementState: () => void;
  toggleSavePost: (postId: string) => void;
  setPostSaved: (postId: string, saved: boolean) => void;
  setPostReposted: (postId: string, reposted: boolean) => void;
  setPostRepostCount: (postId: string, count: number) => void;
  setPostHideLikes: (postId: string, hidden: boolean) => void;
  setPostHideShares: (postId: string, hidden: boolean) => void;
  setPostCommentsDisabled: (postId: string, disabled: boolean) => void;

  // Chat & Real-time status
  socketConnected: boolean;
  unreadChats: Record<string, number>;
  setSocketConnected: (connected: boolean) => void;
  incrementUnreadChat: (chatId: string) => void;
  clearUnreadChat: (chatId: string) => void;

  // Active Call state
  activeCallPeer: string | null;
  callMuted: boolean;
  setActiveCallPeer: (peer: string | null) => void;
  setCallMuted: (muted: boolean) => void;

  // UI state
  activeHomeTab: HomeTab;
  setActiveHomeTab: (tab: HomeTab) => void;
  lastNonCreateTab: string;
  setLastNonCreateTab: (tab: string) => void;
}

export const appStore = createStore<AppStoreState>(
  (set, get) => ({
    likedPostIds: {},
    postLikeCounts: {},
    savedPostIds: {},
    repostedPostIds: {},
    postRepostCounts: {},
    postCommentCounts: {},
    hiddenLikePostIds: {},
    hiddenSharePostIds: {},
    commentsDisabledPostIds: {},
    unreadNotificationsCount: 0,
    toggleLikePost: (postId) => {
      const current = !!get().likedPostIds[postId];
      set((s) => ({ likedPostIds: { ...s.likedPostIds, [postId]: !current } }));
    },
    setPostLiked: (postId, liked) => {
      if (!!get().likedPostIds[postId] === liked) return;
      set((s) => ({ likedPostIds: { ...s.likedPostIds, [postId]: liked } }));
    },
    setPostLikeCount: (postId, count) => {
      const safe = Math.max(0, Number(count) || 0);
      if (get().postLikeCounts[postId] === safe) return;
      set((s) => ({ postLikeCounts: { ...s.postLikeCounts, [postId]: safe } }));
    },
    setUnreadNotificationsCount: (count) => {
      const safe = Math.max(0, Number(count) || 0);
      if (get().unreadNotificationsCount === safe) return;
      set({ unreadNotificationsCount: safe });
    },
    syncPostMetrics: (metricsMap) => {
      if (!metricsMap || typeof metricsMap !== 'object') return;
      set((s) => {
        const nextCounts = { ...s.postLikeCounts };
        const nextLiked = { ...s.likedPostIds };
        const nextRepostCounts = { ...s.postRepostCounts };
        const nextReposted = { ...s.repostedPostIds };
        const nextCommentCounts = { ...s.postCommentCounts };
        let changed = false;
        for (const [id, m] of Object.entries(metricsMap)) {
          if (!id || !m || typeof m !== 'object') continue;
          const rawCnt = (m as any).likesCount ?? (m as any).likes_count;
          if (typeof rawCnt === 'number' && Number.isFinite(rawCnt)) {
            const safe = Math.max(0, rawCnt);
            if (nextCounts[id] !== safe) {
              nextCounts[id] = safe;
              changed = true;
            }
          }
          const rawLiked = (m as any).viewerLiked ?? (m as any).isLiked ?? (m as any).liked;
          if (typeof rawLiked === 'boolean' && !!nextLiked[id] !== rawLiked) {
            nextLiked[id] = rawLiked;
            changed = true;
          }
          const rawComments = (m as any).commentsCount ?? (m as any).comments_count;
          if (typeof rawComments === 'number' && Number.isFinite(rawComments) && nextCommentCounts[id] !== rawComments) {
            nextCommentCounts[id] = Math.max(0, rawComments);
            changed = true;
          }
          const rawRepCnt = (m as any).repostsCount ?? (m as any).reposts_count;
          if (typeof rawRepCnt === 'number' && Number.isFinite(rawRepCnt)) {
            const safeRep = Math.max(0, rawRepCnt);
            if (nextRepostCounts[id] !== safeRep) {
              nextRepostCounts[id] = safeRep;
              changed = true;
            }
          }
          const rawRep = (m as any).viewerReposted ?? (m as any).isReposted ?? (m as any).reposted;
          if (typeof rawRep === 'boolean' && !!nextReposted[id] !== rawRep) {
            nextReposted[id] = rawRep;
            changed = true;
          }
        }
        return changed
          ? { postLikeCounts: nextCounts, likedPostIds: nextLiked, postRepostCounts: nextRepostCounts, repostedPostIds: nextReposted, postCommentCounts: nextCommentCounts }
          : {};
      });
    },
    resetEngagementState: () => set({ likedPostIds: {}, postLikeCounts: {}, savedPostIds: {}, repostedPostIds: {}, postRepostCounts: {}, postCommentCounts: {}, unreadNotificationsCount: 0 }),
    toggleSavePost: (postId) => {
      const current = !!get().savedPostIds[postId];
      set((s) => ({ savedPostIds: { ...s.savedPostIds, [postId]: !current } }));
    },
    setPostSaved: (postId, saved) => {
      if (!!get().savedPostIds[postId] === saved) return;
      set((s) => ({ savedPostIds: { ...s.savedPostIds, [postId]: saved } }));
    },
    setPostReposted: (postId, reposted) => {
      if (!!get().repostedPostIds[postId] === reposted) return;
      set((s) => ({ repostedPostIds: { ...s.repostedPostIds, [postId]: reposted } }));
    },
    setPostRepostCount: (postId, count) => {
      const safe = Math.max(0, Number(count) || 0);
      if (get().postRepostCounts[postId] === safe) return;
      set((s) => ({ postRepostCounts: { ...s.postRepostCounts, [postId]: safe } }));
    },
    setPostHideLikes: (postId, hidden) => {
      if (!!get().hiddenLikePostIds[postId] === hidden) return;
      set((s) => ({ hiddenLikePostIds: { ...s.hiddenLikePostIds, [postId]: hidden } }));
    },
    setPostHideShares: (postId, hidden) => {
      if (!!get().hiddenSharePostIds[postId] === hidden) return;
      set((s) => ({ hiddenSharePostIds: { ...s.hiddenSharePostIds, [postId]: hidden } }));
    },
    setPostCommentsDisabled: (postId, disabled) => {
      if (!!get().commentsDisabledPostIds[postId] === disabled) return;
      set((s) => ({ commentsDisabledPostIds: { ...s.commentsDisabledPostIds, [postId]: disabled } }));
    },

    socketConnected: false,
    unreadChats: {},
    setSocketConnected: (socketConnected) => set({ socketConnected }),
    incrementUnreadChat: (chatId) =>
      set((s) => ({
        unreadChats: { ...s.unreadChats, [chatId]: (s.unreadChats[chatId] ?? 0) + 1 },
      })),
    clearUnreadChat: (chatId) =>
      set((s) => {
        if (!s.unreadChats[chatId]) return {};
        const next = { ...s.unreadChats };
        delete next[chatId];
        return { unreadChats: next };
      }),

    activeCallPeer: null,
    callMuted: false,
    setActiveCallPeer: (activeCallPeer) => set({ activeCallPeer }),
    setCallMuted: (callMuted) => set({ callMuted }),

    activeHomeTab: 'verified',
    setActiveHomeTab: (activeHomeTab) => set({ activeHomeTab }),
    lastNonCreateTab: 'explore-screen',
    setLastNonCreateTab: (lastNonCreateTab) => set({ lastNonCreateTab }),
  }),
  {
    key: '@infliq/app_store_v1',
    partialize: (s) => ({
      likedPostIds: s.likedPostIds,
      savedPostIds: s.savedPostIds,
      repostedPostIds: s.repostedPostIds,
      hiddenLikePostIds: s.hiddenLikePostIds,
      hiddenSharePostIds: s.hiddenSharePostIds,
      commentsDisabledPostIds: s.commentsDisabledPostIds,
      unreadChats: s.unreadChats,
      activeHomeTab: s.activeHomeTab,
    }),
  },
);

export function useAppStore<U>(selector: (state: AppStoreState) => U): U {
  return useStore(appStore, selector);
}
