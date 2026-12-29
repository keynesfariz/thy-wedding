'use client';

import { useSyncExternalStore } from 'react';
import {
  getCountdownNow,
  subscribeCountdownTick,
} from '@/lib/events/countdown';

function serverCutoff() {
  return -Infinity;
}

export function useCountdownBoundary(
  events: readonly { start_at: string }[],
): number {
  return useSyncExternalStore(
    subscribeCountdownTick,
    () => {
      const now = getCountdownNow();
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
