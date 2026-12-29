'use client';

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CalendarClock, Check, Copy, ExternalLink } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { subscribeCountdownTick } from '@/lib/events/countdown';
import { formatCountdownRemaining } from '@/lib/wedding/overview';

export type PinnedEventCountdown = {
  title: string;
  startAt: string;
};

type CopyState = 'idle' | 'copied' | 'manual';

const currentNow = () => Date.now();
const serverNow = () => 0;

function PinnedCountdown({ event }: { event: PinnedEventCountdown }) {
  const now = useSyncExternalStore(
    subscribeCountdownTick,
    currentNow,
    serverNow,
  );
  if (now === 0) return null;
  const remaining = formatCountdownRemaining(event.startAt, now);
  if (!remaining) return null;

  return (
    <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
      <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
      <span className="text-foreground font-medium">{event.title}</span>
      <Badge variant="secondary" className="font-mono text-xs tabular-nums">
        {remaining}
      </Badge>
    </div>
  );
}

function PublishedInvitationLink({ path }: { path: string }) {
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const [manualUrl, setManualUrl] = useState(path);
  const inputRef = useRef<HTMLInputElement>(null);

  // React <Activity> hygiene: reset transient copy/fallback UI on hide.
  useLayoutEffect(
    () => () => {
      setCopyState('idle');
    },
    [],
  );

  async function handleCopy() {
    const fullUrl =
      typeof window !== 'undefined' ? window.location.origin + path : path;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(fullUrl);
      setCopyState('copied');
    } catch {
      setManualUrl(fullUrl);
      setCopyState('manual');
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="bg-muted/30 flex flex-wrap items-center gap-2 border px-3 py-2">
        <a
          href={path}
          target="_blank"
          rel="noopener noreferrer"
          className="text-foreground hover:text-primary focus-visible:ring-ring inline-flex min-w-0 flex-1 items-center gap-1.5 text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2">
          <code className="min-w-0 truncate text-xs sm:text-sm">{path}</code>
          <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          aria-live="polite"
          onClick={handleCopy}>
          {copyState === 'copied' ? (
            <Check data-icon="inline-start" aria-hidden="true" />
          ) : (
            <Copy data-icon="inline-start" aria-hidden="true" />
          )}
          {copyState === 'copied' ? 'Copied' : 'Copy link'}
        </Button>
      </div>
      {copyState === 'manual' && (
        <div role="status" aria-live="polite" className="flex flex-col gap-1.5">
          <p className="text-muted-foreground text-xs">
            Clipboard unavailable. Select and copy the link manually.
          </p>
          <Input
            ref={inputRef}
            readOnly
            aria-label="Invitation URL"
            value={manualUrl}
            onFocus={(event) => event.currentTarget.select()}
          />
        </div>
      )}
    </div>
  );
}

function OfflineInvitationAddress({ path }: { path: string }) {
  return (
    <div className="bg-muted/30 flex flex-wrap items-center justify-between gap-2 border px-3 py-2">
      <code className="text-muted-foreground min-w-0 truncate text-xs sm:text-sm">
        {path}
      </code>
      <span className="text-muted-foreground shrink-0 text-xs">
        Available after publishing
      </span>
    </div>
  );
}

export function OverviewHero({
  coupleName,
  slug,
  isPublished,
  pinnedEvent,
}: {
  coupleName: string;
  slug: string;
  isPublished: boolean;
  pinnedEvent: PinnedEventCountdown | null;
}) {
  const path = `/wedding/${slug}`;
  return (
    <Card className="gap-0 py-0">
      <CardContent className="flex flex-col gap-4 p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
          <h2 className="font-heading text-foreground text-2xl font-semibold tracking-tight">
            {coupleName}
          </h2>
          {pinnedEvent && <PinnedCountdown event={pinnedEvent} />}
        </div>
        {isPublished ? (
          <PublishedInvitationLink path={path} />
        ) : (
          <OfflineInvitationAddress path={path} />
        )}
      </CardContent>
    </Card>
  );
}
