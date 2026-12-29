'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle';
import { Check, Eye, ImageOff, Monitor, Smartphone } from 'lucide-react';
import { cn } from 'cn';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FieldDescription } from '@/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Skeleton } from '@/components/ui/skeleton';
import { formatIdr } from '@/lib/billing/idr';
import { formatCreatorName } from '@/lib/gallery/format';
import { galleryPreviewLink } from '@/lib/gallery/query';
import type { Page } from '@/lib/invitation/model';

export type StartingDesignOption = {
  id: string;
  name: string;
  kind: 'studio' | 'community';
  creatorDisplayName: string | null;
  studioPriceIdr: number;
};

const PREVIEW_PAGES: ReadonlyArray<{ value: Page; label: string }> = [
  { value: 'home', label: 'Home' },
  { value: 'events', label: 'Events' },
  { value: 'rsvp', label: 'RSVP' },
  { value: 'gifts', label: 'Gifts' },
  { value: 'faq', label: 'FAQ' },
];

const TOGGLE_CLASS =
  'flex h-8 items-center justify-center gap-1.5 px-2.5 text-xs font-medium hover:bg-muted data-pressed:bg-secondary data-pressed:text-secondary-foreground focus-visible:ring-2 focus-visible:ring-ring';

function priceLabel(design: StartingDesignOption): string {
  return design.kind === 'studio' && design.studioPriceIdr > 0
    ? formatIdr(design.studioPriceIdr)
    : 'Free';
}

function priceVariant(design: StartingDesignOption): 'default' | 'outline' {
  return design.kind === 'studio' && design.studioPriceIdr > 0
    ? 'default'
    : 'outline';
}

function BlankIllustration() {
  return (
    <div
      data-illustration="blank"
      aria-hidden="true"
      className="bg-muted/60 border-border relative flex aspect-16/10 w-full items-center justify-center overflow-hidden border-b p-4">
      <svg
        viewBox="0 0 180 112"
        className="text-muted-foreground/70 size-full max-w-44"
        fill="none">
        <rect
          x="18"
          y="10"
          width="144"
          height="92"
          rx="10"
          className="fill-card stroke-border"
          strokeWidth="2"
        />
        <rect
          x="52"
          y="28"
          width="76"
          height="8"
          rx="4"
          className="fill-muted-foreground/30"
        />
        <rect
          x="38"
          y="46"
          width="104"
          height="6"
          rx="3"
          className="fill-muted-foreground/20"
        />
        <rect
          x="60"
          y="60"
          width="60"
          height="6"
          rx="3"
          className="fill-muted-foreground/20"
        />
        <rect
          x="66"
          y="78"
          width="48"
          height="12"
          rx="6"
          className="stroke-border"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />
      </svg>
    </div>
  );
}

function AiIllustration() {
  return (
    <div
      data-illustration="ai"
      aria-hidden="true"
      className="bg-primary/5 border-border relative flex aspect-16/10 w-full items-center justify-center overflow-hidden border-b p-4">
      <svg viewBox="0 0 180 112" className="size-full max-w-44" fill="none">
        <rect
          x="18"
          y="10"
          width="144"
          height="92"
          rx="10"
          className="fill-card stroke-primary/30"
          strokeWidth="2"
        />
        <circle cx="52" cy="40" r="14" className="fill-primary/15" />
        <circle cx="68" cy="48" r="10" className="fill-accent" />
        <path
          d="M126 24L129 33L138 36L129 39L126 48L123 39L114 36L123 33L126 24Z"
          className="fill-primary"
        />
        <path
          d="M142 50L143.8 55.2L149 57L143.8 58.8L142 64L140.2 58.8L135 57L140.2 55.2L142 50Z"
          className="fill-primary/70"
        />
        <rect
          x="38"
          y="72"
          width="74"
          height="7"
          rx="3.5"
          className="fill-primary/25"
        />
        <rect
          x="38"
          y="85"
          width="52"
          height="5"
          rx="2.5"
          className="fill-muted-foreground/25"
        />
      </svg>
    </div>
  );
}

function SelectedCheckmark({ selected }: { selected: boolean }) {
  if (!selected) return null;
  return (
    <span
      data-slot="selection-checkmark"
      aria-hidden="true"
      className="bg-primary text-primary-foreground absolute top-2.5 right-2.5 flex size-6 items-center justify-center rounded-full shadow-sm">
      <Check className="size-3.5" />
    </span>
  );
}

