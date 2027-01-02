import { tr } from '../i18n/app';
/** Shared request deadline and error helpers. */

export const READ_TIMEOUT_MS = 15_000;
/** Writes get longer: cancelling one early can hide the fact that the server already saved it. */
export const WRITE_TIMEOUT_MS = 30_000;

/** How long to wait before asking a busy server (503) again. Kept well inside the read deadline. */
export function busyWaitMs(retryAfter: string | null): number {
  const seconds = Number(retryAfter || '2');
  return Math.min(5_000, Math.max(1_000, Number.isFinite(seconds) ? seconds * 1000 : 2_000));
}

export class RequestTimeoutError extends Error {
  readonly isTimeout = true;
  constructor(isWrite: boolean) {
    super(
      isWrite
        ? 'The request timed out. It may still have been saved, so check before trying again.'
        : 'The request timed out. Check your connection and try again.',
    );
    this.name = 'RequestTimeoutError';
  }
}

export function httpError(status: number, message: string): Error {
  return Object.assign(new Error(message), { status });
}

/**
 * Runs `task` and rejects if it has not finished in time. The deadline covers everything inside the
 * task, including the token refresh and reading the response body, so a silent server can never leave
 * a screen loading forever.
 */
export async function withDeadline<T>(
  task: (signal: AbortSignal) => Promise<T>,
  method = 'GET',
  timeoutMs?: number,
): Promise<T> {
  const isWrite = method.toUpperCase() !== 'GET';
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new RequestTimeoutError(isWrite));
      controller.abort();
    }, timeoutMs ?? (isWrite ? WRITE_TIMEOUT_MS : READ_TIMEOUT_MS));
  });
  try {
    return await Promise.race([task(controller.signal), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The phone reports a lost connection in its own technical words ("fetch failed: java.net..."). Screens show
 * error messages as they are, so the request clients swap it for a plain sentence. Everything else, including
 * cancelled and timed-out requests, passes through unchanged.
 */
export function plainNetworkError(error: unknown): unknown {
  const e = error as { name?: string; message?: string; isTimeout?: boolean } | null | undefined;
  if (!e || e.isTimeout || e.name === 'AbortError' || /abort|cancel/i.test(String(e.message ?? ''))) return error;
  if (!/Network request failed|Failed to fetch|fetch failed|Could not connect/i.test(String(e.message ?? ''))) return error;
  return Object.assign(new Error("Can't reach INFLIQ. Check your internet connection and try again."), { isNetwork: true, cause: error });
}

/** Turns any thrown value into a sentence a user can act on. */
export function friendlyError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const e = error as { message?: string; status?: number; isTimeout?: boolean } | null | undefined;
  const message = String(e?.message ?? '');
  if (e?.isTimeout) return tr(message);
  if (/Network request failed|Failed to fetch|fetch failed|Could not connect|offline|aborted/i.test(message)) {
    return tr("Can't reach INFLIQ. Check your internet connection and try again.");
  }
  if ((e?.status ?? 0) >= 500 || /^HTTP 5\d\d|internal server error/i.test(message)) {
    return tr('Our server has a problem right now. Please try again in a moment.');
  }
  if (e?.status === 429) return tr('Too many requests. Please wait a moment and try again.');
  return tr(message.replace(/^HTTP \d+:?\s*/, '') || fallback);
}

/**
 * For screens that combine several requests: one failure should not blank the screen, but if nothing
 * loaded and something failed, that is an error and not an empty list.
 */
export function trackFailures() {
  const errors: unknown[] = [];
  return {
    soft: <T, F = null>(request: Promise<T>, fallback: F = null as F): Promise<T | F> =>
      request.catch((error) => {
        errors.push(error);
        return fallback;
      }),
    throwIfEmpty: (isEmpty: boolean) => {
      if (isEmpty && errors.length > 0) throw errors[0];
    },
  };
}
