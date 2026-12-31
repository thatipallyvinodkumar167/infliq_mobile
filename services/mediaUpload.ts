import { File, UploadType } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { apiOrigin, getImageUrl } from './api';
import { getValidAccessToken, refreshAccessToken } from './auth/sessionManager';

export type MediaFile = {
  uri: string;
  mediaType: 'image' | 'video';
  fileName: string;
  mimeType: string;
  fileSize?: number;
  durationMs?: number;
};

export type UploadResult =
  | { ok: true; mode: 'server'; url: string; mediaId?: string }
  | { ok: true; mode: 'local'; url: string; message: string }
  | { ok: false; message: string };

const IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
const VIDEO_TYPES = new Set(['video/mp4', 'video/quicktime', 'video/webm']);
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_VIDEO_BYTES = 150 * 1024 * 1024;
const MAX_VIDEO_MS = 60 * 1000;

export function validateMediaFile(file: MediaFile): string | null {
  if (!file.uri) return 'Choose a file before uploading.';
  if (file.mediaType === 'image') {
    if (file.mimeType && !IMAGE_TYPES.has(file.mimeType.toLowerCase())) {
      return 'Use a JPEG, PNG, or WebP photo.';
    }
    if (file.fileSize && file.fileSize > MAX_IMAGE_BYTES) {
      return 'Photos must be under 15 MB.';
    }
  } else {
    if (file.mimeType && !VIDEO_TYPES.has(file.mimeType.toLowerCase())) {
      return 'Use an MP4 or MOV video.';
    }
    if (file.fileSize && file.fileSize > MAX_VIDEO_BYTES) {
      return 'Videos must be under 150 MB.';
    }
    if (file.durationMs && file.durationMs > MAX_VIDEO_MS) {
      return 'Videos must be 60 seconds or shorter.';
    }
  }
  return null;
}

export function readPublishedMediaUrl(payload: any): string | null {
  let media = payload?.media ?? payload?.content?.media ?? payload?.post?.media ?? payload?.url;
  if (typeof media === 'string') {
    try {
      media = JSON.parse(media);
    } catch {
      if (media.startsWith('file:') || media.startsWith('content:') || media.startsWith('ph:')) return null;
      return getImageUrl(media);
    }
  }
  const first = Array.isArray(media) ? media[0] : media;
  const raw = typeof first === 'string' ? first : first?.url || first?.mediaUrl;
  if (typeof raw !== 'string' || !raw) return null;
  if (raw.startsWith('file:') || raw.startsWith('content:') || raw.startsWith('ph:')) return null;
  return getImageUrl(raw);
}

type UploadPart = {
  uri: string;
  name?: string;
  type?: string;
  fileName?: string;
  mimeType?: string;
};

/** Pass the file handle through. The native uploader reads it; do not copy the bytes into JS. */
export async function appendUploadPart(formData: FormData, field: string, file: UploadPart): Promise<void> {
  const name = file.name || file.fileName || 'upload.jpg';
  if (!file.uri) throw new Error('The selected file has no local address.');
  const disk = new File(file.uri);
  const append = formData.append.bind(formData) as (fieldName: string, value: Blob, filename?: string) => void;
  append(field, disk, name);
}

export async function uploadMultipart<T>(options: {
  path: string;
  file?: { uri: string; name?: string; type?: string; mimeType?: string; fileName?: string };
  fields: Record<string, string>;
  fieldName?: string;
  onProgress?: (fraction: number) => void;
}): Promise<T> {
  const file = options.file;
  if (!file?.uri) throw new Error('Choose a file before uploading.');
  const deviceId = await SecureStore.getItemAsync('deviceId');
  const disk = new File(file.uri);
  const runUpload = async (overrideToken?: string) => {
    const token =
      overrideToken ||
      (await getValidAccessToken()) ||
      (await SecureStore.getItemAsync('guestAccessToken'));
    const task = disk.createUploadTask(`${apiOrigin()}/api${options.path}`, {
      uploadType: UploadType.MULTIPART,
      fieldName: options.fieldName || 'media',
      mimeType: file.type || file.mimeType || 'application/octet-stream',
      parameters: options.fields,
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(deviceId ? { 'X-Device-ID': deviceId } : {}),
      },
      onProgress: ({ bytesSent, totalBytes }) => {
        if (totalBytes > 0) options.onProgress?.(Math.min(1, bytesSent / totalBytes));
      },
    });
    return { result: await task.uploadAsync(), usedToken: token ?? undefined };
  };

  let uploadOutcome;
  try {
    uploadOutcome = await runUpload();
    if (uploadOutcome.result.status === 401) {
      const refreshed = await refreshAccessToken(uploadOutcome.usedToken);
      if (refreshed) {
        uploadOutcome = await runUpload(refreshed);
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Upload failed';
    if (/Network request failed|Failed to fetch|fetch failed|Could not connect|offline|timed out/i.test(message)) {
      throw new Error(`Cannot reach the API at ${apiOrigin()}. Start the upload server on this computer and keep the phone on the same Wi-Fi.`);
    }
    throw error instanceof Error ? error : new Error(message);
  }
  const result = uploadOutcome.result;
  let payload: any = {};
  try {
    payload = result.body ? JSON.parse(result.body) : {};
  } catch {
    payload = { error: String(result.body || '').slice(0, 180) };
  }
  if (result.status < 200 || result.status >= 300) {
    throw new Error(payload?.error || payload?.message || `HTTP ${result.status}`);
  }
  return payload as T;
}

export async function uploadMedia(file: MediaFile): Promise<UploadResult> {
  const invalid = validateMediaFile(file);
  if (invalid) return { ok: false, message: invalid };

  const endpoint = '/posts/create';
  try {
    const payload = await uploadMultipart<any>({
      path: endpoint,
      file: { uri: file.uri, name: file.fileName, type: file.mimeType },
      fields: {
        caption: file.mediaType === 'video' ? 'Video from Infliq' : 'Photo from Infliq',
        isReel: file.mediaType === 'video' ? 'true' : 'false',
      },
    });
    const url = readPublishedMediaUrl(payload);
    if (!url || !(payload?.id || payload?.post?.id || payload?.media?.id)) {
      return { ok: false, message: 'The server did not return a stored media URL.' };
    }
    return { ok: true, mode: 'server', url, mediaId: payload?.mediaId || payload?.id };
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'The upload server is unreachable';
    return { ok: false, message: detail };
  }
}
