import { Image, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { mediaV2Api } from '../infliqApi';
import { HttpStatusError, putFile, uploadResumable, type UploadProgress } from './resumableUpload';

export type { UploadProgress };

export interface PickedMediaAsset {
  uri: string;
  type: 'image' | 'video';
  mimeType: string;
  fileSize?: number;
  width?: number;
  height?: number;
  duration?: number;
}

export interface PickMediaResult {
  status: 'ok' | 'canceled' | 'denied' | 'blocked' | 'error';
  /** The first choice. */
  asset?: PickedMediaAsset;
  /** Every choice, in the order chosen. Holds one item unless `limit` was above 1. */
  assets?: PickedMediaAsset[];
  message?: string;
}

export interface UploadMediaOptions {
  uri: string;
  type?: 'image' | 'video';
  mimeType?: string;
  fileSize?: number;
  isVision?: boolean;
  signal?: AbortSignal;
  onProgress?: (p: UploadProgress) => void;
}

export interface UploadMediaResult {
  mediaId: string;
  cdnUrl?: string;
}

const IMAGE_MAX_DIMENSION = 1600;
const IMAGE_COMPRESS_QUALITY = 0.85;
/** Bigger videos go up in pieces, so a lost connection never starts them again from zero. */
const RESUMABLE_FROM_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 4 * 1024 * 1024 * 1024;
const MAX_UPLOAD_RETRIES = 3;

export function inferMediaType(uri: string, type?: string, mimeType?: string): 'image' | 'video' {
  if (type === 'video' || (mimeType || '').startsWith('video/')) return 'video';
  if (/\.(mp4|mov|m4v|webm|mkv|3gp)$/i.test(uri)) return 'video';
  return 'image';
}

export function inferMimeType(uri: string, kind: 'image' | 'video', explicitMime?: string): string {
  if (explicitMime && explicitMime.includes('/')) return explicitMime;
  const extMatch = uri.match(/\.([a-z0-9]+)(?:\?|$)/i);
  const ext = extMatch ? extMatch[1].toLowerCase() : '';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'heic' || ext === 'heif') return 'image/heic';
  if (ext === 'mov') return 'video/quicktime';
  if (ext === 'webm') return 'video/webm';
  if (ext === 'mp4' || ext === 'm4v') return 'video/mp4';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  return kind === 'video' ? 'video/mp4' : 'image/jpeg';
}

export function isRetryableHttpStatus(status?: number | null): boolean {
  if (status == null) return true; // network failure
  if (status === 408 || status === 429) return true;
  return status >= 500 && status < 600;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Upload cancelled'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Upload cancelled'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function withRetry<T>(
  fn: (attempt: number) => Promise<T>,
  options?: { maxAttempts?: number; baseDelayMs?: number; signal?: AbortSignal; shouldRetry?: (err: unknown) => boolean },
): Promise<T> {
  const maxAttempts = options?.maxAttempts ?? MAX_UPLOAD_RETRIES;
  const baseDelayMs = options?.baseDelayMs ?? 600;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (options?.signal?.aborted) {
      throw new Error('Upload cancelled');
    }
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'Upload cancelled' || options?.signal?.aborted) {
        throw err;
      }
      const retryable = options?.shouldRetry ? options.shouldRetry(err) : true;
      if (!retryable || attempt >= maxAttempts) {
        throw err;
      }
      const delay = baseDelayMs * Math.pow(2, attempt - 1);
      await sleep(delay, options?.signal);
    }
  }
  throw lastError;
}

export async function cleanupTempFiles(uris: string[]): Promise<void> {
  await Promise.all(
    uris
      .filter((u) => Boolean(u) && (!FileSystem.cacheDirectory || u.startsWith(FileSystem.cacheDirectory)))
      .map((u) => FileSystem.deleteAsync(u, { idempotent: true }).catch(() => {})),
  );
}

