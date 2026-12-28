import { useTransition, type ReactNode } from 'react';
import { ArrowLeft, Check, ExternalLink, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { Tooltip, TooltipTrigger, TooltipContent } from '@ui-sdk/react/tooltip';
import { Badge } from '@/components/ui/badge';
import { FieldSet } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { renameDesign } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/designs/actions';
import type { StudioModel } from '@/lib/designs/studio';
import { Publish } from './history';

function Rename({ studio }: { studio: StudioModel }) {
  const [pending, start] = useTransition();
  const { weddingId } = studio;
  if (!weddingId) return <strong className="truncate">{studio.name}</strong>;
  return (
    <form
      className="flex min-w-28 flex-1 items-center gap-1 sm:max-w-60"
      onSubmit={(e) => {
        e.preventDefault();
        const name = String(new FormData(e.currentTarget).get('name'));
        start(async () => {
          const error = await renameDesign(weddingId, studio.designId, name);
          if (error) toast.error(error);
          else toast.success('Design renamed');
        });
      }}>
      <Input
        key={studio.name}
        required
        maxLength={100}
        name="name"
        defaultValue={studio.name}
        aria-label="Design name"
      />
      <Button
        size="icon-sm"
        variant="ghost"
        type="submit"
        disabled={pending}
        aria-label="Save name">
        <Check />
      </Button>
    </form>
  );
}

export function Toolbar({
  busy = false,
  studio,
  href,
  selected,
  unsaved = false,
  canReplayMotion = false,
  onReplayMotion,
  history,
}: {
  studio: StudioModel;
  href: string;
  selected: string;
  unsaved?: boolean;
  canReplayMotion?: boolean;
  onReplayMotion?: () => void;
  history: ReactNode;
  busy?: boolean;
}) {
  const version =
    studio.versions.find((v) => v.id === selected) ?? studio.working;
  const fullPreviewLabel = `Open Full Preview (v${version.version_number}${unsaved ? ' · saved' : ''})`;
  return (
    <header className="flex flex-wrap items-center gap-2 border-b px-2 py-1 lg:gap-4 lg:px-5 lg:py-3">
      <h1 className="sr-only">AI Design Canvas</h1>
      <Button
        aria-label="Back to Designs"
        variant="ghost"
        size="icon-sm"
        render={
          <Link
            href={
              studio.weddingId
                ? '/dashboard/weddings/' + studio.weddingId + '/designs'
                : '/admin/studio-designs'
            }
          />
        }>
        <ArrowLeft />
      </Button>
      <Rename studio={studio} />
      {history}
      {unsaved && <Badge variant="secondary">Unsaved changes</Badge>}
      <div className="ml-auto flex flex-wrap items-center justify-center gap-2 lg:gap-4">
        {studio.credits !== null ? (
          <Tooltip>
            <TooltipTrigger className="bg-muted rounded-full p-2 text-xs">
              Starter: {studio.starter} • Wallet: {studio.wallet}
            </TooltipTrigger>
            <TooltipContent className="bg-popover text-popover-foreground max-w-64 border p-3 text-sm shadow-sm">
              Once starter AI Credits run out, you spend your own wallet AI
              Credits.
            </TooltipContent>
          </Tooltip>
        ) : (
          <span>Studio · 0 AI Credits</span>
        )}
        <Button
          size="sm"
          variant="outline"
          type="button"
          disabled={!canReplayMotion}
          onClick={onReplayMotion}>
          <RotateCcw data-icon="inline-start" />
          Replay motion
        </Button>
        <Button
          size="icon-sm"
          variant="outline"
          aria-label={fullPreviewLabel}
          title={fullPreviewLabel}
          render={<a target="_blank" rel="noopener noreferrer" href={href} />}>
          <ExternalLink />
        </Button>
        <FieldSet disabled={busy}>
          <Publish studio={studio} version={version} />
        </FieldSet>
      </div>
    </header>
  );
}
