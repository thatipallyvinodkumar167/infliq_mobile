import { AppState, type AppStateStatus } from 'react-native';

type PauseCallback = () => void;

interface ActivePlayer {
  id: string;
  pause: PauseCallback;
}

let activePlayer: ActivePlayer | null = null;
let appState: AppStateStatus = (AppState?.currentState as AppStateStatus) ?? 'active';
const pauseAllListeners = new Set<PauseCallback>();
let lifecycleWired = false;

function ensureAppStateListener() {
  if (lifecycleWired || typeof AppState?.addEventListener !== 'function') return;
  lifecycleWired = true;
  AppState.addEventListener('change', (nextState) => {
    appState = nextState;
    if (nextState === 'background' || nextState === 'inactive') {
      pauseAllPlayback();
    }
  });
}

export function isAppInForeground(): boolean {
  ensureAppStateListener();
  return appState === 'active';
}

/**
 * Claims exclusive playback for `id`, immediately pausing any other active video/audio player
 * so two videos or Reels can never play audio simultaneously.
 */
export function claimPlayback(id: string, pause: PauseCallback): void {
  ensureAppStateListener();
  if (activePlayer && activePlayer.id !== id) {
    try {
      activePlayer.pause();
    } catch {
      // Ignore already-released native player
    }
  }
  activePlayer = { id, pause };
}

/** Releases exclusive playback registration when a player pauses or unmounts. */
export function releasePlayback(id: string): void {
  if (activePlayer?.id === id) {
    activePlayer = null;
  }
}

/** Pauses the currently active player and notifies all subscribed screens/hooks. */
export function pauseAllPlayback(): void {
  if (activePlayer) {
    const current = activePlayer;
    activePlayer = null;
    try {
      current.pause();
    } catch {
      // Ignore already-released native player
    }
  }
  pauseAllListeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // Ignore listener errors
    }
  });
}

/** Subscribes to global pause-all events (e.g., app backgrounding or screen blur). */
export function onPauseAllPlayback(listener: PauseCallback): () => void {
  ensureAppStateListener();
  pauseAllListeners.add(listener);
  return () => {
    pauseAllListeners.delete(listener);
  };
}
