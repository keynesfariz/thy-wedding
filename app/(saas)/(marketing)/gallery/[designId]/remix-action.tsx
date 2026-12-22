import { io } from 'next/cache';
import Link from 'next/link';
import { Lock, Sparkles } from 'lucide-react';
import {
  RemixPickerDialog,
  type RemixTargetWedding,
} from '@/components/gallery/remix-picker-dialog';
import { Button } from '@/components/ui/button';
import { formatIdr } from '@/lib/billing/idr';
import type { GalleryDesignDetail } from '@/lib/gallery/data';
import {
  buildGalleryRemixLoginUrl,
  isRemixTriggerParam,
} from '@/lib/gallery/remix';
import { getOptionalSupabasePublicEnv } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

type SearchParamsInput = Promise<{
  remix?: string | string[];
  action?: string | string[];
}>;

function formatWeddingLabel(partners: unknown, slug: string): string {
  if (!partners || typeof partners !== 'object') return slug;
  const record = partners as Record<string, unknown>;
  const names = [record.partner_a_name, record.partner_b_name]
    .filter((value): value is string => typeof value === 'string')
    .map((value) => value.trim())
    .filter(Boolean);
  return names.length > 0 ? names.join(' & ') : slug;
}

async function countCommunityDesigns(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  weddingIds: string[],
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (weddingIds.length === 0) return counts;
  const { data: designs } = await supabase
    .from('designs')
    .select('wedding_id')
    .in('wedding_id', weddingIds)
    .eq('kind', 'community')
    .not('wedding_id', 'is', null)
    .throwOnError();
  for (const { wedding_id } of designs) {
    const id = wedding_id as string;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

async function loadTargetWeddings(
  userId: string,
): Promise<RemixTargetWedding[]> {
  const supabase = await createSupabaseServerClient();
  const { data: memberships } = await supabase
    .from('wedding_collaborators')
    .select('wedding_id,role,weddings(id,slug,partners)')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .throwOnError();

  const counts = await countCommunityDesigns(
    supabase,
    memberships.map((item) => item.wedding_id),
  );

  return memberships.flatMap((membership) => {
    const wedding = membership.weddings;
    if (!wedding) return [];
    const designCount = counts.get(wedding.id) ?? 0;
    return [
      {
        id: wedding.id,
        slug: wedding.slug,
        label: formatWeddingLabel(wedding.partners, wedding.slug),
        role: membership.role === 'owner' ? 'owner' : 'editor',
        designCount,
        isFull: designCount >= 10,
      },
    ];
  });
}

function LockedAction() {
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

function SignedOutRemixAction({ design }: { design: GalleryDesignDetail }) {
  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <Button
        size="sm"
        render={<Link href={buildGalleryRemixLoginUrl(design.designId)} />}>
        <Sparkles data-icon="inline-start" />
        Remix This Design
      </Button>
      {design.kind === 'studio' && design.studioPriceIdr > 0 && (
        <span className="text-muted-foreground text-xs">
          Free to customize in draft — unlock {formatIdr(design.studioPriceIdr)}{' '}
          before publishing
        </span>
      )}
    </div>
  );
}

export async function GalleryRemixAction({
  design,
  searchParams,
}: {
  design: GalleryDesignDetail;
  searchParams: SearchParamsInput;
}) {
  if (!design.canRemix) return <LockedAction />;
  if (!getOptionalSupabasePublicEnv()) {
    return <SignedOutRemixAction design={design} />;
  }

  await io();
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return <SignedOutRemixAction design={design} />;

  const [weddings, resolvedParams] = await Promise.all([
    loadTargetWeddings(user.id),
    searchParams,
  ]);

  return (
    <RemixPickerDialog
      design={design}
      weddings={weddings}
      autoOpen={isRemixTriggerParam(resolvedParams)}
    />
  );
}
