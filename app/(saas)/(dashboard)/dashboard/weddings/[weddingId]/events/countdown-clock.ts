'use client';

import { useSyncExternalStore } from 'react';

function subscribe(refresh: () => void) {
  const timer = window.setInterval(refresh, 1000);
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', refresh);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener('focus', refresh);
    document.removeEventListener('visibilitychange', refresh);
  };
}

function serverCutoff() {
  return -Infinity;
}

export function useCountdownBoundary(
  events: readonly { start_at: string }[],
): number {
  return useSyncExternalStore(
    subscribe,
    () => {
      const now = Date.now();
      let latestStarted = -Infinity;
      for (const row of events) {
        const at = Date.parse(row.start_at);
        if (Number.isFinite(at) && at <= now && at > latestStarted) {
          latestStarted = at;
        }
      }
      return latestStarted;
    },
    serverCutoff,
  );
}
