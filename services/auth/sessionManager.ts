import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { AppState, Platform } from 'react-native';
import { withDeadline } from '../http';

const ACCESS_TOKEN_KEY = 'infliq_access_token';
const REFRESH_TOKEN_KEY = 'infliq_refresh_token';
const SESSION_ID_KEY = 'infliq_session_id';
const LEGACY_ACCESS_KEY = 'accessToken';
const LEGACY_REFRESH_KEY = 'refreshToken';
const LEGACY_ASYNC_AUTH_KEY = 'auth_token';

const PROACTIVE_REFRESH_BUFFER_SEC = 60;
const MIN_TIMER_DELAY_MS = 5_000;
const MAX_TIMER_DELAY_MS = 24 * 60 * 60 * 1000;

function readDevHost(value: string | undefined): string | null {
  if (!value) return null;
  const host = value.replace(/^[a-z]+:\/\//, '').split('/')[0]?.split(':')[0];
  return host || null;
}

export function resolveApiBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL.replace(/\/$/, '');
  }
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    const host =
      readDevHost((Constants.expoGoConfig as { debuggerHost?: string } | null)?.debuggerHost) ||
      readDevHost(Constants.expoConfig?.hostUri) ||
      '127.0.0.1';
    return `http://${host}:3000/api`;
  }
  return 'https://api.infliq.com/api';
}

export const API_BASE_URL = resolveApiBaseUrl();

type WebStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

function getWebStorage(): WebStorage | null {
  const g = globalThis as unknown as { localStorage?: WebStorage };
  return g.localStorage ?? null;
}

// Pure-JS base64url decoder so JWT expiry inspection works reliably in Hermes, Node, and Web.
function decodeBase64Url(input: string): string | null {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4;
    const padded = pad ? normalized + '='.repeat(4 - pad) : normalized;
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let bytes: number[] = [];
    for (let i = 0; i < padded.length; i += 4) {
      const c1 = chars.indexOf(padded[i]);
      const c2 = chars.indexOf(padded[i + 1]);
      const c3 = padded[i + 2] === '=' ? -1 : chars.indexOf(padded[i + 2]);
      const c4 = padded[i + 3] === '=' ? -1 : chars.indexOf(padded[i + 3]);
      if (c1 < 0 || c2 < 0) return null;
      bytes.push((c1 << 2) | (c2 >> 4));
      if (c3 >= 0) bytes.push(((c2 & 15) << 4) | (c3 >> 2));
      if (c4 >= 0) bytes.push(((c3 & 3) << 6) | c4);
    }
    return decodeURIComponent(
      bytes.map((b) => `%${b.toString(16).padStart(2, '0')}`).join(''),
    );
  } catch {
    return null;
  }
}

/** Extracts the `exp` (Unix seconds) claim from a JWT, or `null` for non-JWT/opaque tokens. */
export function decodeJwtExp(token: string | null | undefined): number | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const json = decodeBase64Url(parts[1]);
  if (!json) return null;
  try {
    const payload = JSON.parse(json) as { exp?: unknown };
    return typeof payload.exp === 'number' && Number.isFinite(payload.exp) ? payload.exp : null;
  } catch {
    return null;
  }
}

/** Returns true only when `token` is a JWT whose `exp` is within `bufferSeconds` of now (or already passed). */
export function isTokenExpiringSoon(
  token: string | null | undefined,
  bufferSeconds = PROACTIVE_REFRESH_BUFFER_SEC,
): boolean {
  const exp = decodeJwtExp(token);
  if (exp === null) return false;
  return Date.now() / 1000 >= exp - bufferSeconds;
}

type AuthChangeListener = () => void;
type TokenRefreshListener = (accessToken: string) => void;
type SessionExpiredListener = () => void;

const authListeners = new Set<AuthChangeListener>();
const tokenRefreshListeners = new Set<TokenRefreshListener>();
const sessionExpiredListeners = new Set<SessionExpiredListener>();

export function onAuthTokenChange(listener: AuthChangeListener): () => void {
  authListeners.add(listener);
  return () => {
    authListeners.delete(listener);
  };
}

export function onTokenRefreshed(listener: TokenRefreshListener): () => void {
  tokenRefreshListeners.add(listener);
  return () => {
    tokenRefreshListeners.delete(listener);
  };
}

export function onSessionExpired(listener: SessionExpiredListener): () => void {
  sessionExpiredListeners.add(listener);
  return () => {
    sessionExpiredListeners.delete(listener);
  };
}

