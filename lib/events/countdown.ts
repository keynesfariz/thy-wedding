import { compareOccasions } from './order';

type CountdownOccasion = {
  id: string;
  start_at: string;
  sort_order?: number;
};

export function isFutureStart(startAt: string, nowMs: number): boolean {
  const startMs = Date.parse(startAt);
  return Number.isFinite(startMs) && startMs > nowMs;
}

export function resolveCountdownStarts(
  occasions: readonly CountdownOccasion[],
  pinnedId: string | null | undefined,
): number[] {
  const ordered = occasions.toSorted(compareOccasions);
  const pinned = pinnedId
    ? ordered.find((item) => item.id === pinnedId)
    : undefined;

  const starts: number[] = [];
  if (pinned) {
    const pinnedMs = Date.parse(pinned.start_at);
    if (Number.isFinite(pinnedMs)) starts.push(pinnedMs);
  }

  for (const item of ordered) {
    if (pinned && item.id === pinned.id) continue;
    const startMs = Date.parse(item.start_at);
    if (Number.isFinite(startMs)) starts.push(startMs);
  }

  return starts;
}

export function pickCountdownTarget(
  startsMs: readonly number[],
  nowMs: number,
): number | null {
  for (const startMs of startsMs) {
    if (Number.isFinite(startMs) && startMs > nowMs) return startMs;
  }
  return null;
}

export function subscribeCountdownTick(refresh: () => void) {
  const timer = window.setInterval(refresh, 1000);
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', refresh);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener('focus', refresh);
    document.removeEventListener('visibilitychange', refresh);
  };
}
