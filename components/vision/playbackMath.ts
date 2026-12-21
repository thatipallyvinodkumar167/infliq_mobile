export const QUALITY_LADDER = ['360p', '480p', '720p', '1080p'] as const;

export function selectableQualities(
  qualities: string[] | undefined,
  renditions?: Record<string, string> | null,
): string[] {
  const named = new Set([...(qualities || []), ...Object.keys(renditions || {})]);
  return QUALITY_LADDER.filter((name) => named.has(name));
}

export function seekTarget(current: number, delta: number, duration: number): number {
  const limit = Number.isFinite(duration) && duration > 0 ? duration : Number.POSITIVE_INFINITY;
  const next = (Number.isFinite(current) ? current : 0) + delta;
  return Math.min(limit, Math.max(0, next));
}

export function ratioToTime(ratio: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  const clamped = Math.min(1, Math.max(0, ratio));
  return clamped * duration;
}