function GalleryThumbFrame({
  designId,
  name,
  active,
}: {
  designId: string;
  name: string;
  active: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [visible, setVisible] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof IntersectionObserver === 'undefined',
  );
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!active || visible) return;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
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
  }, [active, visible]);

  const shouldRenderFrame = active && visible && !failed;

  useEffect(() => {
    const frame = iframeRef.current;
    if (!shouldRenderFrame || !frame) return;
    const handleError = () => setFailed(true);
    frame.addEventListener('error', handleError);
    return () => frame.removeEventListener('error', handleError);
  }, [shouldRenderFrame]);

  return (
    <div
      ref={containerRef}
      className="bg-muted border-border relative aspect-16/10 w-full overflow-hidden border-b">
      {!loaded && !failed && (
        <Skeleton className="absolute inset-0 size-full rounded-none" />
      )}
      {failed && (
        <div className="text-muted-foreground flex size-full flex-col items-center justify-center gap-1.5 px-3 text-center text-xs">
          <ImageOff className="size-4" aria-hidden="true" />
          <span>Preview unavailable</span>
        </div>
      )}
      {shouldRenderFrame && (
        <iframe
          ref={iframeRef}
          sandbox=""
          loading="lazy"
          tabIndex={-1}
          aria-hidden="true"
          title={`${name} thumbnail`}
          src={galleryPreviewLink(designId, 'home', true)}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          style={{ width: '400%', height: '400%' }}
          className="pointer-events-none absolute top-0 left-0 origin-top-left scale-25 border-0"
        />
      )}
    </div>
  );
}

function StarterOptionCard({
  idPrefix,
  optionValue,
  title,
  subtitle,
  selected,
  illustration,
}: {
  idPrefix: string;
  optionValue: 'blank' | 'ai';
  title: string;
  subtitle: string;
  selected: boolean;
  illustration: 'blank' | 'ai';
}) {
  const radioId = `${idPrefix}-${optionValue}`;
  return (
    <div
      data-slot="starting-design-card"
      data-selected={selected ? 'true' : undefined}
      className={cn(
        'bg-card has-focus-visible:ring-ring flex flex-col overflow-hidden rounded-xl border transition-colors has-focus-visible:ring-2 has-focus-visible:ring-offset-2 motion-reduce:transition-none',
        selected
          ? 'border-primary ring-primary/20 ring-2'
          : 'border-border hover:border-foreground/30',
      )}>
      <label
        htmlFor={radioId}
        className="relative flex flex-1 cursor-pointer flex-col">
        <RadioGroupItem
          id={radioId}
          value={optionValue}
          aria-label={title}
          className="sr-only"
        />
        <div className="relative">
          {illustration === 'blank' ? (
            <BlankIllustration />
          ) : (
            <AiIllustration />
          )}
          <SelectedCheckmark selected={selected} />
        </div>
        <div className="flex flex-1 flex-col gap-1 p-3">
          <div className="flex items-start justify-between gap-2">
            <span className="text-sm font-medium">{title}</span>
            <Badge variant="outline" className="shrink-0">
              Free
            </Badge>
          </div>
          <span className="text-muted-foreground text-xs">{subtitle}</span>
        </div>
      </label>
    </div>
  );
}

function GalleryDesignCard({
  idPrefix,
  design,
  selected,
  active,
  onPreview,
}: {
  idPrefix: string;
  design: StartingDesignOption;
  selected: boolean;
  active: boolean;
  onPreview: (design: StartingDesignOption) => void;
}) {
  const radioId = `${idPrefix}-${design.id}`;
  const creator = formatCreatorName(design.creatorDisplayName, design.kind);
  const price = priceLabel(design);

  return (
    <div
      data-slot="starting-design-card"
      data-selected={selected ? 'true' : undefined}
      className={cn(
        'bg-card has-focus-visible:ring-ring flex flex-col overflow-hidden rounded-xl border transition-colors has-focus-visible:ring-2 has-focus-visible:ring-offset-2 motion-reduce:transition-none',
        selected
          ? 'border-primary ring-primary/20 ring-2'
          : 'border-border hover:border-foreground/30',
      )}>
      <label
        htmlFor={radioId}
        className="relative flex flex-1 cursor-pointer flex-col">
        <RadioGroupItem
          id={radioId}
          value={design.id}
          aria-label={`${design.name} by ${creator} (${price})`}
          className="sr-only"
        />
        <div className="relative">
          <GalleryThumbFrame
            designId={design.id}
            name={design.name}
            active={active}
          />
          <SelectedCheckmark selected={selected} />
        </div>
        <div className="flex flex-1 flex-col gap-1 p-3">
          <div className="flex items-start justify-between gap-2">
            <span className="min-w-0 flex-1 truncate text-sm font-medium">
              {design.name}
            </span>
            <Badge variant={priceVariant(design)} className="shrink-0">
              {price}
            </Badge>
          </div>
          <div className="text-muted-foreground flex items-center justify-between gap-2 text-xs">
            <span className="truncate">{creator}</span>
            <span className="shrink-0 uppercase">
              {design.kind === 'studio' ? 'Studio' : 'Community'}
            </span>
          </div>
        </div>
      </label>
      <div className="border-border flex items-center justify-end border-t px-3 py-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`Preview ${design.name}`}
          onClick={() => onPreview(design)}>
          <Eye data-icon="inline-start" />
          Preview
        </Button>
      </div>
    </div>
  );
}

