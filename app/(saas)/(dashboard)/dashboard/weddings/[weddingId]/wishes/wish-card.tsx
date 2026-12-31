'use client';

import { useState } from 'react';
import {
  CheckIcon,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  EyeOffIcon,
  MessageSquareReplyIcon,
  Trash2Icon,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { cn } from 'cn';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type { DashboardWish } from '@/lib/wishes/moderation';
import { CoupleReplyComposer } from './wish-reply-composer';

type Props = {
  wish: DashboardWish;
  timezone: string;
  busy: boolean;
  onModerate: (wishId: string, status: 'approved' | 'hidden') => void;
  onRequestDelete: (wish: DashboardWish) => void;
  onSaveReply: (wishId: string, reply: string) => Promise<string | null>;
};

function formatTimestamp(iso: string, timezone: string): string {
  try {
    const timestamp = new Date(iso);
    // WebKit and Node use different separators when date and time styles are combined.
    const date = timestamp.toLocaleDateString('en-US', {
      dateStyle: 'medium',
      timeZone: timezone,
    });
    const time = timestamp.toLocaleTimeString('en-US', {
      timeStyle: 'short',
      timeZone: timezone,
    });
    return date + ', ' + time;
  } catch {
    return new Date(iso).toUTCString();
  }
}

export function WishCard({
  wishes,
  ...props
}: Omit<Props, 'wish'> & { wishes: DashboardWish[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const index = Math.max(
    0,
    wishes.findIndex((wish) => wish.id === selectedId),
  );
  const selected = wishes[index]!;
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
      <div className="max-h-64 divide-y overflow-y-auto border-y lg:col-span-5 lg:max-h-none lg:overflow-visible">
        {wishes.map((wish) => (
          <Button
            variant="ghost"
            key={wish.id}
            type="button"
            aria-pressed={wish.id === selected.id}
            onClick={() => setSelectedId(wish.id)}
            className={cn(
              'flex h-auto w-full flex-col items-stretch gap-1 rounded-none border-0 p-3 text-left font-normal tracking-normal whitespace-normal normal-case focus-visible:ring-inset',
              wish.id === selected.id
                ? 'bg-primary/5 hover:bg-primary/5 ring-primary/40 ring-1 ring-inset'
                : 'hover:bg-muted/50',
            )}>
            <span className="flex w-full items-center gap-2">
              <span className="mr-auto truncate font-medium">
                {wish.author_name}
              </span>
              {wish.guest_id && (
                <UserCheck
                  className="text-primary size-3.5 shrink-0"
                  aria-label="Invited Guest"
                />
              )}
              {wish.couple_reply && (
                <MessageSquareReplyIcon
                  className="text-muted-foreground size-3.5 shrink-0"
                  aria-label="Replied"
                />
              )}
            </span>
            <span className="text-muted-foreground line-clamp-2 text-xs/relaxed wrap-anywhere">
              {wish.message}
            </span>
            <span className="text-muted-foreground text-xs">
              {formatTimestamp(wish.created_at, props.timezone)}
            </span>
          </Button>
        ))}
      </div>
      <WishDetail
        {...props}
        wish={selected}
        index={index}
        count={wishes.length}
        onStep={(next) => setSelectedId(wishes[next]!.id)}
      />
    </div>
  );
}

function WishDetail({
  index,
  count,
  onStep,
  wish,
  timezone,
  busy,
  onModerate,
  onRequestDelete,
  onSaveReply,
}: Props & { index: number; count: number; onStep: (next: number) => void }) {
  return (
    <Card
      role="region"
      aria-label="Wish details"
      className="min-w-0 wrap-anywhere lg:sticky lg:top-20 lg:col-span-7">
      <CardHeader className="border-b">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <CardTitle
              aria-live="polite"
              className="flex flex-wrap items-center gap-2">
              <span>{wish.author_name}</span>
              {wish.guest_id && (
                <Badge variant="secondary">Invited Guest</Badge>
              )}
            </CardTitle>
            <CardDescription>
              {formatTimestamp(wish.created_at, timezone)}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="icon-sm"
              variant="outline"
              disabled={index === 0}
              aria-label="Previous wish"
              onClick={() => onStep(index - 1)}>
              <ChevronLeft aria-hidden="true" />
            </Button>
            <span className="text-muted-foreground text-xs tabular-nums">
              {index + 1} / {count}
            </span>
            <Button
              type="button"
              size="icon-sm"
              variant="outline"
              disabled={index === count - 1}
              aria-label="Next wish"
              onClick={() => onStep(index + 1)}>
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <p className="wrap-break-word whitespace-pre-wrap">{wish.message}</p>

        {wish.couple_reply && (
          <Alert role="note" className="bg-muted/40 gap-1.5 p-4">
            <AlertTitle className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>Couple Reply</span>
              {wish.couple_replied_at && (
                <span>{formatTimestamp(wish.couple_replied_at, timezone)}</span>
              )}
            </AlertTitle>
            <AlertDescription className="whitespace-pre-wrap">
              {wish.couple_reply}
            </AlertDescription>
          </Alert>
        )}
      </CardContent>

      <CardFooter className="flex flex-wrap gap-2 border-t">
        {wish.moderation_status !== 'approved' && (
          <Button
            type="button"
            size="sm"
            variant="default"
            disabled={busy}
            onClick={() => onModerate(wish.id, 'approved')}>
            <CheckIcon data-icon="inline-start" aria-hidden="true" />
            Approve
          </Button>
        )}
        <CoupleReplyComposer
          key={wish.id}
          author={wish.author_name}
          initialReply={wish.couple_reply}
          busy={busy}
          onSave={(reply) => onSaveReply(wish.id, reply)}
        />
        {wish.moderation_status !== 'hidden' && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => onModerate(wish.id, 'hidden')}>
            <EyeOffIcon data-icon="inline-start" aria-hidden="true" />
            Hide wish
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={busy}
          onClick={() => onRequestDelete(wish)}>
          <Trash2Icon data-icon="inline-start" aria-hidden="true" />
          Delete wish
        </Button>
      </CardFooter>
    </Card>
  );
}
