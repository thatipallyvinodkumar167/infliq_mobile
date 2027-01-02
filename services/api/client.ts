import { busyWaitMs, plainNetworkError, withDeadline } from '../http';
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

const send = (url: string, init: RequestInit) => fetch(url, init).catch((e) => { throw plainNetworkError(e); });

export function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return withDeadline((signal) => performApiRequest<T>(path, options, signal), options.method);
}

async function performApiRequest<T>(path: string, options: RequestOptions, signal: AbortSignal): Promise<T> {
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

  let res = await send(url, {
    method,
    headers: await buildHeaders(),
    signal,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  // Automatic single retry on 401 via shared single-flight /api/auth/refresh
  if (res.status === 401 && auth) {
    const newToken = await refreshAccessToken(usedToken);
    if (newToken) {
      res = await send(url, {
        method,
        headers: await buildHeaders(newToken),
        signal,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
    }
  }

  // Handle 503 SERVICE_UNAVAILABLE with Retry-After for idempotent GET requests
  if (res.status === 503 && method === 'GET') {
    const waitMs = busyWaitMs(res.headers.get('Retry-After'));
    await new Promise<void>((r) => setTimeout(r, waitMs));
    res = await send(url, {
      method,
      headers: await buildHeaders(),
      signal,
    });
  }

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const p = payload as { error?: string; code?: string; details?: unknown; accounts?: unknown; author?: unknown };
    if (res.status === 504) {
      throw new ApiError(
        504,
        p.error || 'Request timed out (504). Please check before retrying.',
        p.code || 'GATEWAY_TIMEOUT',
        p.details
      );
    }
    if (res.status === 503) {
      const retryAfter = res.headers.get('Retry-After');
      throw new ApiError(
        503,
        p.error || `Service temporarily unavailable${retryAfter ? ` (retry after ${retryAfter}s)` : ''}.`,
        p.code || 'SERVICE_UNAVAILABLE',
        p.details
      );
    }
    const err = new ApiError(
      res.status,
      p.error || `Request failed (${res.status})`,
      p.code || 'API_ERROR',
      p.details ?? (p.accounts || p.author ? { accounts: p.accounts, author: p.author } : undefined)
    );
    if (p.author !== undefined) (err as any).author = p.author;
    throw err;
  }
  return payload as T;
}