export async function pickMediaSafely(options: {
  mediaTypes: ('images' | 'videos')[];
  legacy?: boolean;
  quality?: number;
  /** How many files may be chosen at once. */
  limit?: number;
}): Promise<PickMediaResult> {
  try {
    let perm = await ImagePicker.getMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    }
    if (!perm.granted) {
      return {
        status: perm.canAskAgain === false ? 'blocked' : 'denied',
        message: 'Photo and video library access is required to select media.',
      };
    }

    const limit = options.limit ?? 1;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: options.mediaTypes,
      quality: options.quality ?? 0.9,
      ...(options.legacy ? { legacy: true } : {}),
      ...(limit > 1 ? { allowsMultipleSelection: true, selectionLimit: limit, orderedSelection: true } : {}),
    });

    if (res.canceled) {
      return { status: 'canceled' };
    }
    // Some phones ignore the limit, so it is applied here as well.
    const assets = (res.assets ?? [])
      .filter((a) => a?.uri)
      .slice(0, limit)
      .map((a): PickedMediaAsset => {
        const kind = inferMediaType(a.uri, a.type ?? undefined, a.mimeType ?? undefined);
        return {
          uri: a.uri,
          type: kind,
          mimeType: inferMimeType(a.uri, kind, a.mimeType ?? undefined),
          fileSize: a.fileSize ?? undefined,
          width: a.width,
          height: a.height,
          duration: a.duration ?? undefined,
        };
      });
    if (assets.length === 0) {
      return { status: 'error', message: 'Selected media could not be read.' };
    }
    return { status: 'ok', asset: assets[0], assets };
  } catch (err) {
    return {
      status: 'error',
      message: err instanceof Error ? err.message : 'Unable to open media library.',
    };
  }
}

export async function recoverPendingPickerAsset(): Promise<PickedMediaAsset | null> {
  if (Platform.OS !== 'android') return null;
  try {
    const pending = await ImagePicker.getPendingResultAsync();
    if (!pending) return null;
    const list = Array.isArray(pending) ? pending : [pending];
    for (const entry of list) {
      if (entry && 'canceled' in entry && !entry.canceled && entry.assets?.[0]?.uri) {
        const a = entry.assets[0];
        const kind = inferMediaType(a.uri, a.type ?? undefined, a.mimeType ?? undefined);
        return {
          uri: a.uri,
          type: kind,
          mimeType: inferMimeType(a.uri, kind, a.mimeType ?? undefined),
          fileSize: a.fileSize ?? undefined,
          width: a.width,
          height: a.height,
          duration: a.duration ?? undefined,
        };
      }
    }
  } catch {
    // ignore if native picker has no pending result
  }
  return null;
}

function imageSize(uri: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    try {
      Image.getSize(uri, (width, height) => resolve({ width, height }), () => resolve(null));
    } catch {
      resolve(null);
    }
  });
}

/**
 * Resizes and compresses oversized images on native threads via expo-image-manipulator
 * without loading images into JS memory or Base64. Returns original URI if already small
 * or if manipulation is unnecessary.
 */
export async function prepareImageForUpload(
  uri: string,
  tempFiles: string[],
): Promise<{ uri: string; mimeType: string }> {
  try {
    const size = await imageSize(uri);
    const longest = size ? Math.max(size.width, size.height) : Infinity;
    // Only ever shrink: enlarging a small photo makes it blurry and the file bigger.
    const resize =
      longest <= IMAGE_MAX_DIMENSION
        ? []
        : [{ resize: size && size.height > size.width ? { height: IMAGE_MAX_DIMENSION } : { width: IMAGE_MAX_DIMENSION } }];
    const manipulated = await ImageManipulator.manipulateAsync(
      uri,
      resize,
      { compress: IMAGE_COMPRESS_QUALITY, format: ImageManipulator.SaveFormat.JPEG },
    );
    if (manipulated?.uri && manipulated.uri !== uri) {
      tempFiles.push(manipulated.uri);
      return { uri: manipulated.uri, mimeType: 'image/jpeg' };
    }
  } catch {
    // Fall back to original file if manipulator cannot process format (e.g., animated webp)
  }
  return { uri, mimeType: inferMimeType(uri, 'image') };
}

