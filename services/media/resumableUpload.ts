import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { File, FileMode } from 'expo-file-system';
import { mediaV2Api } from '../infliqApi';

const MB = 1024 * 1024;
const PARALLEL = 3;
/** Give up on a transfer only when no byte has moved for this long, however slow the network is. */
export const STALL_MS = 60_000;
/** How long an upload waits for the connection to come back before it asks the user to try again. */
const OFFLINE_LIMIT_MS = 10 * 60_000;
const MAX_REFUSALS = 6;
/** The server drops unfinished uploads after a day. */
const KEEP_MS = 20 * 3600_000;
const KEY = 'infliq_upload_';

export class HttpStatusError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface UploadProgress {
  progress: number; // 0..1
  loadedBytes: number;
  totalBytes: number;
  /** True while the upload is paused because there is no connection. */
  waiting?: boolean;
}

type Saved = { mediaId: string; cdnUrl?: string; part: number; total: number; done: Record<string, string>; at: number };

const cancelled = () => new Error('Upload cancelled');

function pause(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(cancelled());
    const stop = () => {
      clearTimeout(timer);
      reject(cancelled());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', stop);
      resolve();
    }, ms);
    signal?.addEventListener('abort', stop, { once: true });
  });
}

function etagOf(headers?: Record<string, string>): string {
  const key = Object.keys(headers ?? {}).find((k) => k.toLowerCase() === 'etag');
  return key ? String(headers![key]) : '';
}

/** Streams a file from disk with PUT. It has no total time limit, only a limit on standing still. */
export async function putFile(
  url: string,
  fileUri: string,
  headers: Record<string, string>,
  signal?: AbortSignal,
  onBytes?: (sent: number, total: number) => void,
): Promise<{ eTag: string }> {
  if (signal?.aborted) throw cancelled();
  let stalled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    task.cancelAsync().catch(() => {});
  };
  const watch = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      stalled = true;
      stop();
    }, STALL_MS);
  };
  const task = FileSystem.createUploadTask(
    url,
    fileUri,
    { httpMethod: 'PUT', uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT, headers },
    (data) => {
      watch();
      if (data.totalBytesExpectedToSend > 0) onBytes?.(data.totalBytesSent, data.totalBytesExpectedToSend);
    },
  );
  watch();
  signal?.addEventListener('abort', stop, { once: true });
  try {
    const res = await task.uploadAsync();
    if (signal?.aborted) throw cancelled();
    if (stalled || !res) throw new Error('The connection stopped during the upload.');
    if (res.status < 200 || res.status >= 300) {
      throw new HttpStatusError(res.status, `Media upload failed (HTTP ${res.status})`);
    }
    return { eTag: etagOf(res.headers) };
  } catch (error) {
    if (signal?.aborted) throw cancelled();
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}

const statusOf = (error: unknown) => (error as { status?: number } | null)?.status;

/** Smaller pieces lose less work on a bad network; very long videos need bigger ones to stay within limits. */
export const partSizeFor = (bytes: number) => (bytes <= 500 * MB ? 5 * MB : 10 * MB);

type Handle = ReturnType<File['open']>;

/** The same video gets the same key even if the picker copied it to a new path. */
async function fingerprint(handle: Handle, size: number): Promise<string> {
  let hash = 0x811c9dc5;
  for (const offset of [0, Math.floor(size / 2), Math.max(0, size - 65_536)]) {
    handle.offset = offset;
    const bytes = await handle.readBytes(65_536);
    for (let i = 0; i < bytes.length; i++) hash = Math.imul(hash ^ bytes[i], 0x01000193);
  }
  return `${size}_${(hash >>> 0).toString(36)}`;
}

/**
 * Uploads a video in pieces. Finished pieces are remembered on the phone, so after a lost connection,
 * an error or an app restart, uploading the same video continues where it stopped. Only the pieces
 * being sent are ever in memory.
 */
export async function uploadResumable(
  fileUri: string,
  mimeType: string,
  size: number,
  opts: { signal?: AbortSignal; onProgress?: (p: UploadProgress) => void } = {},
): Promise<{ mediaId: string; cdnUrl?: string }> {
  const handle = new File(fileUri).open(FileMode.ReadOnly);
  try {
    const key = KEY + (await fingerprint(handle, size));
    return await run(handle, key, mimeType, size, opts, true);
  } finally {
    try {
      handle.close();
    } catch {
      // already closed
    }
  }
}

