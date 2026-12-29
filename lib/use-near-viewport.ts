'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Tracks whether a container element has entered (or approached within 200px of)
 * the viewport. Falls back to immediately visible in browser environments
 * without IntersectionObserver while remaining deferred during SSR.
 */
export function useNearViewport(active = true) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof IntersectionObserver === 'undefined',
  );

  useEffect(() => {
    const node = ref.current;
    const Observer = globalThis.IntersectionObserver;
    if (!active || visible || !node || !Observer) {
      return;
    }

    const observer = new Observer(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' },
    );

    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, [active, visible]);

  return { ref, visible };
}