async function resolveUploadFileUri(
  sourceUri: string,
  kind: 'image' | 'video',
  tempFiles: string[],
): Promise<{ uploadUri: string; sizeBytes: number }> {
  let uploadUri = sourceUri;
  if (
    (uploadUri.startsWith('content://') || uploadUri.startsWith('ph://') || uploadUri.startsWith('assets-library://')) &&
    FileSystem.cacheDirectory
  ) {
    const extMatch = uploadUri.match(/\.([a-z0-9]+)(?:\?|$)/i);
    const ext = extMatch ? extMatch[1].toLowerCase() : kind === 'video' ? 'mp4' : 'jpg';
    const tmpPath = `${FileSystem.cacheDirectory}infliq_up_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
    await FileSystem.copyAsync({ from: uploadUri, to: tmpPath });
    const tmpInfo: any = await FileSystem.getInfoAsync(tmpPath).catch(() => null);
    if (tmpInfo?.exists && Number(tmpInfo.size) > 0) {
      tempFiles.push(tmpPath);
      uploadUri = tmpPath;
    }
  }

  const info: any = await FileSystem.getInfoAsync(uploadUri).catch(() => null);
  const sizeBytes = Number(info?.size || 0);
  return { uploadUri, sizeBytes };
}

/** Finished uploads whose post is not created yet: if publishing fails, trying again does not upload twice. */
const finished = new Map<string, UploadMediaResult>();
export function clearFinishedUploads(): void {
  finished.clear();
}

/**
 * Memory-safe, streaming media uploader with image compression, retry + backoff,
 * expired presign recovery, cancellation, progress reporting, and temp file cleanup.
 */
export async function uploadMediaAsset(opts: UploadMediaOptions): Promise<UploadMediaResult> {
  const ready = finished.get(opts.uri);
  if (ready) return ready;
  const tempFiles: string[] = [];
  try {
    if (opts.signal?.aborted) throw new Error('Upload cancelled');

    const kind = inferMediaType(opts.uri, opts.type, opts.mimeType);
    let workingUri = opts.uri;
    let mimeType = inferMimeType(opts.uri, kind, opts.mimeType);

    if (kind === 'image') {
      const prepared = await prepareImageForUpload(opts.uri, tempFiles);
      workingUri = prepared.uri;
      mimeType = prepared.mimeType;
    }

    const resolved = await resolveUploadFileUri(workingUri, kind, tempFiles);
    const sizeBytes = resolved.sizeBytes || opts.fileSize || (kind === 'video' ? 0 : 1024 * 256);

    if (kind === 'video' && sizeBytes < 1000) {
      throw new Error('Selected video file is empty or could not be read from device storage.');
    }

    if (sizeBytes > MAX_VIDEO_BYTES) throw new Error('Videos must be 4 GB or smaller.');

    if (kind === 'video' && sizeBytes > RESUMABLE_FROM_BYTES) {
      const done = await uploadResumable(resolved.uploadUri, mimeType, sizeBytes, {
        signal: opts.signal,
        onProgress: opts.onProgress,
      });
      finished.set(opts.uri, done);
      return done;
    }

    // Standard single-PUT streaming upload with expired-presign recovery and backoff retry
    let currentPresign: any = null;
    const uploadedMediaId = await withRetry(
      async (attempt) => {
        if (!currentPresign || attempt > 1) {
          currentPresign = await mediaV2Api.presign({
            kind,
            mimeType,
            sizeBytes,
          });
        }
        const uploadUrl = currentPresign?.uploadUrl || currentPresign?.url;
        if (!uploadUrl || !currentPresign?.mediaId) {
          throw new Error('Could not obtain upload URL from server.');
        }
        const signedHeaders: Record<string, string> = {
          ...(currentPresign.headers && typeof currentPresign.headers === 'object' ? currentPresign.headers : {}),
          'Content-Type':
            currentPresign.headers?.['Content-Type'] || currentPresign.contentType || mimeType,
        };
        await putFile(uploadUrl, resolved.uploadUri, signedHeaders, opts.signal, (sent, total) =>
          opts.onProgress?.({ progress: Math.min(1, sent / total), loadedBytes: sent, totalBytes: total }),
        );
        return String(currentPresign.mediaId);
      },
      {
        signal: opts.signal,
        shouldRetry: (err) => {
          if (err instanceof HttpStatusError) {
            // Retry on transient 5xx/429/408 or 403 (expired presigned URL)
            return isRetryableHttpStatus(err.status) || err.status === 403;
          }
          return true;
        },
      },
    );

    // Asking twice is safe, and the file is already stored.
    await withRetry(() => mediaV2Api.complete(uploadedMediaId), {
      signal: opts.signal,
      shouldRetry: (err) => isRetryableHttpStatus((err as { status?: number })?.status),
    });
    const statusRes: any = await mediaV2Api.getStatus(uploadedMediaId).catch(() => null);
    const cdnUrl =
      statusRes?.media?.cdn_url ||
      statusRes?.cdn_url ||
      statusRes?.url ||
      currentPresign?.cdnUrl ||
      currentPresign?.publicUrl;

    const done: UploadMediaResult = {
      mediaId: uploadedMediaId,
      ...(cdnUrl ? { cdnUrl: String(cdnUrl) } : {}),
    };
    finished.set(opts.uri, done);
    return done;
  } finally {
    await cleanupTempFiles(tempFiles);
  }
}
