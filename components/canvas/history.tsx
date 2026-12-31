import { useLayoutEffect, useState, useTransition } from 'react';
import { History as HistoryIcon } from 'lucide-react';
import Link from 'next/link';
import { publishStudioVersionAction } from '@/app/(saas)/(admin)/admin/studio-designs/actions';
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
import { FieldSet } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { toast } from '@/components/ui/toast';
import type { StudioModel } from '@/lib/designs/studio';
import { publishVersion } from './actions';

type Version = StudioModel['versions'][number];

const GATE_LABELS = {
  payment: 'Pay to Publish',
  exclusive: 'Pay Exclusive Upgrade',
  entitlement: 'Unlock Studio Design',
} as const;

function studioPublishCopy(
  versionNumber: number,
  isPublishedVersion: boolean,
  isUpdateGallery: boolean,
  history: boolean,
) {
  if (isPublishedVersion) {
    return {
      label: history ? 'Unpublish' : 'Unpublish Studio',
      ariaLabel: `Unpublish v${versionNumber}`,
      success: 'Studio Design unpublished',
    };
  }
  if (isUpdateGallery) {
    return {
      label: 'Update Gallery',
      ariaLabel: `Update Gallery to v${versionNumber}`,
      success: `Updated Shared Gallery to v${versionNumber}`,
    };
  }
  return {
    label: history ? 'Publish' : 'Publish Studio',
    ariaLabel: `Publish v${versionNumber}`,
    success: `Published Studio v${versionNumber}`,
  };
}

function StudioPublishControl({
  studio,
  version,
  history,
}: {
  studio: StudioModel;
  version: Version;
  history: boolean;
}) {
  const [pending, start] = useTransition();
  const isPublishedVersion = studio.published === version.id;
  const isUpdateGallery = Boolean(studio.published) && !isPublishedVersion;
  const nextPublished = !isPublishedVersion;
  const copy = studioPublishCopy(
    version.version_number,
    isPublishedVersion,
    isUpdateGallery,
    history,
  );

  return (
    <Button
      size="sm"
      variant={isPublishedVersion ? 'outline' : 'default'}
      disabled={pending}
      aria-label={copy.ariaLabel}
      onClick={() =>
        start(async () => {
          const result = await publishStudioVersionAction({
            designId: studio.designId,
            versionId: version.id,
            studioPublished: nextPublished,
          });
          if (!result.ok) {
            toast.error(result.error);
            return;
          }
          toast.success(copy.success);
        })
      }>
      {copy.label}
    </Button>
  );
}

export function Publish({
  studio,
  version,
  history = false,
}: {
  studio: StudioModel;
  version: Version;
  history?: boolean;
}) {
  const [pending, start] = useTransition();
  const { publishGate, weddingId, designId } = studio;
  if (!weddingId) {
    return (
      <StudioPublishControl
        studio={studio}
        version={version}
        history={history}
      />
    );
  }
  if (publishGate === 'owner')
    return (
      <Button size="sm" disabled>
        Owner only
      </Button>
    );
  if (publishGate) {
    return (
      <Button
        size="sm"
        render={
          <Link href={'/dashboard/weddings/' + weddingId + '/billing'} />
        }>
        {GATE_LABELS[publishGate]}
      </Button>
    );
  }
  return (
    <Button
      size="sm"
      disabled={pending}
      aria-label={
        history ? 'Publish v' + version.version_number : 'Publish Design'
      }
      data-agent-confirm="Publishes this version for Guests"
      onClick={() =>
        start(async () => {
          const error = await publishVersion({
            weddingId,
            designId,
            versionId: version.id,
          });
          if (error) toast.error(error);
          else toast.success('Published v' + version.version_number);
        })
      }>
      {history ? 'Publish' : 'Publish Design'}
    </Button>
  );
}

const timestampFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function formatCreatedAt(createdAt: string) {
  const parsed = new Date(createdAt);
  if (Number.isNaN(parsed.getTime())) return createdAt;
  return timestampFormatter.format(parsed);
}

function versionSummary(version: Version) {
  if (version.summary) return version.summary;
  return version.source === 'manual'
    ? 'Manual customization'
    : 'Initial Design';
}

