import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const ACCESS_TOKEN_KEY = 'infliq_access_token';
const REFRESH_TOKEN_KEY = 'infliq_refresh_token';
const SESSION_ID_KEY = 'infliq_session_id';

function readDevHost(value: string | undefined): string | null {
  if (!value) return null;
  const host = value.replace(/^[a-z]+:\/\//, '').split('/')[0]?.split(':')[0];
  return host || null;
}

function resolveBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL.replace(/\/$/, '');
  }
  if (__DEV__) {
    const host =
      readDevHost((Constants.expoGoConfig as { debuggerHost?: string } | null)?.debuggerHost) ||
      readDevHost(Constants.expoConfig?.hostUri) ||
      '127.0.0.1';
    return `http://${host}:3000/api`;
  }
  return 'https://api.infliq.com/api';
}

export const API_BASE_URL = resolveBaseUrl();

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code = 'API_ERROR',
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type WebStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

function getWebStorage(): WebStorage | null {
  const g = globalThis as unknown as { localStorage?: WebStorage };
  return g.localStorage ?? null;
}

type AuthChangeListener = () => void;
const authListeners = new Set<AuthChangeListener>();

export function onAuthTokenChange(listener: AuthChangeListener): () => void {
  authListeners.add(listener);
  return () => {
    authListeners.delete(listener);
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

export const tokenStorage = {
  async saveTokens(accessToken: string, refreshToken: string, sessionId?: string): Promise<void> {
    if (Platform.OS === 'web') {
      const storage = getWebStorage();
      storage?.setItem(ACCESS_TOKEN_KEY, accessToken);
      storage?.setItem(REFRESH_TOKEN_KEY, refreshToken);
      if (sessionId) storage?.setItem(SESSION_ID_KEY, sessionId);
      notifyAuthChanged();
      return;
    }
    await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken);
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
    if (sessionId) await SecureStore.setItemAsync(SESSION_ID_KEY, sessionId);
    notifyAuthChanged();
  },

  async getAccessToken(): Promise<string | null> {
    if (Platform.OS === 'web') return getWebStorage()?.getItem(ACCESS_TOKEN_KEY) ?? null;
    return SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
  },

  async getRefreshToken(): Promise<string | null> {
    if (Platform.OS === 'web') return getWebStorage()?.getItem(REFRESH_TOKEN_KEY) ?? null;
    return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  },

  async clear(): Promise<void> {
    if (Platform.OS === 'web') {
      const storage = getWebStorage();
      storage?.removeItem(ACCESS_TOKEN_KEY);
      storage?.removeItem(REFRESH_TOKEN_KEY);
      storage?.removeItem(SESSION_ID_KEY);
      notifyAuthChanged();
      return;
    }
    await Promise.allSettled([
      SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
      SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
      SecureStore.deleteItemAsync(SESSION_ID_KEY),
    ]);
    notifyAuthChanged();
  },
};

let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const refreshToken = await tokenStorage.getRefreshToken();
    if (!refreshToken) return null;
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        await tokenStorage.clear();
        return null;
      }
      const data = (await res.json()) as { accessToken: string; refreshToken: string; sessionId?: string };
      await tokenStorage.saveTokens(data.accessToken, data.refreshToken, data.sessionId);
      return data.accessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  headers?: Record<string, string>;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, headers = {} } = options;
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;

  const buildHeaders = async (overrideToken?: string): Promise<Record<string, string>> => {
    const base: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-device-type': Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
      ...headers,
    };
    if (auth) {
      const token = overrideToken ?? (await tokenStorage.getAccessToken());
      if (token) base.Authorization = `Bearer ${token}`;
    }
    return base;
  };

  let res = await fetch(url, {
    method,
    headers: await buildHeaders(),
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  // Automatic single retry on 401 via /api/auth/refresh
  if (res.status === 401 && auth) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      res = await fetch(url, {
        method,
        headers: await buildHeaders(newToken),
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
    }
  }

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      res.status,
      (payload as { error?: string }).error || `Request failed (${res.status})`,
      (payload as { code?: string }).code || 'API_ERROR',
      (payload as { details?: unknown }).details
    );
  }
  return payload as T;
}