function notifyAuthChanged() {
  authListeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore listener errors
    }
  });
}

function notifyTokenRefreshed(accessToken: string) {
  tokenRefreshListeners.forEach((cb) => {
    try {
      cb(accessToken);
    } catch {
      // ignore listener errors
    }
  });
}

function notifySessionExpired() {
  sessionExpiredListeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore listener errors
    }
  });
}

let refreshTimer: ReturnType<typeof setTimeout> | null = null;

function clearScheduledRefresh() {
  if (refreshTimer) {
    clearTimeout(refreshTimer);
    refreshTimer = null;
  }
}

function scheduleProactiveRefresh(accessToken: string | null) {
  clearScheduledRefresh();
  const exp = decodeJwtExp(accessToken);
  if (exp === null) return;

  const targetMs = (exp - PROACTIVE_REFRESH_BUFFER_SEC) * 1000 - Date.now();
  const delayMs = Math.min(Math.max(targetMs, MIN_TIMER_DELAY_MS), MAX_TIMER_DELAY_MS);
  refreshTimer = setTimeout(() => {
    refreshTimer = null;
    void refreshAccessToken();
  }, delayMs);
}

export const tokenStorage = {
  async saveTokens(
    accessToken: string,
    refreshToken: string,
    sessionId?: string,
    options?: { silent?: boolean },
  ): Promise<void> {
    if (Platform.OS === 'web') {
      const storage = getWebStorage();
      storage?.setItem(ACCESS_TOKEN_KEY, accessToken);
      storage?.setItem(LEGACY_ACCESS_KEY, accessToken);
      if (refreshToken) {
        storage?.setItem(REFRESH_TOKEN_KEY, refreshToken);
        storage?.setItem(LEGACY_REFRESH_KEY, refreshToken);
      }
      if (sessionId) storage?.setItem(SESSION_ID_KEY, sessionId);
      scheduleProactiveRefresh(accessToken);
      if (!options?.silent) notifyAuthChanged();
      return;
    }

    const ops: Promise<unknown>[] = [
      SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken),
      SecureStore.setItemAsync(LEGACY_ACCESS_KEY, accessToken),
      AsyncStorage.setItem(LEGACY_ASYNC_AUTH_KEY, accessToken).catch(() => {}),
    ];
    if (refreshToken) {
      ops.push(
        SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken),
        SecureStore.setItemAsync(LEGACY_REFRESH_KEY, refreshToken),
      );
    }
    if (sessionId) {
      ops.push(SecureStore.setItemAsync(SESSION_ID_KEY, sessionId));
    }
    await Promise.all(ops);
    scheduleProactiveRefresh(accessToken);
    if (!options?.silent) notifyAuthChanged();
  },

  async getAccessToken(): Promise<string | null> {
    if (Platform.OS === 'web') {
      const storage = getWebStorage();
      return storage?.getItem(ACCESS_TOKEN_KEY) ?? storage?.getItem(LEGACY_ACCESS_KEY) ?? null;
    }
    return (
      (await SecureStore.getItemAsync(ACCESS_TOKEN_KEY)) ??
      (await SecureStore.getItemAsync(LEGACY_ACCESS_KEY)) ??
      (await AsyncStorage.getItem(LEGACY_ASYNC_AUTH_KEY).catch(() => null))
    );
  },

  async getRefreshToken(): Promise<string | null> {
    if (Platform.OS === 'web') {
      const storage = getWebStorage();
      return storage?.getItem(REFRESH_TOKEN_KEY) ?? storage?.getItem(LEGACY_REFRESH_KEY) ?? null;
    }
    return (
      (await SecureStore.getItemAsync(REFRESH_TOKEN_KEY)) ??
      (await SecureStore.getItemAsync(LEGACY_REFRESH_KEY))
    );
  },

  async clear(): Promise<void> {
    clearScheduledRefresh();
    await AsyncStorage.multiRemove([LEGACY_ASYNC_AUTH_KEY, 'user_data']).catch(() => {});
    if (Platform.OS === 'web') {
      const storage = getWebStorage();
      storage?.removeItem(ACCESS_TOKEN_KEY);
      storage?.removeItem(REFRESH_TOKEN_KEY);
      storage?.removeItem(SESSION_ID_KEY);
      storage?.removeItem(LEGACY_ACCESS_KEY);
      storage?.removeItem(LEGACY_REFRESH_KEY);
      notifyAuthChanged();
      return;
    }
    await Promise.allSettled([
      SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
      SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
      SecureStore.deleteItemAsync(SESSION_ID_KEY),
      SecureStore.deleteItemAsync(LEGACY_ACCESS_KEY),
      SecureStore.deleteItemAsync(LEGACY_REFRESH_KEY),
    ]);
    notifyAuthChanged();
  },
};

