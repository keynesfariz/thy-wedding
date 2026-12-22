import { io } from 'next/cache';
import {
  LockedRemixCta,
  SignedOutRemixCta,
} from '@/components/gallery/remix-cta';
import {
  RemixPickerDialog,
  type RemixTargetWedding,
} from '@/components/gallery/remix-picker-dialog';
import type { GalleryDesignDetail } from '@/lib/gallery/data';
import { isRemixTriggerParam } from '@/lib/gallery/remix';
import { formatCoupleNames } from '@/lib/guests/links';
import { getOptionalSupabasePublicEnv } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

type SearchParamsInput = Promise<{
  remix?: string | string[];
  action?: string | string[];
}>;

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
        label: formatCoupleNames(wedding.partners, wedding.slug),
        role: membership.role === 'owner' ? 'owner' : 'editor',
        designCount,
        isFull: designCount >= 10,
      },
    ];
  });
}

export async function GalleryRemixAction({
  design,
  searchParams,
}: {
  design: GalleryDesignDetail;
  searchParams: SearchParamsInput;
}) {
  if (!design.canRemix) return <LockedRemixCta />;
  if (!getOptionalSupabasePublicEnv()) {
    return <SignedOutRemixCta design={design} />;
  }

  await io();
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return <SignedOutRemixCta design={design} />;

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
