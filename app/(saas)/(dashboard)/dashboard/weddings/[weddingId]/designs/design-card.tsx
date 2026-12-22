'use client';
import Link from 'next/link';
import {
  useLayoutEffect,
  useActionState,
  useState,
  useTransition,
} from 'react';
import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle';
import { Copy, ExternalLink, GitFork } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FieldGroup, Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogHeader,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { toast } from '@/components/ui/toast';
import { formatRemixCount } from '@/lib/gallery/format';
import {
  createDesign,
  renameDesign,
  deleteDesign,
  updateDesignTier,
  updateDesignShowcase,
} from './actions';

const toggleClass =
  'flex h-8 items-center justify-center px-3 text-xs font-medium tracking-wider uppercase hover:bg-muted data-pressed:bg-secondary data-pressed:text-secondary-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';

function useDesignAction() {
  const [pending, start] = useTransition();
  function run(action: () => Promise<string | null>, done?: () => void) {
    start(async () => {
      const error = await action();
      if (error) toast.error(error);
      else done?.();
    });
  }
  return { pending, run };
}

export function NewDesign({
  weddingId,
  full,
}: {
  weddingId: string;
  full: boolean;
}) {
  const [error, action, pending] = useActionState(
    createDesign.bind(null, weddingId),
    null,
  );
  return (
    <form action={action}>
      <Button type="submit" size="sm" disabled={pending || full}>
        {pending ? 'Creating…' : 'New Design from Scratch'}
      </Button>
      {error && (
        <p role="alert" className="text-destructive mt-2 text-sm">
          {error}
        </p>
      )}
    </form>
  );
}

type VisibilityProps = {
  id: string;
  weddingId: string;
  isOwner: boolean;
  tier: 'open' | 'exclusive';
  exclusiveBillingStatus: string;
  showcaseInGallery: boolean;
  pending: boolean;
  onTierChange: (tier: 'open' | 'exclusive') => void;
  onShowcaseChange: (showcase: boolean) => void;
};

function DesignVisibilityControls({
  id,
  weddingId,
  isOwner,
  tier,
  exclusiveBillingStatus,
  showcaseInGallery,
  pending,
  onTierChange,
  onShowcaseChange,
}: VisibilityProps) {
  const locked = !isOwner || pending;
  const showcaseId = `showcase-${id}`;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium tracking-wider uppercase">
            Shared Gallery
          </span>
          {!isOwner && <Badge variant="outline">Owner only</Badge>}
        </div>
        <ToggleGroup
          className="border-border flex border"
          aria-label="Design visibility tier"
          value={[tier]}
          deselectable={false}
          disabled={locked}
          onValueChange={([value]) => {
            if (value === 'open' || value === 'exclusive') {
              onTierChange(value);
            }
          }}>
          <Toggle value="open" disabled={locked} className={toggleClass}>
            Open
          </Toggle>
          <Toggle value="exclusive" disabled={locked} className={toggleClass}>
            Exclusive
          </Toggle>
        </ToggleGroup>
      </div>

      {tier === 'exclusive' && (
        <div className="flex flex-col gap-2">
          {exclusiveBillingStatus === 'paid' ? (
            <p className="text-muted-foreground text-xs">
              Exclusive upgrade paid. Remixing is permanently disabled.
            </p>
          ) : (
            <p className="text-muted-foreground text-xs">
              Exclusive requires the one-time upgrade before publishing.{' '}
              <Link
                href={`/dashboard/weddings/${weddingId}/billing`}
                className="text-foreground underline underline-offset-3">
                Billing &amp; Features
              </Link>
            </p>
          )}
          <div className="flex items-center justify-between gap-3">
            <label
              htmlFor={showcaseId}
              className="flex flex-col gap-0.5 text-xs">
              <span className="font-medium">Showcase your design</span>
              <span className="text-muted-foreground">
                List in Shared Gallery as non-remixable inspiration.
              </span>
            </label>
            <Switch
              id={showcaseId}
              checked={showcaseInGallery}
              disabled={locked}
              onCheckedChange={(checked) => onShowcaseChange(Boolean(checked))}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function DesignPreviewActions({ designId }: { designId: string }) {
  const previewPath = `/gallery/${designId}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}${previewPath}`,
      );
      toast.success('Anonymized preview link copied.');
    } catch {
      toast.error('Could not copy preview link.');
    }
  }

  return (
    <>
      <Button size="sm" variant="outline" render={<Link href={previewPath} />}>
        <ExternalLink data-icon="inline-start" />
        Anonymized Preview
      </Button>
      <Button size="sm" variant="ghost" onClick={handleCopy}>
        <Copy data-icon="inline-start" />
        Copy Link
      </Button>
    </>
  );
}