function HistoryRow({
  studio,
  version,
  parent,
  pending,
  busy,
  select,
  preview,
}: {
  studio: StudioModel;
  version: Version;
  parent: number | undefined;
  pending: boolean;
  busy: boolean;
  select: (version: Version) => void;
  preview: (id: string) => void;
}) {
  const number = 'v' + version.version_number;
  const working = version.id === studio.working.id;
  const published = studio.published === version.id;

  return (
    <li className="flex flex-col gap-2 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <strong>{number}</strong>
        <Badge variant="secondary">{version.source}</Badge>
        {working && <Badge>Working</Badge>}
        {published && <Badge variant="outline">Published</Badge>}
        <time
          dateTime={version.created_at}
          className="text-muted-foreground ml-auto text-xs">
          {formatCreatedAt(version.created_at)}
        </time>
      </div>
      <p className="text-sm wrap-anywhere">{versionSummary(version)}</p>
      {parent && (
        <p className="text-muted-foreground text-xs">Branched from v{parent}</p>
      )}
      <FieldSet
        disabled={busy}
        className="flex-row flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          aria-label={'Preview ' + number}
          disabled={pending || busy}
          onClick={() => preview(version.id)}>
          Preview
        </Button>
        <Button
          variant="secondary"
          size="sm"
          aria-label={'Work on this version ' + number}
          disabled={working || pending || busy}
          onClick={() => select(version)}>
          Work on this version
        </Button>
        <Publish studio={studio} version={version} history />
      </FieldSet>
    </li>
  );
}

function DiscardVersionDialog({
  target,
  workingNumber,
  onCancel,
  onConfirm,
}: {
  target: Version | null;
  workingNumber: number;
  onCancel: () => void;
  onConfirm: (id: string) => void;
}) {
  return (
    <AlertDialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
          <AlertDialogDescription>
            {target
              ? `Switching to v${target.version_number} will discard your unsaved edits on v${workingNumber}.`
              : ''}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              if (!target) return;
              onConfirm(target.id);
            }}>
            {target ? `Discard and use v${target.version_number}` : 'Discard'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function History({
  studio,
  select,
  preview,
  pending,
  busy = false,
  unsaved = false,
}: {
  studio: StudioModel;
  select: (id: string) => void;
  preview: (id: string) => void;
  pending: boolean;
  busy?: boolean;
  unsaved?: boolean;
}) {
  const [confirmTarget, setConfirmTarget] = useState<Version | null>(null);
  useLayoutEffect(() => () => setConfirmTarget(null), []);
  const numbers = new Map(studio.versions.map((v) => [v.id, v.version_number]));

  function requestSelect(version: Version) {
    if (unsaved) {
      setConfirmTarget(version);
      return;
    }
    select(version.id);
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-sm">
        Preview or restore a saved version for 0 AI Credits. Your next save
        branches from the working version.
      </p>
      <ol className="divide-y">
        {studio.versions.map((version) => (
          <HistoryRow
            key={version.id}
            studio={studio}
            version={version}
            parent={
              version.parent_version_id
                ? numbers.get(version.parent_version_id)
                : undefined
            }
            pending={pending}
            busy={busy}
            select={requestSelect}
            preview={preview}
          />
        ))}
      </ol>
      <DiscardVersionDialog
        target={busy ? null : confirmTarget}
        workingNumber={studio.working.version_number}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={(id) => {
          setConfirmTarget(null);
          select(id);
        }}
      />
    </div>
  );
}

export function HistorySheet({
  studio,
  open,
  onOpenChange,
  select,
  preview,
  pending,
  busy = false,
  unsaved = false,
}: {
  studio: StudioModel;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  select: (id: string) => void;
  preview: (id: string) => void;
  pending: boolean;
  busy?: boolean;
  unsaved?: boolean;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger
        render={
          <Button
            size="sm"
            variant="outline"
            data-working-version={studio.working.id}
          />
        }>
        <HistoryIcon data-icon="inline-start" aria-hidden />
        History · v{studio.working.version_number}
      </SheetTrigger>
      <SheetContent
        side="right"
        className="data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle>Version History</SheetTitle>
          <SheetDescription>
            Compare, restore, or publish saved versions for this Design.
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          <History
            studio={studio}
            pending={pending}
            busy={busy}
            unsaved={unsaved}
            select={select}
            preview={preview}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
