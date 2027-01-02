// @ts-nocheck
const mockStore = new Map<string, string>();
const mockAsyncStore = new Map<string, string>();

jest.mock('../../i18n/app', () => ({ tr: (s: string) => s, locale: undefined }));
jest.mock('expo/virtual/env', () => ({ env: process.env }), { virtual: true });

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (k: string) => mockStore.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => {
    mockStore.set(k, v);
  }),
  deleteItemAsync: jest.fn(async (k: string) => {
    mockStore.delete(k);
  }),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockAsyncStore.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    mockAsyncStore.set(k, v);
  }),
  multiRemove: jest.fn(async (keys: string[]) => {
    keys.forEach((k) => mockAsyncStore.delete(k));
  }),
}));

jest.mock('expo-constants', () => ({
  expoGoConfig: null,
  expoConfig: { hostUri: '127.0.0.1:8081' },
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
  AppState: { currentState: 'active', addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
}));

import { apiRequest, onAuthTokenChange, onSessionExpired, tokenStorage } from '../api/client';
import { decodeJwtExp, isTokenExpiringSoon } from '../auth/sessionManager';

function makeJwt(expOffsetSeconds: number): string {
  const toB64Url = (obj: object) =>
    Buffer.from(JSON.stringify(obj))
      .toString('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
  const exp = Math.floor(Date.now() / 1000) + expOffsetSeconds;
  return `${toB64Url({ alg: 'HS256', typ: 'JWT' })}.${toB64Url({ sub: 'u1', exp })}.sig`;
}

describe('Mobile session & refresh token rotation', () => {
  beforeEach(() => {
    mockStore.clear();
    mockAsyncStore.clear();
    jest.clearAllMocks();
  });

  afterEach(async () => {
    await tokenStorage.clear();
  });

  it('stores tokens in SecureStore and notifies listeners on save/clear', async () => {
    const listener = jest.fn();
    const unsub = onAuthTokenChange(listener);

    await tokenStorage.saveTokens('access-1', 'refresh-1', 'sess-1');
    expect(await tokenStorage.getAccessToken()).toBe('access-1');
    expect(await tokenStorage.getRefreshToken()).toBe('refresh-1');
    expect(listener).toHaveBeenCalledTimes(1);

    await tokenStorage.clear();
    expect(await tokenStorage.getAccessToken()).toBeNull();
    expect(await tokenStorage.getRefreshToken()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(2);
    unsub();
  });

  it('deduplicates concurrent 401 refresh requests and retries each failed call once', async () => {
    await tokenStorage.saveTokens('expired-access', 'valid-refresh', 'sess-1');
    let refreshCalls = 0;

    global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      const u = String(url);
      if (u.endsWith('/auth/refresh')) {
        refreshCalls += 1;
        await new Promise((r) => setTimeout(r, 15));
        return {
          ok: true,
          status: 200,
          json: async () => ({ accessToken: 'new-access', refreshToken: 'new-refresh' }),
        } as Response;
      }
      const authHeader = (init?.headers as Record<string, string>)?.Authorization;
      if (authHeader === 'Bearer expired-access') {
        return { ok: false, status: 401, json: async () => ({ error: 'Expired' }) } as Response;
      }
      return { ok: true, status: 200, json: async () => ({ ok: true }) } as Response;
    }) as jest.Mock;

    const [r1, r2] = await Promise.all([apiRequest('/users/me'), apiRequest('/posts/stories')]);
    expect(r1).toEqual({ ok: true });
    expect(r2).toEqual({ ok: true });
    expect(refreshCalls).toBe(1);
    expect(await tokenStorage.getAccessToken()).toBe('new-access');
    expect(await tokenStorage.getRefreshToken()).toBe('new-refresh');
  });

  it('proactively refreshes an expiring JWT before the request even hits 401', async () => {
    const soonExpiringJwt = makeJwt(20); // expires in 20s (< 60s buffer)
    const freshJwt = makeJwt(900); // expires in 15m
    expect(decodeJwtExp(soonExpiringJwt)).not.toBeNull();
    expect(isTokenExpiringSoon(soonExpiringJwt)).toBe(true);
    expect(isTokenExpiringSoon(freshJwt)).toBe(false);

    await tokenStorage.saveTokens(soonExpiringJwt, 'valid-refresh', 'sess-1', { silent: true });
    let refreshCalls = 0;

    global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      const u = String(url);
      if (u.endsWith('/auth/refresh')) {
        refreshCalls += 1;
        return {
          ok: true,
          status: 200,
          json: async () => ({ accessToken: freshJwt, refreshToken: 'rotated-refresh' }),
        } as Response;
      }
      const authHeader = (init?.headers as Record<string, string>)?.Authorization;
      expect(authHeader).toBe(`Bearer ${freshJwt}`);
      return { ok: true, status: 200, json: async () => ({ ok: true }) } as Response;
    }) as jest.Mock;

    const res = await apiRequest('/users/me');
    expect(res).toEqual({ ok: true });
    expect(refreshCalls).toBe(1);
    expect(await tokenStorage.getRefreshToken()).toBe('rotated-refresh');
  });

  it('clears tokens and emits onSessionExpired when refresh token is expired or revoked (401)', async () => {
    await tokenStorage.saveTokens('expired-access', 'revoked-refresh', 'sess-1');
    const listener = jest.fn();
    const expiredListener = jest.fn();
    const unsub = onAuthTokenChange(listener);
    const unsubExp = onSessionExpired(expiredListener);

    global.fetch = jest.fn(async (url: RequestInfo | URL) => {
      const u = String(url);
      if (u.endsWith('/auth/refresh')) {
        return { ok: false, status: 401, json: async () => ({ error: 'Refresh revoked' }) } as Response;
      }
      return { ok: false, status: 401, json: async () => ({ error: 'Unauthorized' }) } as Response;
    }) as jest.Mock;

    await expect(apiRequest('/users/me')).rejects.toThrow('Unauthorized');
    expect(await tokenStorage.getAccessToken()).toBeNull();
    expect(await tokenStorage.getRefreshToken()).toBeNull();
    expect(listener).toHaveBeenCalled();
    expect(expiredListener).toHaveBeenCalledTimes(1);
    unsub();
    unsubExp();
  });

  it('preserves tokens when refresh fails due to transient 500 server error', async () => {
    await tokenStorage.saveTokens('expired-access', 'valid-refresh', 'sess-1', { silent: true });
    const expiredListener = jest.fn();
    const unsubExp = onSessionExpired(expiredListener);

    global.fetch = jest.fn(async (url: RequestInfo | URL) => {
      const u = String(url);
      if (u.endsWith('/auth/refresh')) {
        return { ok: false, status: 500, json: async () => ({ error: 'Server error' }) } as Response;
      }
      return { ok: false, status: 401, json: async () => ({ error: 'Unauthorized' }) } as Response;
    }) as jest.Mock;

    await expect(apiRequest('/users/me')).rejects.toThrow('Unauthorized');
    expect(await tokenStorage.getRefreshToken()).toBe('valid-refresh');
    expect(expiredListener).not.toHaveBeenCalled();
    unsubExp();
  });
});
