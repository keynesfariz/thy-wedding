'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from '@/components/ui/toast';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import type { DesignCardProps } from '@/lib/designs/card';
import { formatRemixCount } from '@/lib/gallery/format';
import {
  CloudCheck,
  Copy,
  ExternalLink,
  GitFork,
  Globe,
  HourglassCog,
  Lock,
  MoreHorizontal,
  Palette,
  Pencil,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useActionState, useState, useTransition } from 'react';
import {
  createDesign,
  deleteDesign,
  renameDesign,
  updateDesignShowcase,
  updateDesignTier,
} from './actions';
import {
  DeleteDesignDialog,
  GallerySettingsSheet,
  RenameDesignDialog,
} from './design-dialogs';
import { DesignThumbnail } from './design-thumbnail';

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
    <form action={action} className="w-full sm:w-auto">
      <Button
        type="submit"
        disabled={pending || full}
        className="w-full sm:w-auto">
        {pending ? 'Creating…' : 'New Design'}
      </Button>
      {error && (
        <p role="alert" className="text-destructive mt-2 text-sm">
          {error}
        </p>
      )}
    </form>
  );
}

function DesignVersionBadges({
  workingVersion,
  published,
  tier,
  remixCount,
}: {
  workingVersion: number | null;
  published?: number;
  tier: 'open' | 'exclusive';
  remixCount: number;
}) {
  const showWorkingSeparately =
    published === undefined || workingVersion !== published;
  const workingLabel =
    workingVersion !== null
      ? `Working v${workingVersion}`
      : 'No working version';
  const tierLabel = tier === 'exclusive' ? 'Exclusive' : 'Open';

  return (
    <div className="flex flex-nowrap items-center gap-1.5">
      {published !== undefined ? (
        <Tooltip>
          <TooltipTrigger
            render={
              <Badge aria-label={`Published V${published}`}>
                <CloudCheck aria-hidden="true" />
                <span className="sr-only">Published </span>V{published}
              </Badge>
            }
          />
          <TooltipContent>Published V{published}</TooltipContent>
        </Tooltip>
      ) : (
        <Badge variant="outline">Draft</Badge>
      )}
      {showWorkingSeparately && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Badge variant="secondary" aria-label={workingLabel}>
                <HourglassCog aria-hidden="true" />
                <span className="sr-only">{workingLabel}</span>
              </Badge>
            }
          />
          <TooltipContent>{workingLabel}</TooltipContent>
        </Tooltip>
      )}
      <Tooltip>
        <TooltipTrigger
          render={
            <Badge variant="outline" aria-label={tierLabel}>
              {tier === 'exclusive' ? (
                <Lock aria-hidden="true" />
              ) : (
                <Globe aria-hidden="true" />
              )}
              <span className="sr-only">{tierLabel}</span>
            </Badge>
          }
        />
        <TooltipContent>{tierLabel}</TooltipContent>
      </Tooltip>

      {remixCount > 0 && (
        <Badge variant="secondary" className="gap-1 tabular-nums">
          <GitFork aria-hidden="true" />
          {formatRemixCount(remixCount)}
        </Badge>
      )}
    </div>
  );
}

export function DesignCard({
  id,
  weddingId,
  name,
  workingVersion,
  published,
  thumbVersionId,
  isLivePublished,
  isOwner,
  tier,
  exclusiveBillingStatus,
  showcaseInGallery,
  remixCount,
}: DesignCardProps) {
  const { pending, run } = useDesignAction();
  const [renameOpen, setRenameOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const isPublishedProtected = published !== undefined;
  const previewPath = `/gallery/${id}`;

  async function handleCopyPreviewLink() {
    const fullUrl = `${window.location.origin}${previewPath}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      toast.success(
        'Anonymized preview link copied. Uses demo content, not your Wedding URL.',
      );
    } catch {
      toast.error(`Could not copy automatically. Preview link: ${previewPath}`);
    }
  }

  return (
    <>
      <Card size="sm" className="gap-0 overflow-hidden pt-0">
        <DesignThumbnail versionId={thumbVersionId} name={name} />
        <CardHeader className="flex items-center justify-between gap-2 pt-4 pb-3">
          <CardTitle className="min-w-0">
            <h2 className="line-clamp-1">{name}</h2>
          </CardTitle>
          <DesignVersionBadges
            workingVersion={workingVersion}
            published={published}
            tier={tier}
            remixCount={remixCount}
          />
        </CardHeader>
        <CardFooter className="border-border flex-wrap items-center gap-2 border-t pt-3">
          <Button
            size="sm"
            aria-label={`Open Canvas for ${name}`}
            render={
              <Link href={`/dashboard/weddings/${weddingId}/designs/${id}`} />
            }>
            <Palette data-icon="inline-start" aria-hidden="true" />
            Open Canvas
          </Button>
          {isLivePublished && (
            <Button
              size="sm"
              variant="outline"
              aria-label={`Preview anonymized ${name}`}
              render={<Link href={previewPath} />}>
              <ExternalLink data-icon="inline-start" aria-hidden="true" />
              Preview
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  size="sm"
                  variant="outline"
                  className="ml-auto"
                  aria-label={`More actions for ${name}`}
                  disabled={pending}
                />
              }>
              <MoreHorizontal aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuGroup>
                <DropdownMenuItem onSelect={() => setRenameOpen(true)}>
                  <Pencil aria-hidden="true" />
                  Rename
                </DropdownMenuItem>
                {isLivePublished && (
                  <DropdownMenuItem onSelect={handleCopyPreviewLink}>
                    <Copy aria-hidden="true" />
                    Copy preview link
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => setSettingsOpen(true)}>
                  <SlidersHorizontal aria-hidden="true" />
                  Gallery settings
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem
                  variant="destructive"
                  disabled={isPublishedProtected || pending}
                  onSelect={() => setDeleteOpen(true)}>
                  <Trash2 aria-hidden="true" />
                  {isPublishedProtected ? 'Delete (published)' : 'Delete'}
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </CardFooter>
      </Card>

      <RenameDesignDialog
        id={id}
        name={name}
        open={renameOpen}
        pending={pending}
        onOpenChange={setRenameOpen}
        onRename={(value, done) =>
          run(() => renameDesign(weddingId, id, value), done)
        }
      />

      <GallerySettingsSheet
        id={id}
        weddingId={weddingId}
        name={name}
        open={settingsOpen}
        isOwner={isOwner}
        isLivePublished={isLivePublished}
        tier={tier}
        exclusiveBillingStatus={exclusiveBillingStatus}
        showcaseInGallery={showcaseInGallery}
        pending={pending}
        onOpenChange={setSettingsOpen}
        onTierChange={(nextTier) =>
          run(() => updateDesignTier(weddingId, id, nextTier))
        }
        onShowcaseChange={(showcase) =>
          run(() => updateDesignShowcase(weddingId, id, showcase))
        }
      />

      {!isPublishedProtected && (
        <DeleteDesignDialog
          id={id}
          name={name}
          open={deleteOpen}
          pending={pending}
          onOpenChange={setDeleteOpen}
          onDelete={(done) => run(() => deleteDesign(weddingId, id), done)}
        />
      )}
    </>
  );
}
