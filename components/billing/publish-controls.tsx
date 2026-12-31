'use client';

import { useLayoutEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { EyeOff, Globe } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardAction,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { toast } from '@/components/ui/toast';
import {
  publishWeddingLiveAction,
  transitionWeddingStatusAction,
} from '@/lib/billing/publish-actions';
import type { PublishReadiness } from '@/lib/billing/publish-readiness';
import {
  buildReadinessSections,
  type OptionalSetupStatus,
  type ReadinessSections,
} from '@/lib/wedding/overview';

function RequiredChecksList({
  sections,
}: {
  sections: Pick<ReadinessSections, 'blockers' | 'completedRequired'>;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
        Required to publish
      </h3>
      <ul className="grid gap-2 md:grid-cols-2">
        {sections.blockers.map((blocker) => (
          <li
            key={blocker.code}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm">
            <span>{blocker.label}</span>
            <Link
              href={blocker.href}
              className="text-primary shrink-0 font-medium underline underline-offset-4">
              {blocker.actionLabel}
            </Link>
          </li>
        ))}
        {sections.completedRequired.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm">
            <span>{item.label}</span>
            <Badge variant="default">Ready</Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}

function OptionalSetupList({
  items,
}: {
  items: ReadinessSections['optionalSetup'];
}) {
  if (!items.length) return null;
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
        Optional setup
      </h3>
      <ul className="grid gap-2 md:grid-cols-2">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm">
            <span>{item.label}</span>
            {item.done ? (
              <Badge variant="secondary">Done</Badge>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">Optional</Badge>
                <Link
                  href={item.href}
                  className="text-foreground hover:text-primary shrink-0 font-medium underline underline-offset-4">
                  {item.actionLabel}
                </Link>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PublishReadinessCard({
  weddingId,
  weddingStatus,
  isOwner,
  optionalSetup,
  readiness,
}: {
  weddingId: string;
  weddingStatus: string;
  isOwner: boolean;
  optionalSetup: OptionalSetupStatus;
  readiness: PublishReadiness;
}) {
  const [pending, startTransition] = useTransition();
  const isPublished = weddingStatus === 'published';

  const sections = buildReadinessSections({
    weddingId,
    readiness,
    optionalSetup,
  });

  async function publish() {
    const res = await publishWeddingLiveAction({ weddingId });
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success('Your wedding is now live!');
  }

  return (
    <Card>
      <CardHeader className="max-sm:flex max-sm:flex-col max-sm:gap-2">
        <CardTitle>
          <h2 className="font-heading text-xl">Publish readiness</h2>
        </CardTitle>
        <CardDescription>
          {isPublished
            ? 'Your wedding invitation is live for guests.'
            : 'Complete payment and design prerequisites to publish your wedding.'}
        </CardDescription>
        <CardAction className="flex flex-wrap items-center gap-2">
          {isPublished ? (
            <WeddingStatusAction
              weddingId={weddingId}
              status="unpublished"
              disabled={!isOwner}
            />
          ) : (
            <Button
              disabled={!isOwner || pending || !readiness.canPublish}
              onClick={() => startTransition(publish)}>
              <Globe data-icon="inline-start" aria-hidden="true" />
              {pending ? 'Publishing...' : 'Publish Live'}
            </Button>
          )}
          {!isOwner && (
            <span className="text-muted-foreground text-sm">Owner only</span>
          )}
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <RequiredChecksList sections={sections} />
        <OptionalSetupList items={sections.optionalSetup} />
      </CardContent>
    </Card>
  );
}

const DANGER_COPY = {
  unpublished: {
    title: 'Unpublish this wedding?',
    description:
      'Unpublishing immediately takes your public wedding link offline (404) while keeping your wedding slug locked. You can publish live again at any time.',
    confirm: 'Confirm Unpublish',
    success: 'Wedding unpublished. Public link now returns 404.',
    variant: 'default' as const,
  },
  archived: {
    title: 'Archive this wedding?',
    description:
      'Archiving immediately takes your public wedding link offline (404) while keeping your wedding slug locked.',
    confirm: 'Confirm Archive',
    success: 'Wedding archived. Public link now returns 404.',
    variant: 'destructive' as const,
  },
} as const;

function WeddingStatusAction({
  weddingId,
  status,
  disabled,
}: {
  weddingId: string;
  status: keyof typeof DANGER_COPY;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const copy = DANGER_COPY[status];

  useLayoutEffect(() => () => setOpen(false), []);

  async function confirm() {
    const res = await transitionWeddingStatusAction({ weddingId, status });
    if (res.error) toast.error(res.error);
    else toast.success(copy.success);
    setOpen(false);
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) setOpen(next);
      }}>
      <AlertDialogTrigger
        render={
          <Button
            variant={status === 'unpublished' ? 'warning' : 'destructive'}
            disabled={disabled || pending}
          />
        }>
        {status === 'unpublished' ? (
          <>
            <EyeOff data-icon="inline-start" aria-hidden="true" />
            Unpublish Wedding
          </>
        ) : (
          'Archive Wedding'
        )}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.title}</AlertDialogTitle>
          <AlertDialogDescription>{copy.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant={copy.variant}
            disabled={disabled || pending}
            onClick={() => startTransition(confirm)}>
            {copy.confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function WeddingDangerZone({
  weddingId,
  weddingStatus,
  isOwner,
}: {
  weddingId: string;
  weddingStatus: string;
  isOwner: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 className="font-heading text-xl">Danger Zone</h2>
        </CardTitle>
        <CardDescription>
          Take your wedding offline immediately. Your slug remains locked after
          first publish.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-3">
        <WeddingStatusAction
          weddingId={weddingId}
          status="unpublished"
          disabled={!isOwner || weddingStatus !== 'published'}
        />
        <WeddingStatusAction
          weddingId={weddingId}
          status="archived"
          disabled={!isOwner || weddingStatus === 'archived'}
        />
        {!isOwner && (
          <span className="text-muted-foreground text-sm">Owner only</span>
        )}
      </CardContent>
    </Card>
  );
}
