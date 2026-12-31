import { Platform } from 'react-native';
import {
  API_BASE_URL,
  getValidAccessToken,
  onAuthTokenChange,
  onSessionExpired,
  onTokenRefreshed,
  refreshAccessToken,
  startSessionLifecycle,
  tokenStorage,
} from '../auth/sessionManager';

export {
  API_BASE_URL,
  getValidAccessToken,
  onAuthTokenChange,
  onSessionExpired,
  onTokenRefreshed,
  refreshAccessToken,
  startSessionLifecycle,
  tokenStorage,
};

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

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  headers?: Record<string, string>;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, headers = {} } = options;
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;

  let usedToken: string | undefined;
  const buildHeaders = async (overrideToken?: string): Promise<Record<string, string>> => {
    const base: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-device-type': Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
      ...headers,
    };
    if (auth) {
      const token = overrideToken ?? (await getValidAccessToken()) ?? undefined;
      usedToken = token;
      if (token) base.Authorization = `Bearer ${token}`;
    }
    return base;
  };

  let res = await fetch(url, {
    method,
    headers: await buildHeaders(),
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  // Automatic single retry on 401 via shared single-flight /api/auth/refresh
  if (res.status === 401 && auth) {
    const newToken = await refreshAccessToken(usedToken);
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
    const p = payload as { error?: string; code?: string; details?: unknown; accounts?: unknown };
    throw new ApiError(
      res.status,
      p.error || `Request failed (${res.status})`,
      p.code || 'API_ERROR',
      p.details ?? (p.accounts ? { accounts: p.accounts } : undefined)
    );
  }
  return payload as T;
}
