import { withDeadline } from './http';
import { File } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { apiOrigin, getImageUrl } from './api';
import { getValidAccessToken, refreshAccessToken } from './auth/sessionManager';
import { uploadMultipart } from './mediaUpload';
import { ensureGuestSession } from './guestSession';

export type VisionVideo = {
  id: string;
  title: string;
  description: string;
  category: string;
  hashtags: string[];
  duration: number | null;
  width: number | null;
  height: number | null;
  orientation: 'landscape' | 'portrait';
  thumbnail: string | null;
  playbackUrl: string | null;
  hlsUrl: string | null;
  qualities: string[];
  renditions?: Record<string, string>;
  contentClass?: 'user_uploaded' | 'official_demo';
  countsAsEngagement?: boolean;
  license?: string | null;
  captions: string[];
  status: 'processing' | 'ready' | 'failed';
  views: number;
  likes: number;
  dislikes: number;
  commentsCount: number;
  saved: boolean;
  reaction: 'like' | 'dislike' | null;
  followed: boolean;
  createdAt: string;
  user: { id: string; name: string; username: string; avatar: string; isVerified?: boolean };
};

export type VisionComment = { id: string; userId: string; name: string; text: string; createdAt: string };

const CHUNK = 8 * 1024 * 1024;

export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return getImageUrl(path);
}

async function authHeaders(overrideToken?: string): Promise<Record<string, string>> {
  const token =
    overrideToken ||
    (await getValidAccessToken()) ||
    (await SecureStore.getItemAsync('guestAccessToken'));
  return {
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function visionFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const baseHeaders = await authHeaders();
  const mergedHeaders = { ...baseHeaders, ...(init.headers as Record<string, string> | undefined) };
  let response = await fetch(url, { ...init, headers: mergedHeaders });
  if (response.status === 401) {
    const usedToken = mergedHeaders.Authorization?.replace(/^Bearer\s+/i, '');
    const refreshed = await refreshAccessToken(usedToken);
    if (refreshed) {
      const retryHeaders = { ...(await authHeaders(refreshed)), ...(init.headers as Record<string, string> | undefined) };
      response = await fetch(url, { ...init, headers: retryHeaders });
    }
  }
  return response;
}

async function readJson(response: Response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.error || `HTTP ${response.status}`);
  return payload;
}

export async function fetchVisionFeed(options: { q?: string; category?: string; offset?: number; limit?: number } = {}) {
  const params = new URLSearchParams();
  if (options.q) params.set('q', options.q);
  if (options.category && options.category !== 'All') params.set('category', options.category);
  params.set('offset', String(options.offset || 0));
  params.set('limit', String(options.limit || 12));
  const payload = await withDeadline(async (signal) =>
    readJson(await visionFetch(`${apiOrigin()}/api/vision/feed?${params}`, { signal })),
  );
  return {
    videos: (Array.isArray(payload.videos) ? payload.videos : []) as VisionVideo[],
    channels: Array.isArray(payload.channels) ? payload.channels : [],
    total: Number(payload.total || 0),
  };
}

export async function fetchVision(id: string): Promise<{ video: VisionVideo; comments: VisionComment[]; related: VisionVideo[] }> {
  return withDeadline(async (signal) => readJson(await visionFetch(`${apiOrigin()}/api/vision/${id}`, { signal })));
}

async function postJson(path: string, body?: unknown) {
  await ensureGuestSession().catch(() => undefined);
  return withDeadline(async (signal) => {
    const response = await visionFetch(`${apiOrigin()}/api${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
    return readJson(response);
  }, 'POST');
}

export const reactToVision = (id: string, action: 'like' | 'dislike' | 'none') => postJson(`/vision/${id}/reaction`, { action });
export const saveVision = (id: string) => postJson(`/vision/${id}/save`);
export const commentOnVision = (id: string, text: string) => postJson(`/vision/${id}/comments`, { text });
export const followChannel = (userId: string) => postJson(`/vision/follow/${userId}`);
export const countVisionView = (id: string) => fetch(`${apiOrigin()}/api/vision/${id}/view`, { method: 'POST' }).catch(() => undefined);

export async function uploadVision(options: {
  uri: string;
  name: string;
  mimeType: string;
  size: number;
  title: string;
  description: string;
  category: string;
  hashtags: string[];
  thumbnailUri?: string | null;
  onProgress?: (fraction: number) => void;
}): Promise<VisionVideo> {
  await ensureGuestSession();
  const created = await readJson(await visionFetch(`${apiOrigin()}/api/vision/uploads`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filename: options.name,
      mimeType: options.mimeType,
      size: options.size,
      title: options.title,
      description: options.description,
      category: options.category,
      hashtags: options.hashtags,
    }),
  }));
  if (options.thumbnailUri) {
    await uploadMultipart({
      path: `/vision/uploads/${created.id}/thumbnail`,
      fieldName: 'thumbnail',
      file: { uri: options.thumbnailUri, name: 'thumbnail.jpg', type: 'image/jpeg' },
      fields: {},
    });
  }
  const file = new File(options.uri);
  let offset = Number(created.received || 0);
  while (offset < options.size) {
    const end = Math.min(options.size, offset + CHUNK);
    const chunk = file.slice(offset, end);
    const response = await visionFetch(`${apiOrigin()}/api/vision/uploads/${created.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Range': `bytes ${offset}-${end - 1}/${options.size}`,
      },
      body: chunk,
    });
    const payload = await response.json().catch(() => ({}));
    if (response.status === 409 && Number.isFinite(payload.received)) {
      offset = Number(payload.received);
      continue;
    }
    if (!response.ok) throw new Error(payload?.error || `Upload stopped at ${offset} bytes.`);
    offset = Number(payload.received);
    options.onProgress?.(options.size ? offset / options.size : 0);
  }
  const finished = await readJson(await visionFetch(`${apiOrigin()}/api/vision/uploads/${created.id}/complete`, {
    method: 'POST',
  }));
  return finished as VisionVideo;
}
