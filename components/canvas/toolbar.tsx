import { useState, useTransition, type ReactNode } from 'react';
import { ArrowLeft, Sparkles } from 'lucide-react';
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
  const [name, setName] = useState(studio.name);
  const { weddingId } = studio;
  if (!weddingId) return <strong className="truncate">{studio.name}</strong>;
  return (
    <form
      className="flex min-w-28 flex-1 items-center gap-1 sm:max-w-60"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim() || name === studio.name || pending) return;
        start(async () => {
          const error = await renameDesign(weddingId, studio.designId, name);
          if (error) toast.error(error);
          else toast.success('Design renamed');
        });
      }}>
      <Input
        className="hover:border-input focus-visible:bg-background bg-transparent dark:bg-transparent"
        required
        maxLength={100}
        name="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        readOnly={pending}
        aria-label="Design name"
      />
      {name !== studio.name && (
        <Button size="sm" type="submit" disabled={pending || !name.trim()}>
          Save
        </Button>
      )}
    </form>
  );
}

export function Toolbar({
  busy = false,
  studio,
  version,
  unsaved = false,
  history,
}: {
  studio: StudioModel;
  version: StudioModel['versions'][number];
  unsaved?: boolean;
  history: ReactNode;
  busy?: boolean;
}) {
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
      <Rename key={studio.name} studio={studio} />
      {unsaved && <Badge variant="secondary">Unsaved changes</Badge>}
      <div className="ml-auto flex flex-wrap items-center justify-center gap-2 lg:gap-4">
        {studio.credits !== null ? (
          <Tooltip>
            <TooltipTrigger className="bg-muted inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-xs">
              <Sparkles size={14} aria-hidden />
              {studio.credits} AI {studio.credits === 1 ? 'Credit' : 'Credits'}
            </TooltipTrigger>
            <TooltipContent className="bg-popover text-popover-foreground max-w-64 border p-3 text-sm shadow-sm">
              Starter: {studio.starter} • Wallet: {studio.wallet}. Once starter
              AI Credits run out, you spend your own wallet AI Credits.
            </TooltipContent>
          </Tooltip>
        ) : (
          <span>Studio · 0 AI Credits</span>
        )}
        {history}
        <FieldSet disabled={busy}>
          <Publish studio={studio} version={version} />
        </FieldSet>
      </div>
    </header>
  );
}
