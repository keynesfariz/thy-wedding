'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle';
import {
  ArrowLeft,
  GitFork,
  Lock,
  Monitor,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatIdr } from '@/lib/billing/idr';
import type { GalleryDesignDetail } from '@/lib/gallery/data';
import { galleryPreviewLink } from '@/lib/gallery/query';
import type { Page } from '@/lib/invitation/model';

const PAGES: ReadonlyArray<{ value: Page; label: string }> = [
  { value: 'home', label: 'Home' },
  { value: 'events', label: 'Events' },
  { value: 'rsvp', label: 'RSVP' },
  { value: 'gifts', label: 'Gifts' },
  { value: 'faq', label: 'FAQ' },
];

const toggleClass =
  'flex h-9 items-center justify-center gap-2 px-3 text-xs font-medium tracking-wider uppercase hover:bg-muted data-pressed:bg-secondary data-pressed:text-secondary-foreground focus-visible:ring-2 focus-visible:ring-ring';

function tierBadge(design: GalleryDesignDetail): {
  label: string;
  price: string | null;
} {
  if (design.kind === 'studio') {
    return {
      label: 'Studio Design',
      price:
        design.studioPriceIdr > 0 ? formatIdr(design.studioPriceIdr) : 'Free',
    };
  }
  return {
    label: design.tier === 'exclusive' ? 'Exclusive' : 'Open',
    price: null,
  };
}

function DefaultRemixAction({ design }: { design: GalleryDesignDetail }) {
  if (!design.canRemix) {
    return (
      <div className="flex flex-col items-start gap-1 sm:items-end">
        <Button size="sm" variant="outline" disabled>
          <Lock data-icon="inline-start" />
          Remix This Design
        </Button>
        <span className="text-muted-foreground text-xs">
          Exclusive design — inspiration preview only
        </span>
      </div>
    );
  }

  const nextUrl = `/gallery/${encodeURIComponent(design.designId)}?remix=1`;
  const loginHref = `/login?next=${encodeURIComponent(nextUrl)}`;

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <Button size="sm" render={<Link href={loginHref} />}>
        <Sparkles data-icon="inline-start" />
        Remix This Design
      </Button>
      {design.kind === 'studio' && design.studioPriceIdr > 0 && (
        <span className="text-muted-foreground text-xs">
          Free to customize in draft — unlock {formatIdr(design.studioPriceIdr)}{' '}
          before publishing
        </span>
      )}
    </div>
  );
}

export function GalleryPreviewStage({
  design,
  action,
}: {
  design: GalleryDesignDetail;
  action?: ReactNode;
}) {
  const [page, setPage] = useState<Page>('home');
  const [mobile, setMobile] = useState(false);

  const badge = tierBadge(design);
  const creator =
    design.creatorDisplayName ??
    (design.kind === 'studio' ? 'ThyWedding Studio' : 'Community Creator');
  const remixText =
    design.remixCount === 1 ? '1 remix' : `${design.remixCount} remixes`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <Link
            href="/gallery"
            className="text-muted-foreground hover:text-foreground inline-flex w-fit items-center gap-1.5 text-xs tracking-wider uppercase">
            <ArrowLeft className="size-3.5" aria-hidden />
            Back to Gallery
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading text-2xl font-semibold tracking-wide">
              {design.name}
            </h1>
            <Badge variant={design.canRemix ? 'default' : 'secondary'}>
              {badge.label}
            </Badge>
            {badge.price && <Badge variant="outline">{badge.price}</Badge>}
          </div>
          <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span>By {creator}</span>
            <span className="inline-flex items-center gap-1">
              <GitFork className="size-3.5" aria-hidden />
              {remixText}
            </span>
            <span>Anonymized Jane &amp; John Doe preview</span>
          </div>
        </div>
        <div className="shrink-0">
          {action ?? <DefaultRemixAction design={design} />}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup
          className="border-border flex flex-wrap border"
          aria-label="Invitation page"
          value={[page]}
          deselectable={false}
          onValueChange={([next]) => {
            if (next) setPage(next as Page);
          }}>
          {PAGES.map((item) => (
            <Toggle key={item.value} value={item.value} className={toggleClass}>
              {item.label}
            </Toggle>
          ))}
        </ToggleGroup>

        <ToggleGroup
          className="border-border flex border"
          aria-label="Viewport"
          value={[mobile ? 'Mobile' : 'Desktop']}
          deselectable={false}
          onValueChange={([value]) => setMobile(value === 'Mobile')}>
          <Toggle className={toggleClass} aria-label="Desktop" value="Desktop">
            <Monitor className="size-4" aria-hidden />
            <span className="hidden sm:inline">Desktop</span>
          </Toggle>
          <Toggle className={toggleClass} aria-label="Mobile" value="Mobile">
            <Smartphone className="size-4" aria-hidden />
            <span className="hidden sm:inline">Mobile</span>
          </Toggle>
        </ToggleGroup>
      </div>

      <div className="bg-muted flex justify-center overflow-x-auto p-3 sm:p-6">
        <div
          data-slot="preview-viewport"
          data-mobile={mobile}
          className="bg-background border-border h-190 w-full max-w-7xl border shadow-sm transition-all data-[mobile=true]:max-w-97.5">
          <iframe
            title={`${design.name} — ${page} preview`}
            src={galleryPreviewLink(design.designId, page)}
            className="size-full border-0"
          />
        </div>
      </div>
    </div>
  );
}
