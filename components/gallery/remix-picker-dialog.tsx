'use client';

import { useLayoutEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { Plus, Sparkles } from 'lucide-react';
import { remixDesignAction } from '@/app/(saas)/(marketing)/gallery/[designId]/actions';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { formatIdr } from '@/lib/billing/idr';
import type { GalleryDesignDetail } from '@/lib/gallery/data';
import { buildNewWeddingRemixUrl } from '@/lib/gallery/remix';

export type RemixTargetWedding = {
  id: string;
  slug: string;
  label: string;
  role: 'owner' | 'editor';
  designCount: number;
  isFull: boolean;
};

function WeddingOptionList({
  weddings,
  pending,
  selectedId,
  onSelect,
}: {
  weddings: RemixTargetWedding[];
  pending: boolean;
  selectedId: string | null;
  onSelect: (weddingId: string) => void;
}) {
  if (weddings.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        You don’t have any Weddings yet. Create a new Wedding with this Design
        pre-selected.
      </p>
    );
  }

  return (
    <div className="flex max-h-72 flex-col gap-2 overflow-y-auto">
      {weddings.map((wedding) => {
        const busy = pending && selectedId === wedding.id;
        return (
          <Button
            key={wedding.id}
            type="button"
            variant="outline"
            disabled={wedding.isFull || pending}
            onClick={() => onSelect(wedding.id)}
            className="h-auto w-full justify-between gap-3 p-3 text-left font-normal tracking-normal normal-case">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-sm font-medium">
                {busy ? 'Remixing…' : wedding.label}
              </span>
              <span className="text-muted-foreground truncate text-xs">
                /{wedding.slug}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Badge variant="outline">
                {wedding.role === 'owner' ? 'Owner' : 'Editor'}
              </Badge>
              <Badge
                variant={wedding.isFull ? 'destructive' : 'secondary'}
                className="tabular-nums">
                {wedding.designCount} / 10 Designs
              </Badge>
            </div>
          </Button>
        );
      })}
    </div>
  );
}

export function RemixPickerDialog({
  design,
  weddings,
  autoOpen,
}: {
  design: GalleryDesignDetail;
  weddings: RemixTargetWedding[];
  autoOpen: boolean;
}) {
  const [open, setOpen] = useState(autoOpen);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const mounted = useRef(false);

  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      queueMicrotask(() => {
        if (!mounted.current) setOpen(false);
      });
    };
  }, []);

  const paidStudio = design.kind === 'studio' && design.studioPriceIdr > 0;

  function handleSelect(targetWeddingId: string) {
    setError(null);
    setSelectedId(targetWeddingId);
    startTransition(async () => {
      const result = await remixDesignAction({
        sourceDesignId: design.designId,
        targetWeddingId,
      });
      if (result?.error) {
        setError(result.error);
        setSelectedId(null);
      }
    });
  }

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={<Button size="sm" />}>
          <Sparkles data-icon="inline-start" />
          Remix This Design
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Choose Target Wedding</DialogTitle>
            <DialogDescription>
              Remix {design.name} for 0 AI Credits. Copies only sanitized
              styling — zero source prompts or photos.
            </DialogDescription>
          </DialogHeader>

          {paidStudio && (
            <Alert>
              <AlertDescription>
                Free to customize in draft — unlock{' '}
                {formatIdr(design.studioPriceIdr)} before publishing.
              </AlertDescription>
            </Alert>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <WeddingOptionList
            weddings={weddings}
            pending={pending}
            selectedId={selectedId}
            onSelect={handleSelect}
          />

          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              disabled={pending}
              render={<Link href={buildNewWeddingRemixUrl(design.designId)} />}>
              <Plus data-icon="inline-start" />+ New Wedding with this Design
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {paidStudio && (
        <span className="text-muted-foreground text-xs">
          Free to customize in draft — unlock {formatIdr(design.studioPriceIdr)}{' '}
          before publishing
        </span>
      )}
    </div>
  );
}
