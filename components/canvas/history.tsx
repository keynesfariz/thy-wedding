import { useTransition } from 'react';
import Link from 'next/link';
import { publishStudioVersionAction } from '@/app/(saas)/(admin)/admin/studio-designs/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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

export function History({
  studio,
  select,
  preview,
  pending,
}: {
  studio: StudioModel;
  select: (id: string) => void;
  preview: (id: string) => void;
  pending: boolean;
}) {
  const numbers = new Map(studio.versions.map((v) => [v.id, v.version_number]));
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-sm">
        Preview or switch for 0 AI Credits. Your next save branches from the
        working version.
      </p>
      <ol className="divide-y">
        {studio.versions.map((version) => {
          const number = 'v' + version.version_number;
          const working = version.id === studio.working.id;
          const parent =
            version.parent_version_id && numbers.get(version.parent_version_id);
          return (
            <li key={version.id} className="flex flex-col gap-2 py-4">
              <div className="flex flex-wrap items-center gap-3">
                <strong>{number}</strong>
                <Badge variant="secondary">{version.source}</Badge>
                {working && <Badge>Working</Badge>}
                {studio.published === version.id && <Badge>Published</Badge>}
              </div>
              <p className="text-sm wrap-anywhere">
                {version.summary ||
                  (version.source === 'manual'
                    ? 'Manual customization'
                    : 'Initial Design')}
              </p>
              {parent && (
                <p className="text-muted-foreground text-xs">
                  Branched from v{parent}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={'Preview ' + number}
                  disabled={pending}
                  onClick={() => preview(version.id)}>
                  Preview
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={'Switch to ' + number}
                  disabled={working || pending}
                  onClick={() => select(version.id)}>
                  Switch working version
                </Button>
                <Publish studio={studio} version={version} history />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
