'use client';

import { useLayoutEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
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
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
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

function getReadinessActionLabel(isPublished: boolean, pending: boolean) {
  if (pending) return 'Updating...';
  return isPublished ? 'Unpublish' : 'Publish Live';
}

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
      <ul className="divide-y border-y">
        {sections.blockers.map((blocker) => (
          <li
            key={blocker.code}
            className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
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
            className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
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
      <ul className="divide-y border-y">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
            <span>{item.label}</span>
            {item.done ? (
              <Badge variant="secondary">Done</Badge>
            ) : (
              <div className="flex items-center gap-2">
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

function PublishedCompletedChecks({
  completedItems,
  open,
  onOpenChange,
}: {
  completedItems: Array<{ id: string; label: string }>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!completedItems.length) return null;
  return (
    <Collapsible open={open} onOpenChange={onOpenChange}>
      <CollapsibleTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full justify-between px-2"
          />
        }>
        <span>Completed checks ({completedItems.length})</span>
        <ChevronDown
          data-icon="inline-end"
          aria-hidden="true"
          className={
            open
              ? 'rotate-180 transition-transform motion-reduce:transition-none'
              : 'transition-transform motion-reduce:transition-none'
          }
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="mt-2 divide-y border-y">
          {completedItems.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-2 py-2.5 text-sm">
              <span>{item.label}</span>
              <Badge variant="secondary">Ready</Badge>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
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
  const [completedOpen, setCompletedOpen] = useState(false);
  const isPublished = weddingStatus === 'published';

  // React <Activity> hygiene: collapse completed checks on hide.
  useLayoutEffect(() => () => setCompletedOpen(false), []);

  const sections = buildReadinessSections({
    weddingId,
    readiness,
    optionalSetup,
  });

  const completedItems = [
    ...sections.completedRequired,
    ...sections.optionalSetup
      .filter((item) => item.done)
      .map((item) => ({ id: item.id, label: item.label })),
  ];
  const pendingOptional = sections.optionalSetup.filter((item) => !item.done);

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
        {isPublished ? (
          <>
            <OptionalSetupList items={pendingOptional} />
            <PublishedCompletedChecks
              completedItems={completedItems}
              open={completedOpen}
              onOpenChange={setCompletedOpen}
            />
          </>
        ) : (
          <>
            <RequiredChecksList sections={sections} />
            <OptionalSetupList items={sections.optionalSetup} />
          </>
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