export function PreviewDesignDialog({
  design,
  onClose,
}: {
  design: StartingDesignOption | null;
  onClose: () => void;
}) {
  const [previewPage, setPreviewPage] = useState<Page>('home');
  const [mobile, setMobile] = useState(false);

  return (
    <Dialog
      open={Boolean(design)}
      onOpenChange={(open) => {
        if (!open) {
          setPreviewPage('home');
          setMobile(false);
          onClose();
        }
      }}>
      <DialogContent className="sm:max-w-3xl">
        {design && (
          <>
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2 pr-8">
                <span>{design.name}</span>
                <Badge variant={priceVariant(design)}>
                  {priceLabel(design)}
                </Badge>
              </DialogTitle>
              <DialogDescription>
                By {formatCreatorName(design.creatorDisplayName, design.kind)} ·
                Anonymized Jane &amp; John Doe preview
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ToggleGroup
                className="border-border flex flex-wrap overflow-hidden rounded-lg border"
                aria-label="Preview page"
                value={[previewPage]}
                deselectable={false}
                onValueChange={([next]) => {
                  if (next) setPreviewPage(next as Page);
                }}>
                {PREVIEW_PAGES.map((item) => (
                  <Toggle
                    key={item.value}
                    value={item.value}
                    className={TOGGLE_CLASS}>
                    {item.label}
                  </Toggle>
                ))}
              </ToggleGroup>
              <ToggleGroup
                className="border-border flex overflow-hidden rounded-lg border"
                aria-label="Preview viewport"
                value={[mobile ? 'mobile' : 'desktop']}
                deselectable={false}
                onValueChange={([next]) => setMobile(next === 'mobile')}>
                <Toggle
                  value="desktop"
                  aria-label="Desktop preview"
                  className={TOGGLE_CLASS}>
                  <Monitor className="size-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Desktop</span>
                </Toggle>
                <Toggle
                  value="mobile"
                  aria-label="Mobile preview"
                  className={TOGGLE_CLASS}>
                  <Smartphone className="size-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Mobile</span>
                </Toggle>
              </ToggleGroup>
            </div>
            <div className="bg-muted flex justify-center overflow-hidden rounded-xl border p-2">
              <div
                data-mobile={mobile}
                className="bg-background h-120 w-full overflow-hidden rounded-lg border transition-all data-[mobile=true]:max-w-90 motion-reduce:transition-none">
                <iframe
                  sandbox=""
                  title={`${design.name} enlarged preview`}
                  src={galleryPreviewLink(design.id, previewPage)}
                  className="size-full border-0"
                />
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function StartingDesignGrid({
  designs,
  value,
  onValueChange,
  onPreview,
  active,
  unavailableNotice,
}: {
  designs: StartingDesignOption[];
  value: string;
  onValueChange: (value: string) => void;
  onPreview: (design: StartingDesignOption) => void;
  active: boolean;
  unavailableNotice?: string | null;
}) {
  const idPrefix = useId();

  return (
    <div className="flex flex-col gap-3">
      {unavailableNotice && (
        <Alert variant="destructive" role="alert">
          <AlertTitle>Starting design unavailable</AlertTitle>
          <AlertDescription>{unavailableNotice}</AlertDescription>
        </Alert>
      )}
      {designs.length === 0 && (
        <FieldDescription>
          No Shared Gallery designs are available right now. Start with Blank or
          Start with AI to continue.
        </FieldDescription>
      )}
      <RadioGroup
        name="design"
        aria-label="Starting design"
        value={value}
        onValueChange={(next) => {
          if (next) onValueChange(next);
        }}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StarterOptionCard
          idPrefix={idPrefix}
          optionValue="blank"
          title="Blank starter"
          subtitle="Clean canvas to style yourself."
          selected={value === 'blank'}
          illustration="blank"
        />
        <StarterOptionCard
          idPrefix={idPrefix}
          optionValue="ai"
          title="Start with AI"
          subtitle="Opens Canvas after setup — no AI Credit used yet."
          selected={value === 'ai'}
          illustration="ai"
        />
        {designs.map((design) => (
          <GalleryDesignCard
            key={design.id}
            idPrefix={idPrefix}
            design={design}
            selected={value === design.id}
            active={active}
            onPreview={onPreview}
          />
        ))}
      </RadioGroup>
    </div>
  );
}
