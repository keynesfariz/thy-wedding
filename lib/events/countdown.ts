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

let cachedNow: number | null = null;
const countdownListeners = new Set<() => void>();
let countdownTeardown: (() => void) | null = null;

function refreshCountdownNow() {
  cachedNow = Date.now();
  for (const listener of countdownListeners) {
    listener();
  }
}

export function getCountdownNow(): number {
  if (cachedNow === null) {
    cachedNow = Date.now();
  }
  return cachedNow;
}

export function subscribeCountdownTick(refresh: () => void) {
  countdownListeners.add(refresh);
  if (!countdownTeardown) {
    const timer = window.setInterval(refreshCountdownNow, 1000);
    window.addEventListener('focus', refreshCountdownNow);
    document.addEventListener('visibilitychange', refreshCountdownNow);
    countdownTeardown = () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshCountdownNow);
      document.removeEventListener('visibilitychange', refreshCountdownNow);
    };
  }
  return () => {
    countdownListeners.delete(refresh);
    if (countdownListeners.size === 0) {
      countdownTeardown?.();
      countdownTeardown = null;
      cachedNow = null;
    }
  };
}
