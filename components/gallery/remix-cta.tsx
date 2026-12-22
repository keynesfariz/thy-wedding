import Link from 'next/link';
import { Lock, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { GalleryDesignDetail } from '@/lib/gallery/data';
import { formatPaidStudioUnlockNote } from '@/lib/gallery/format';
import { buildGalleryRemixLoginUrl } from '@/lib/gallery/remix';

export function PaidStudioUnlockHint({
  design,
}: {
  design: Pick<GalleryDesignDetail, 'kind' | 'studioPriceIdr'>;
}) {
  if (design.kind !== 'studio' || design.studioPriceIdr <= 0) return null;
  return (
    <span className="text-muted-foreground text-xs">
      {formatPaidStudioUnlockNote(design.studioPriceIdr)}
    </span>
  );
}

export function LockedRemixCta() {
  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <Button size="sm" variant="outline" disabled>
        <Lock data-icon="inline-start" />
        Remix This Design
      </Button>
      <span className="text-muted-foreground text-xs">
        Exclusive design — inspiration preview only
      </span>
    </div>
  );
}

export function SignedOutRemixCta({ design }: { design: GalleryDesignDetail }) {
  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <Button
        size="sm"
        render={<Link href={buildGalleryRemixLoginUrl(design.designId)} />}>
        <Sparkles data-icon="inline-start" />
        Remix This Design
      </Button>
      <PaidStudioUnlockHint design={design} />
    </div>
  );
}

export function DefaultRemixCta({ design }: { design: GalleryDesignDetail }) {
  if (!design.canRemix) return <LockedRemixCta />;
  return <SignedOutRemixCta design={design} />;
}
