import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { File } from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { mediaV2Api } from '../infliqApi';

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
  asset?: PickedMediaAsset;
  message?: string;
}

export interface UploadProgress {
  progress: number; // 0..1
  loadedBytes: number;
  totalBytes: number;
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
const MULTIPART_THRESHOLD_BYTES = 50 * 1024 * 1024;
const MULTIPART_PART_SIZE_BYTES = 10 * 1024 * 1024;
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

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: options.mediaTypes,
      quality: options.quality ?? 0.9,
      ...(options.legacy ? { legacy: true } : {}),
    });

    if (res.canceled) {
      return { status: 'canceled' };
    }
    const asset = res.assets?.[0];
    if (!asset?.uri) {
      return { status: 'error', message: 'Selected media could not be read.' };
    }

    const kind = inferMediaType(asset.uri, asset.type ?? undefined, asset.mimeType ?? undefined);
    return {
      status: 'ok',
      asset: {
        uri: asset.uri,
        type: kind,
        mimeType: inferMimeType(asset.uri, kind, asset.mimeType ?? undefined),
        fileSize: asset.fileSize ?? undefined,
        width: asset.width,
        height: asset.height,
        duration: asset.duration ?? undefined,
      },
    };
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
    const manipulated = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: IMAGE_MAX_DIMENSION } }],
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

class HttpStatusError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function uploadSingleFileStreaming(
  uploadUrl: string,
  fileUri: string,
  headers: Record<string, string>,
  totalBytes: number,
  signal?: AbortSignal,
  onProgress?: (p: UploadProgress) => void,
): Promise<void> {
  if (signal?.aborted) throw new Error('Upload cancelled');

  const task = FileSystem.createUploadTask(
    uploadUrl,
    fileUri,
    {
      httpMethod: 'PUT',
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers,
    },
    (data) => {
      if (onProgress && data.totalBytesExpectedToSend > 0) {
        onProgress({
          progress: Math.min(1, data.totalBytesSent / data.totalBytesExpectedToSend),
          loadedBytes: data.totalBytesSent,
          totalBytes: data.totalBytesExpectedToSend || totalBytes,
        });
      }
    },
  );

  const timedCtrl = new AbortController();
  const timeoutTimer = setTimeout(() => timedCtrl.abort(), 180_000);
  const onAbort = () => {
    timedCtrl.abort();
    task.cancelAsync().catch(() => {});
  };
  signal?.addEventListener('abort', onAbort, { once: true });
  timedCtrl.signal.addEventListener('abort', () => task.cancelAsync().catch(() => {}), { once: true });

  try {
    const res = await task.uploadAsync();
    if (signal?.aborted) throw new Error('Upload cancelled');
    if (timedCtrl.signal.aborted) throw new HttpStatusError(408, 'Upload timed out. Check your connection and try again.');
    if (!res || res.status < 200 || res.status >= 300) {
      throw new HttpStatusError(res?.status ?? 0, `Media upload failed (HTTP ${res?.status ?? 'network'})`);
    }
    onProgress?.({ progress: 1, loadedBytes: totalBytes, totalBytes });
  } finally {
    clearTimeout(timeoutTimer);
    signal?.removeEventListener('abort', onAbort);
  }
}

async function uploadPartWithFileSlice(
  partUrl: string,
  file: File,
  start: number,
  end: number,
  signal?: AbortSignal,
): Promise<string> {
  if (signal?.aborted) throw new Error('Upload cancelled');
  const partCtrl = new AbortController();
  const timer = setTimeout(() => partCtrl.abort(), 90_000);
  const onAbort = () => partCtrl.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  try {
    const slice = file.slice(start, end);
    const res = await fetch(partUrl, {
      method: 'PUT',
      body: slice as any,
      signal: partCtrl.signal,
    });
    if (!res.ok) {
      throw new HttpStatusError(res.status, `Part upload failed (HTTP ${res.status})`);
    }
    return res.headers.get('etag') || res.headers.get('ETag') || `"part-${start}"`;
  } catch (err) {
    if (signal?.aborted) throw new Error('Upload cancelled');
    if (partCtrl.signal.aborted) throw new HttpStatusError(408, 'Video part upload timed out.');
    throw err;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/**
 * Memory-safe, streaming media uploader with image compression, retry + backoff,
 * expired presign recovery, cancellation, progress reporting, and temp file cleanup.
 */
export async function uploadMediaAsset(opts: UploadMediaOptions): Promise<UploadMediaResult> {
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

    if (kind === 'video' && sizeBytes > MULTIPART_THRESHOLD_BYTES) {
      const partSize = MULTIPART_PART_SIZE_BYTES;
      const initRes: any = await mediaV2Api.initMultipart({ mimeType, sizeBytes, partSizeBytes: partSize }).catch(() => null);
      const mpMediaId = initRes?.mediaId;
      if (mpMediaId) {

      try {
        const file = new File(resolved.uploadUri);
        const totalParts = Math.ceil(sizeBytes / partSize);
        const parts: Array<{ partNumber: number; eTag: string }> = [];
        let uploadedBytes = 0;

        for (let p = 1; p <= totalParts; p++) {
          const start = (p - 1) * partSize;
          const end = Math.min(p * partSize, sizeBytes);
          const eTag = await withRetry(
            async () => {
              const partUrlRes: any = await mediaV2Api.getMultipartPartUrl(mpMediaId, p);
              const partUrl = partUrlRes?.uploadUrl || partUrlRes?.url;
              if (!partUrl) throw new Error(`Missing upload URL for part ${p}`);
              return uploadPartWithFileSlice(partUrl, file, start, end, opts.signal);
            },
            {
              signal: opts.signal,
              shouldRetry: (err) => !(err instanceof HttpStatusError) || isRetryableHttpStatus(err.status) || err.status === 403,
            },
          );
          parts.push({ partNumber: p, eTag });
          uploadedBytes = end;
          opts.onProgress?.({
            progress: Math.min(1, uploadedBytes / sizeBytes),
            loadedBytes: uploadedBytes,
            totalBytes: sizeBytes,
          });
        }

        await mediaV2Api.completeMultipart(mpMediaId, parts);
        return { mediaId: mpMediaId };
      } catch (mpErr) {
        await mediaV2Api.abortMultipart(mpMediaId).catch(() => {});
        throw mpErr;
      }
      }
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
        await uploadSingleFileStreaming(
          uploadUrl,
          resolved.uploadUri,
          signedHeaders,
          sizeBytes,
          opts.signal,
          opts.onProgress,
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

    await mediaV2Api.complete(uploadedMediaId);
    const statusRes: any = await mediaV2Api.getStatus(uploadedMediaId).catch(() => null);
    const cdnUrl =
      statusRes?.media?.cdn_url ||
      statusRes?.cdn_url ||
      statusRes?.url ||
      currentPresign?.cdnUrl ||
      currentPresign?.publicUrl;

    return {
      mediaId: uploadedMediaId,
      ...(cdnUrl ? { cdnUrl: String(cdnUrl) } : {}),
    };
  } finally {
    await cleanupTempFiles(tempFiles);
  }
}
