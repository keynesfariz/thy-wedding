'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { GitFork } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatIdr } from '@/lib/billing/idr';
import type { GalleryCardItem } from '@/lib/gallery/data';
import { galleryPreviewLink } from '@/lib/gallery/query';

function cardBadge(item: GalleryCardItem): {
  label: string;
  variant: 'default' | 'secondary' | 'outline';
} {
  if (item.kind === 'studio' && item.studioPriceIdr > 0) {
    return { label: formatIdr(item.studioPriceIdr), variant: 'default' };
  }
  if (item.kind === 'community' && item.tier === 'exclusive') {
    return { label: 'Inspiration', variant: 'secondary' };
  }
  return { label: 'Free', variant: 'outline' };
}

function creatorLabel(item: GalleryCardItem): string {
  if (item.creatorDisplayName) return item.creatorDisplayName;
  return item.kind === 'studio' ? 'ThyWedding Studio' : 'Community Creator';
}

function remixLabel(count: number): string {
  return count === 1 ? '1 remix' : `${count} remixes`;
}

export function GalleryCard({ item }: { item: GalleryCardItem }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof IntersectionObserver === 'undefined',
  );
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const node = containerRef.current;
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

  const badge = cardBadge(item);
  const href = `/gallery/${encodeURIComponent(item.designId)}`;

  return (
    <Card size="sm" className="gap-0 overflow-hidden pt-0">
      <Link
        href={href}
        aria-label={`Preview ${item.name}`}
        className="group relative block focus-visible:outline-none">
        <div
          ref={containerRef}
          className="bg-muted border-border relative aspect-16/10 w-full overflow-hidden border-b">
          {!loaded && (
            <Skeleton className="absolute inset-0 size-full rounded-none" />
          )}
          {visible && (
            <iframe
              sandbox=""
              loading="lazy"
              tabIndex={-1}
              aria-hidden="true"
              title={`${item.name} thumbnail`}
              src={galleryPreviewLink(item.designId, 'home', true)}
              onLoad={() => setLoaded(true)}
              style={{ width: '400%', height: '400%' }}
              className="pointer-events-none absolute top-0 left-0 origin-top-left scale-25 border-0"
            />
          )}
        </div>
      </Link>
      <CardHeader className="min-w-0 gap-2 pt-4 pb-3">
        <div className="flex min-w-0 items-start justify-between gap-2">
          <CardTitle className="min-w-0 flex-1 truncate text-sm">
            <Link
              href={href}
              className="hover:underline focus-visible:underline">
              {item.name}
            </Link>
          </CardTitle>
          <Badge variant={badge.variant} className="shrink-0">
            {badge.label}
          </Badge>
        </div>
        <div className="text-muted-foreground flex min-w-0 items-center justify-between gap-2 text-xs">
          <span className="truncate">{creatorLabel(item)}</span>
          <span className="shrink-0 uppercase">
            {item.kind === 'studio' ? 'Studio' : 'Community'}
          </span>
        </div>
      </CardHeader>
      <CardFooter className="border-border text-muted-foreground justify-between border-t pt-3 text-xs">
        <span className="inline-flex items-center gap-1.5">
          <GitFork className="size-3.5" aria-hidden />
          {remixLabel(item.remixCount)}
        </span>
        <Link
          href={href}
          className="text-foreground font-medium hover:underline">
          Preview
        </Link>
      </CardFooter>
    </Card>
  );
}
