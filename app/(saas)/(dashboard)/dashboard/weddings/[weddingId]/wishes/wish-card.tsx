'use client';

import { useState } from 'react';
import {
  CheckIcon,
  EyeOffIcon,
  MessageSquareReplyIcon,
  Trash2Icon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type {
  DashboardWish,
  WishModerationStatus,
} from '@/lib/wishes/moderation';
import { CoupleReplyComposer } from './wish-reply-composer';

type Props = {
  wish: DashboardWish;
  timezone: string;
  busy: boolean;
  onModerate: (wishId: string, status: 'approved' | 'hidden') => void;
  onRequestDelete: (wish: DashboardWish) => void;
  onSaveReply: (wishId: string, reply: string) => Promise<boolean>;
};

const STATUS_BADGE: Record<
  WishModerationStatus,
  { label: string; variant: 'outline' | 'destructive' }
> = {
  approved: { label: 'Published', variant: 'outline' },
  pending: { label: 'Pending', variant: 'destructive' },
  hidden: { label: 'Hidden', variant: 'outline' },
};

function formatTimestamp(iso: string, timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timezone,
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toUTCString();
  }
}

export function WishCard({
  wish,
  timezone,
  busy,
  onModerate,
  onRequestDelete,
  onSaveReply,
}: Props) {
  const [replyOpen, setReplyOpen] = useState(false);
  const badge = STATUS_BADGE[wish.moderation_status];

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base normal-case">
          <span>{wish.author_name}</span>
          {wish.guest_id && <Badge variant="secondary">Invited Guest</Badge>}
        </CardTitle>
        <CardDescription>
          {formatTimestamp(wish.created_at, timezone)}
        </CardDescription>
        <CardAction>
          <Badge variant={badge.variant}>{badge.label}</Badge>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <p className="wrap-break-word whitespace-pre-wrap">{wish.message}</p>

        {wish.couple_reply && !replyOpen && (
          <div className="bg-muted flex flex-col gap-1 border-l-2 p-3 text-sm">
            <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold tracking-wider uppercase">
                Couple Reply
              </span>
              {wish.couple_replied_at && (
                <span>{formatTimestamp(wish.couple_replied_at, timezone)}</span>
              )}
            </div>
            <p className="wrap-break-word whitespace-pre-wrap">
              {wish.couple_reply}
            </p>
          </div>
        )}

        {replyOpen && (
          <CoupleReplyComposer
            initialReply={wish.couple_reply}
            onSave={(reply) => onSaveReply(wish.id, reply)}
            onCancel={() => setReplyOpen(false)}
          />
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
        {wish.moderation_status !== 'hidden' && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => onModerate(wish.id, 'hidden')}>
            <EyeOffIcon data-icon="inline-start" aria-hidden="true" />
            Hide
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => setReplyOpen(true)}>
          <MessageSquareReplyIcon data-icon="inline-start" aria-hidden="true" />
          {wish.couple_reply ? 'Edit reply' : 'Reply'}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={busy}
          onClick={() => onRequestDelete(wish)}>
          <Trash2Icon data-icon="inline-start" aria-hidden="true" />
          Delete
        </Button>
      </CardFooter>
    </Card>
  );
}