let refreshInFlight: Promise<string | null> | null = null;

/**
 * Single-flight refresh across the entire app (REST, uploads, Vision, Socket.IO, foreground resume).
 * Pass `failedAccessToken` when triggered by a 401 so concurrent callers don't replay a rotated refresh token.
 */
export async function refreshAccessToken(failedAccessToken?: string): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      // If another request already rotated the token while we were waiting, reuse it immediately.
      if (failedAccessToken) {
        const currentToken = await tokenStorage.getAccessToken();
        if (currentToken && currentToken !== failedAccessToken && !isTokenExpiringSoon(currentToken, 10)) {
          return currentToken;
        }
      }

      const refreshToken = await tokenStorage.getRefreshToken();
      if (!refreshToken) {
        await tokenStorage.clear();
        notifySessionExpired();
        return null;
      }

      const deviceId =
        Platform.OS === 'web' ? null : await SecureStore.getItemAsync('deviceId').catch(() => null);

      // A refresh must not hang: every request waits for it. A timeout lands in the catch below,
      // which keeps the stored tokens.
      const res = await withDeadline(async (signal) => {
        const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: 'POST',
          signal,
          headers: {
            'Content-Type': 'application/json',
            'x-device-type': Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
          },
          body: JSON.stringify({
            refreshToken,
            ...(deviceId ? { deviceId } : {}),
          }),
        });
        return { ok: response.ok, status: response.status, body: response.ok ? await response.json() : null };
      }, 'POST');

      if (!res.ok) {
        // Only invalidate the session when the server explicitly rejects the refresh token (401/403).
        // Transient 5xx errors keep the session intact so the user isn't logged out on a server hiccup.
        if (res.status === 401 || res.status === 403) {
          await tokenStorage.clear();
          notifySessionExpired();
        }
        return null;
      }

      const data = res.body as {
        accessToken?: string;
        token?: string;
        refreshToken?: string;
        sessionId?: string;
      };
      const newAccessToken = data.accessToken ?? data.token;
      if (!newAccessToken) {
        return null;
      }

      const nextRefreshToken = data.refreshToken || refreshToken;
      // Silent save: don't trigger full checkAuthStatus() re-hydration on every background rotation.
      await tokenStorage.saveTokens(newAccessToken, nextRefreshToken, data.sessionId, { silent: true });
      notifyTokenRefreshed(newAccessToken);
      return newAccessToken;
    } catch {
      // Network/offline error: preserve stored tokens so user isn't logged out offline.
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

/**
 * Returns a valid access token for outgoing requests, proactively refreshing if the JWT is
 * expired or within 60 seconds of expiry.
 */
export async function getValidAccessToken(): Promise<string | null> {
  const token = await tokenStorage.getAccessToken();
  if (!token) {
    const refreshToken = await tokenStorage.getRefreshToken();
    return refreshToken ? refreshAccessToken() : null;
  }
  if (isTokenExpiringSoon(token)) {
    const refreshed = await refreshAccessToken(token);
    return refreshed ?? token;
  }
  return token;
}

/**
 * Starts Instagram-style real-time session lifecycle:
 * 1. Schedules a background refresh ~60s before the JWT `exp`.
 * 2. Refreshes immediately on `AppState` foreground resume if the token is expired/expiring.
 */
export function startSessionLifecycle(): () => void {
  void tokenStorage.getAccessToken().then((token) => {
    if (token) {
      if (isTokenExpiringSoon(token)) {
        void refreshAccessToken(token);
      } else {
        scheduleProactiveRefresh(token);
      }
    }
  });

  if (typeof AppState?.addEventListener !== 'function') {
    return () => clearScheduledRefresh();
  }

  let lastState = AppState.currentState;
  const sub = AppState.addEventListener('change', (nextState) => {
    const wasBackground = lastState === 'background' || lastState === 'inactive';
    lastState = nextState;
    if (wasBackground && nextState === 'active') {
      void tokenStorage.getAccessToken().then((token) => {
        if (token && isTokenExpiringSoon(token)) {
          void refreshAccessToken(token);
        } else if (token) {
          scheduleProactiveRefresh(token);
        }
      });
    }
  });

  return () => {
    clearScheduledRefresh();
    sub?.remove?.();
  };
}
