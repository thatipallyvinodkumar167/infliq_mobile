import { localize } from '../i18n/app';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../services/api/client';

export type Policy = { id: string; slug: string; title: string; subtitle?: string; content: string; version: string; effectiveDate: string };
export type About = {
  about: { headline: string; description: string; supportEmail: string; websiteUrl: string; mobileVersion?: string; webVersion?: string };
  policies: Policy[];
};
export type HelpTopic = { id: string; title: string; description: string; content: string };
export type Faq = { id: string; question: string; answer: string; category: string };

const FRESH_MS = 60 * 60_000;
const cache = new Map<string, { at: number; data: unknown }>();

/** Public help and legal text. Needs no login, and is kept for an hour so moving between pages is instant. */
export function useContent<D>(path: string) {
  const [result, setResult] = useState<{ path: string; data?: D; error?: unknown }>({ path });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const hit = cache.get(path);
    if (hit && Date.now() - hit.at < FRESH_MS) {
      setResult({ path, data: hit.data as D });
      return;
    }
    let live = true;
    setResult({ path });
    apiRequest<D>(path, { auth: false })
      .then(localize)
      .then((data) => {
        cache.set(path, { at: Date.now(), data });
        if (live) setResult({ path, data });
      })
      .catch((error) => {
        if (live) setResult({ path, error });
      });
    return () => {
      live = false;
    };
  }, [path, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const current: typeof result = result.path === path ? result : { path };
  return { data: current.data, error: current.error, retry };
}
