'use client';

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CalendarClock, Check, Copy, ExternalLink } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  getCountdownNow,
  subscribeCountdownTick,
} from '@/lib/events/countdown';
import { formatCountdownRemaining } from '@/lib/wedding/overview';

export type PinnedEventCountdown = {
  title: string;
  startAt: string;
};

type CopyState = 'idle' | 'copied' | 'manual';

const serverNow = () => 0;

function PinnedCountdown({ event }: { event: PinnedEventCountdown }) {
  const now = useSyncExternalStore(
    subscribeCountdownTick,
    getCountdownNow,
    serverNow,
  );
  if (now === 0) return null;
  const remaining = formatCountdownRemaining(event.startAt, now);
  if (!remaining) return null;

  return (
    <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
      <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
      <span className="text-foreground font-medium wrap-anywhere">
        {event.title}
      </span>
      <Badge variant="secondary" className="font-mono text-xs tabular-nums">
        {remaining}
      </Badge>
    </div>
  );
}

function CopyInvitationLink({ path }: { path: string }) {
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
    <div className="flex min-w-0 flex-col items-start gap-2">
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
    <Card size="sm">
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col items-start gap-1">
          <h2 className="font-heading text-foreground text-2xl font-semibold tracking-tight wrap-anywhere">
            {coupleName}
          </h2>
          {isPublished ? (
            <a
              href={path}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-primary focus-visible:ring-ring inline-flex max-w-full items-center gap-1.5 text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2">
              <code className="min-w-0 truncate text-xs sm:text-sm">
                {path}
              </code>
              <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : (
            <div className="flex max-w-full items-center gap-2">
              <code className="text-muted-foreground truncate text-xs sm:text-sm">
                {path}
              </code>
              <Badge variant="secondary">Offline</Badge>
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-3 empty:hidden sm:justify-end">
          {pinnedEvent && <PinnedCountdown event={pinnedEvent} />}
          {isPublished && <CopyInvitationLink path={path} />}
        </div>
      </CardContent>
    </Card>
  );
}
