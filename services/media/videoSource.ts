/**
 * Picks the address a video plays from. The stream (HLS) comes first: it starts sooner and uses less
 * data than the original file. The original is remembered, so the player can switch to it if the
 * stream fails or is not ready.
 */
const originals = new Map<string, string>();
const MAX = 800;

const text = (value: unknown) => (typeof value === 'string' && value ? value : '');

export function pickVideoUrl(media?: any, playback?: any, other?: unknown): string {
  const stream = text(playback?.hlsUrl) || text(media?.hls_url) || text(media?.hlsUrl);
  const file = text(playback?.cdnUrl) || text(media?.cdn_url) || text(media?.cdnUrl) || text(media?.url) || text(other);
  if (stream && file && stream !== file) {
    if (originals.size >= MAX) originals.delete(originals.keys().next().value as string);
    originals.set(stream, file);
  }
  return stream || file;
}

export const originalOf = (url: unknown): string | undefined => (typeof url === 'string' ? originals.get(url) : undefined);

export const isStream = (url: string) => /\.m3u8(\?|$)/i.test(url);
