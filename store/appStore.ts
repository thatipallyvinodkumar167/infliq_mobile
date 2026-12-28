import { createStore, useStore } from './createStore';

export type HomeTab = 'verified' | 'pulse' | 'hashtags';

export interface AppStoreState {
  // Feed & Interactions
  likedPostIds: Record<string, boolean>;
  savedPostIds: Record<string, boolean>;
  toggleLikePost: (postId: string) => void;
  setPostLiked: (postId: string, liked: boolean) => void;
  toggleSavePost: (postId: string) => void;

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
}

export const appStore = createStore<AppStoreState>(
  (set, get) => ({
    likedPostIds: {},
    savedPostIds: {},
    toggleLikePost: (postId) => {
      const current = !!get().likedPostIds[postId];
      set((s) => ({ likedPostIds: { ...s.likedPostIds, [postId]: !current } }));
    },
    setPostLiked: (postId, liked) => {
      if (!!get().likedPostIds[postId] === liked) return;
      set((s) => ({ likedPostIds: { ...s.likedPostIds, [postId]: liked } }));
    },
    toggleSavePost: (postId) => {
      const current = !!get().savedPostIds[postId];
      set((s) => ({ savedPostIds: { ...s.savedPostIds, [postId]: !current } }));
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
  }),
  {
    key: '@infliq/app_store_v1',
    partialize: (s) => ({
      likedPostIds: s.likedPostIds,
      savedPostIds: s.savedPostIds,
      unreadChats: s.unreadChats,
      activeHomeTab: s.activeHomeTab,
    }),
  },
);

export function useAppStore<U>(selector: (state: AppStoreState) => U): U {
  return useStore(appStore, selector);
}
