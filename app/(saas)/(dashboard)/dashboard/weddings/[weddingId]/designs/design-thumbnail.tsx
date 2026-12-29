'use client';

import { useEffect, useRef, useState } from 'react';
import { Palette } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

type FetchResult = {
  versionId: string;
  html: string | null;
};

function useInView() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof IntersectionObserver === 'undefined',
  );

  useEffect(() => {
    const node = ref.current;
    if (!node || visible || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  return { ref, visible };
}

async function fetchThumbnailHtml(
  versionId: string,
  signal: AbortSignal,
): Promise<string | null> {
  const response = await fetch(
    `/api/designs/${encodeURIComponent(versionId)}/thumb`,
    { credentials: 'same-origin', signal },
  );
  const contentType = response.headers.get('content-type') ?? '';
  if (!response.ok || !contentType.includes('text/html')) return null;
  const html = await response.text();
  return html || null;
}

function ThumbnailFallback() {
  return (
    <div className="text-muted-foreground flex size-full flex-col items-center justify-center gap-1.5 px-4 text-center text-xs">
      <Palette className="size-5 opacity-60" aria-hidden="true" />
      <span>Preview unavailable</span>
    </div>
  );
}

function ThumbnailContent({
  versionId,
  name,
  current,
}: {
  versionId: string | null;
  name: string;
  current: FetchResult | null;
}) {
  if (!versionId) return <ThumbnailFallback />;
  if (!current) {
    return <Skeleton className="absolute inset-0 size-full rounded-none" />;
  }
  if (!current.html) return <ThumbnailFallback />;
  return (
    <iframe
      sandbox=""
      tabIndex={-1}
      aria-hidden="true"
      title={`${name} thumbnail`}
      srcDoc={current.html}
      style={{ width: '400%', height: '400%' }}
      className="pointer-events-none absolute top-0 left-0 origin-top-left scale-25 border-0"
    />
  );
}

export function DesignThumbnail({
  versionId,
  name,
}: {
  versionId: string | null;
  name: string;
}) {
  const { ref, visible } = useInView();
  const [result, setResult] = useState<FetchResult | null>(null);

  useEffect(() => {
    if (!versionId || !visible) return;
    const controller = new AbortController();

    fetchThumbnailHtml(versionId, controller.signal)
      .then((html) => setResult({ versionId, html }))
      .catch(() => {
        if (!controller.signal.aborted) setResult({ versionId, html: null });
      });

    return () => controller.abort();
  }, [versionId, visible]);

  const current = result?.versionId === versionId ? result : null;

  return (
    <div
      ref={ref}
      className="bg-muted border-border relative aspect-16/10 w-full overflow-hidden border-b">
      <ThumbnailContent versionId={versionId} name={name} current={current} />
    </div>
  );
}