function DesignHeader({
  id,
  name,
  pending,
  onRename,
}: {
  id: string;
  name: string;
  pending: boolean;
  onRename: (value: string, done: () => void) => void;
}) {
  const [editing, setEditing] = useState(false);

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="min-w-0">
          <h2 className="wrap-anywhere">{name}</h2>
        </CardTitle>
        <Button
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => setEditing(true)}>
          Rename
        </Button>
      </div>
    );
  }

  return (
    <form
      action={(form) => {
        onRename(String(form.get('name')), () => setEditing(false));
      }}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor={id}>Design name</FieldLabel>
          <Input
            id={id}
            name="name"
            required
            maxLength={100}
            defaultValue={name}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pending}>
              Save
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </Field>
      </FieldGroup>
    </form>
  );
}

function DesignDeleteDialog({
  name,
  pending,
  onDelete,
}: {
  name: string;
  pending: boolean;
  onDelete: (done: () => void) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  useLayoutEffect(() => () => setConfirming(false), []);

  return (
    <AlertDialog open={confirming} onOpenChange={setConfirming}>
      <AlertDialogTrigger
        render={<Button size="sm" variant="destructive" disabled={pending} />}>
        Delete
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="wrap-anywhere">
            Delete {name}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            This permanently deletes the Design and all its versions.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={() => onDelete(() => setConfirming(false))}>
            Delete Design
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

type Props = {
  id: string;
  weddingId: string;
  name: string;
  working: string;
  published?: number;
  isLivePublished: boolean;
  isOwner: boolean;
  tier: 'open' | 'exclusive';
  exclusiveBillingStatus: string;
  showcaseInGallery: boolean;
  remixCount: number;
};

function DesignStatusBadges({
  working,
  published,
  tier,
  remixCount,
}: {
  working: string;
  published?: number;
  tier: 'open' | 'exclusive';
  remixCount: number;
}) {
  const remixLabel = formatRemixCount(remixCount);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="secondary">{working}</Badge>
      {published ? (
        <Badge>Published v{published}</Badge>
      ) : (
        <Badge variant="outline">Draft</Badge>
      )}
      <Badge variant="outline">
        {tier === 'exclusive' ? 'Exclusive' : 'Open'}
      </Badge>
      {remixCount > 0 && (
        <Badge variant="secondary" className="gap-1 tabular-nums">
          <GitFork aria-hidden />
          {remixLabel}
        </Badge>
      )}
    </div>
  );
}

export function DesignCard({
  id,
  weddingId,
  name,
  working,
  published,
  isLivePublished,
  isOwner,
  tier,
  exclusiveBillingStatus,
  showcaseInGallery,
  remixCount,
}: Props) {
  const { pending, run } = useDesignAction();

  return (
    <Card size="sm">
      <CardHeader>
        <DesignHeader
          id={id}
          name={name}
          pending={pending}
          onRename={(value, done) =>
            run(() => renameDesign(weddingId, id, value), done)
          }
        />
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <DesignStatusBadges
          working={working}
          published={published}
          tier={tier}
          remixCount={remixCount}
        />
        <Separator />
        <DesignVisibilityControls
          id={id}
          weddingId={weddingId}
          isOwner={isOwner}
          tier={tier}
          exclusiveBillingStatus={exclusiveBillingStatus}
          showcaseInGallery={showcaseInGallery}
          pending={pending}
          onTierChange={(nextTier) =>
            run(() => updateDesignTier(weddingId, id, nextTier))
          }
          onShowcaseChange={(showcase) =>
            run(() => updateDesignShowcase(weddingId, id, showcase))
          }
        />
      </CardContent>
      <CardFooter className="flex-wrap gap-2">
        <Button
          size="sm"
          render={
            <Link
              href={'/dashboard/weddings/' + weddingId + '/designs/' + id}
            />
          }>
          Open AI Design Canvas
        </Button>
        {isLivePublished && <DesignPreviewActions designId={id} />}
        {!published && (
          <DesignDeleteDialog
            name={name}
            pending={pending}
            onDelete={(done) => run(() => deleteDesign(weddingId, id), done)}
          />
        )}
      </CardFooter>
    </Card>
  );
}