async function run(
  handle: Handle,
  key: string,
  mimeType: string,
  size: number,
  opts: { signal?: AbortSignal; onProgress?: (p: UploadProgress) => void },
  mayRestart: boolean,
): Promise<{ mediaId: string; cdnUrl?: string }> {
  const { signal } = opts;
  const stop = new AbortController();
  const onCancel = () => stop.abort();
  if (signal?.aborted) throw cancelled();
  signal?.addEventListener('abort', onCancel, { once: true });

  let saved: Saved | null = null;
  try {
    const raw = await AsyncStorage.getItem(key);
    const old = raw ? (JSON.parse(raw) as Saved) : null;
    if (old?.mediaId && old.done && Date.now() - old.at < KEEP_MS) saved = old;
  } catch {
    saved = null;
  }

  const live: Record<number, number> = {};
  let waiting = 0;
  const report = () => {
    const sent = Math.min(size, Object.values(live).reduce((a, b) => a + b, 0));
    opts.onProgress?.({ progress: sent / size, loadedBytes: sent, totalBytes: size, waiting: waiting > 0 });
  };

  /** Waits out a lost connection; stops early on answers that will not change. */
  const persist = async <T>(task: () => Promise<T>): Promise<T> => {
    let refusals = 0;
    let offlineSince = 0;
    for (let attempt = 0; ; attempt++) {
      try {
        const result = await task();
        return result;
      } catch (error) {
        if (stop.signal.aborted) throw cancelled();
        const status = statusOf(error);
        if (status) {
          const temporary = status === 403 || status === 408 || status === 429 || status >= 500;
          refusals += 1;
          if (!temporary || refusals >= MAX_REFUSALS) throw error;
        } else {
          offlineSince ||= Date.now();
          if (Date.now() - offlineSince > OFFLINE_LIMIT_MS) throw error;
        }
        waiting += 1;
        report();
        try {
          await pause(Math.min(15_000, 800 * 2 ** Math.min(attempt, 5)) * (0.7 + Math.random() * 0.6), stop.signal);
        } finally {
          waiting -= 1;
        }
        report();
      }
    }
  };

  const resumed = Boolean(saved);
  try {
    const urls = new Map<number, string>();
    if (!saved) {
      const init: any = await persist(() =>
        mediaV2Api.initMultipart({ mimeType, sizeBytes: size, partSizeBytes: partSizeFor(size) }),
      );
      if (!init?.mediaId) throw new Error('Could not start the upload. Please try again.');
      const part = Number(init.partSizeBytes) || partSizeFor(size);
      saved = { mediaId: String(init.mediaId), cdnUrl: init.cdnUrl, part, total: Math.ceil(size / part), done: {}, at: Date.now() };
      for (const p of init.partUrls ?? []) urls.set(Number(p.partNumber), String(p.uploadUrl));
      await AsyncStorage.setItem(key, JSON.stringify(saved)).catch(() => {});
    }
    const state = saved;
    const lengthOf = (n: number) => Math.min(n * state.part, size) - (n - 1) * state.part;
    for (const n of Object.keys(state.done)) live[Number(n)] = lengthOf(Number(n));
    report();

    // One file handle has one position, so reads take turns.
    let reading: Promise<unknown> = Promise.resolve();
    const read = (n: number) => {
      const next = reading.then(async () => {
        handle.offset = (n - 1) * state.part;
        const bytes = await handle.readBytes(lengthOf(n));
        if (bytes.length !== lengthOf(n)) throw new Error('The video changed or was removed during the upload.');
        return bytes;
      });
      reading = next.catch(() => {});
      return next;
    };

    const send = async (n: number) => {
      const temp = `${FileSystem.cacheDirectory}infliq_part_${state.mediaId}_${n}`;
      try {
        await new File(temp).write(await read(n));
        await persist(async () => {
          live[n] = 0;
          const url = urls.get(n) ?? ((await mediaV2Api.getMultipartPartUrl(state.mediaId, n)) as any)?.uploadUrl;
          urls.delete(n); // a link can expire, so a retry asks for a new one
          if (!url) throw new HttpStatusError(500, 'The server gave no upload link.');
          const { eTag } = await putFile(url, temp, {}, stop.signal, (sent) => {
            live[n] = Math.min(sent, lengthOf(n));
            report();
          });
          if (!eTag) throw new HttpStatusError(500, 'Storage did not confirm this part of the video.');
          state.done[n] = eTag;
        });
        live[n] = lengthOf(n);
        report();
        await AsyncStorage.setItem(key, JSON.stringify(state)).catch(() => {});
      } finally {
        await FileSystem.deleteAsync(temp, { idempotent: true }).catch(() => {});
      }
    };

    const todo = Array.from({ length: state.total }, (_, i) => i + 1).filter((n) => !state.done[n]);
    const worker = async () => {
      for (let n = todo.shift(); n && !stop.signal.aborted; n = todo.shift()) await send(n);
    };
    const workers = Array.from({ length: Math.min(PARALLEL, todo.length) }, worker);
    try {
      await Promise.all(workers);
    } catch (error) {
      stop.abort();
      await Promise.allSettled(workers);
      throw error;
    }
    if (signal?.aborted) throw cancelled();

    const parts = Object.entries(state.done)
      .map(([n, eTag]) => ({ partNumber: Number(n), eTag }))
      .sort((a, b) => a.partNumber - b.partNumber);
    await persist(async () => {
      try {
        await mediaV2Api.completeMultipart(state.mediaId, parts);
      } catch (error) {
        // The first "complete" may have worked with its answer lost; asking again then says "not found".
        const check: any = await mediaV2Api.getStatus(state.mediaId).catch(() => null);
        const status = check?.media?.status;
        if (status !== 'processing' && status !== 'ready') throw error;
      }
    });
    await AsyncStorage.removeItem(key).catch(() => {});
    return { mediaId: state.mediaId, cdnUrl: state.cdnUrl };
  } catch (error) {
    stop.abort();
    const gone = statusOf(error) === 404;
    if (saved && (signal?.aborted || gone)) {
      await AsyncStorage.removeItem(key).catch(() => {});
      mediaV2Api.abortMultipart(saved.mediaId).catch(() => {});
    }
    if (signal?.aborted) throw cancelled();
    if (gone && resumed && mayRestart) return run(handle, key, mimeType, size, opts, false);
    throw error;
  } finally {
    signal?.removeEventListener('abort', onCancel);
  }
}
