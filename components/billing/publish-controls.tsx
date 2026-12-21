'use client';

import { useLayoutEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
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
import { toast } from '@/components/ui/toast';
import {
  publishWeddingLiveAction,
  transitionWeddingStatusAction,
} from '@/lib/billing/publish-actions';
import type {
  PublishBlocker,
  PublishReadiness,
} from '@/lib/billing/publish-readiness';

function PublishBlockersAlert({
  base,
  blockers,
}: {
  base: string;
  blockers: PublishBlocker[];
}) {
  if (!blockers.length) return null;
  return (
    <Alert>
      <AlertTitle>Action required before publishing</AlertTitle>
      <AlertDescription className="flex flex-col gap-2">
        {blockers.map((blocker) => (
          <div
            key={blocker.code}
            className="flex flex-wrap items-center justify-between gap-2">
            <span>{blocker.label}</span>
            <Link
              href={`${base}/${blocker.target}`}
              className="font-medium underline">
              {blocker.actionLabel}
            </Link>
          </div>
        ))}
      </AlertDescription>
    </Alert>
  );
}

function getReadinessActionLabel(isPublished: boolean, pending: boolean) {
  if (pending) return 'Updating...';
  return isPublished ? 'Unpublish' : 'Publish Live';
}

export function PublishReadinessCard({
  weddingId,
  weddingStatus,
  isOwner,
  checks,
  readiness,
}: {
  weddingId: string;
  weddingStatus: string;
  isOwner: boolean;
  checks: Record<string, boolean>;
  readiness: PublishReadiness;
}) {
  const [pending, startTransition] = useTransition();
  const base = `/dashboard/weddings/${weddingId}`;
  const isPublished = weddingStatus === 'published';

  async function runToggle() {
    const res = isPublished
      ? await transitionWeddingStatusAction({
          weddingId,
          status: 'unpublished',
        })
      : await publishWeddingLiveAction({ weddingId });
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(
      isPublished ? 'Wedding unpublished.' : 'Your wedding is now live!',
    );
  }

  const actionDisabled =
    !isOwner || pending || (!isPublished && !readiness.canPublish);

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 className="font-heading text-xl">Publish readiness</h2>
        </CardTitle>
        <CardDescription>
          {isPublished
            ? 'Your wedding invitation is live for guests.'
            : 'Complete payment and design prerequisites to publish your wedding.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ul className="divide-y">
          {Object.entries(checks).map(([name, done]) => (
            <li className="flex justify-between py-3" key={name}>
              {name}
              <Badge variant={done ? 'default' : 'secondary'}>
                {done ? '✓ Ready' : 'Pending'}
              </Badge>
            </li>
          ))}
        </ul>
        {!isPublished && (
          <PublishBlockersAlert base={base} blockers={readiness.blockers} />
        )}
      </CardContent>
      <CardFooter className="flex-wrap gap-3">
        <Button
          variant={isPublished ? 'outline' : 'default'}
          disabled={actionDisabled}
          onClick={() => startTransition(runToggle)}>
          {getReadinessActionLabel(isPublished, pending)}
        </Button>
        {!isOwner && (
          <span className="text-muted-foreground text-sm">Owner only</span>
        )}
      </CardFooter>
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

function DangerConfirmDialog({
  confirmAction,
  pending,
  onClose,
  onConfirm,
}: {
  confirmAction: 'unpublished' | 'archived' | null;
  pending: boolean;
  onClose: () => void;
  onConfirm: (status: 'unpublished' | 'archived') => void;
}) {
  const copy = confirmAction ? DANGER_COPY[confirmAction] : null;
  return (
    <AlertDialog
      open={confirmAction !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy?.title}</AlertDialogTitle>
          <AlertDialogDescription>{copy?.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant={copy?.variant ?? 'default'}
            disabled={pending}
            onClick={() => {
              if (confirmAction) onConfirm(confirmAction);
            }}>
            {copy?.confirm}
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
  const [pending, startTransition] = useTransition();
  const [confirmAction, setConfirmAction] = useState<
    'unpublished' | 'archived' | null
  >(null);

  // React <Activity> hygiene: close transient confirmation dialog on hide.
  useLayoutEffect(() => () => setConfirmAction(null), []);

  function runTransition(status: 'unpublished' | 'archived') {
    startTransition(async () => {
      const res = await transitionWeddingStatusAction({ weddingId, status });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(DANGER_COPY[status].success);
      }
      setConfirmAction(null);
    });
  }

  const baseDisabled = !isOwner || pending;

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
        <Button
          variant="outline"
          disabled={baseDisabled || weddingStatus !== 'published'}
          onClick={() => setConfirmAction('unpublished')}>
          Unpublish Wedding
        </Button>
        <Button
          variant="destructive"
          disabled={baseDisabled || weddingStatus === 'archived'}
          onClick={() => setConfirmAction('archived')}>
          Archive Wedding
        </Button>
        {!isOwner && (
          <span className="text-muted-foreground text-sm">Owner only</span>
        )}
      </CardContent>
      <DangerConfirmDialog
        confirmAction={confirmAction}
        pending={pending}
        onClose={() => setConfirmAction(null)}
        onConfirm={runTransition}
      />
    </Card>
  );
}
