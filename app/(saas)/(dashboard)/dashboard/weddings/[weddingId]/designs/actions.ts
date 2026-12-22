'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { getWedding, requireUser } from '@/lib/auth/session';
import {
  cacheTags,
  invalidateImmediate,
  invalidateSWR,
  type CacheTag,
} from '@/lib/cache/tags';
import { sanitizeDesign } from '@/lib/designs/sanitize';
import { starterCss } from '@/lib/designs/starter';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const failures = new Map([
  ['23514', 'You can have up to 10 Designs. Delete a draft to make room.'],
  [
    '23503',
    'This Design is in use. Publish another Design before deleting it.',
  ],
]);
function finish(error: { code: string } | null) {
  if (error)
    return (
      failures.get(error.code) ??
      'Could not change the Design. Refresh and try again.'
    );
  refresh();
  return null;
}

export async function createDesign(weddingId: string) {
  await getWedding(weddingId);
  const user = await requireUser();
  const result = sanitizeDesign({ cssOverrides: starterCss });
  if (!result.ok) return result.message;
  const { error } = await createSupabaseAdminClient().rpc(
    'create_starter_design',
    {
      p_wedding_id: weddingId,
      p_actor_id: user.id,
      p_raw_css: starterCss,
      p_tokens: result.tokens,
      p_fonts: result.googleFonts,
      p_sanitized_css: result.sanitizedCss,
      p_sanitizer_version: result.sanitizerVersion,
    },
  );
  return finish(error);
}

async function changeDesign(
  weddingId: string,
  designId: string,
  name?: string,
) {
  const actor = await requireUser();
  if (!name || actor.app_metadata.is_saas_admin !== true)
    await getWedding(weddingId);

  const db = await createSupabaseServerClient();
  const designs = db.from('designs');
  const mutation = name ? designs.update({ name }) : designs.delete();
  const { data, error } = await mutation
    .eq('wedding_id', weddingId)
    .eq('id', designId)
    .eq('kind', 'community')
    .select('id,showcase_in_gallery,tier')
    .single();
  if (data) {
    invalidateImmediate(cacheTags.galleryDesign(designId));
    if (data.tier === 'open' || data.showcase_in_gallery) {
      invalidateSWR(cacheTags.gallery());
    }
  }
  return finish(error);
}

export async function renameDesign(
  weddingId: string,
  designId: string,
  name: string,
) {
  const parsed = z.string().trim().min(1).max(100).safeParse(name);
  if (!parsed.success) return 'Enter a name between 1 and 100 characters.';
  return changeDesign(weddingId, designId, parsed.data);
}

export async function deleteDesign(weddingId: string, designId: string) {
  return changeDesign(weddingId, designId);
}

const tierSchema = z.enum(['open', 'exclusive']);

function invalidateDesignVisibility(
  designId: string,
  versionIds: (string | null | undefined)[],
) {
  const uniqueVersions = Array.from(
    new Set(versionIds.filter((id): id is string => Boolean(id))),
  );
  const tags: CacheTag[] = [
    cacheTags.galleryDesign(designId),
    ...uniqueVersions.map(cacheTags.designVersion),
  ];
  invalidateImmediate(tags);
  invalidateSWR(cacheTags.gallery());
}

const LIVE_UNPAID_EXCLUSIVE_ERROR =
  'Unpublish your Wedding first before switching your live Design to Exclusive, or pay the Exclusive upgrade in Billing & Features.';

async function isBlockedLiveExclusiveSwitch(
  db: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  wedding: { status: string; published_design_version_id: string | null },
  design: { id: string; exclusive_billing_status: string },
  tier: 'open' | 'exclusive',
): Promise<boolean> {
  if (
    tier !== 'exclusive' ||
    design.exclusive_billing_status === 'paid' ||
    wedding.status !== 'published' ||
    !wedding.published_design_version_id
  ) {
    return false;
  }
  const { data } = await db
    .from('design_versions')
    .select('design_id')
    .eq('id', wedding.published_design_version_id)
    .maybeSingle();
  return data?.design_id === design.id;
}

function planTierUpdate(tier: 'open' | 'exclusive', billingStatus: string) {
  if (tier === 'open') {
    return {
      payload: { tier: 'open' as const, showcase_in_gallery: false },
      useAdmin: false,
    };
  }
  if (billingStatus === 'none') {
    return {
      payload: {
        tier: 'exclusive' as const,
        exclusive_billing_status: 'unpaid' as const,
      },
      useAdmin: true,
    };
  }
  return { payload: { tier: 'exclusive' as const }, useAdmin: false };
}

export async function updateDesignTier(
  weddingId: string,
  designId: string,
  nextTier: 'open' | 'exclusive',
) {
  const parsedTier = tierSchema.safeParse(nextTier);
  if (!parsedTier.success) return 'Invalid Design tier.';

  const { wedding, role } = await getWedding(weddingId);
  if (role !== 'owner') return 'Owner only';

  const db = await createSupabaseServerClient();
  const { data: current, error: loadError } = await db
    .from('designs')
    .select('id,tier,exclusive_billing_status,current_version_id')
    .eq('wedding_id', weddingId)
    .eq('id', designId)
    .eq('kind', 'community')
    .maybeSingle();

  if (loadError || !current) return 'Design not found.';

  const tier = parsedTier.data;
  if (await isBlockedLiveExclusiveSwitch(db, wedding, current, tier)) {
    return LIVE_UNPAID_EXCLUSIVE_ERROR;
  }

  const { payload, useAdmin } = planTierUpdate(
    tier,
    current.exclusive_billing_status,
  );
  const writer = useAdmin ? createSupabaseAdminClient() : db;
  const { error } = await writer
    .from('designs')
    .update(payload)
    .eq('wedding_id', weddingId)
    .eq('id', designId)
    .eq('kind', 'community')
    .select('id')
    .single();

  if (error) return finish(error);

  invalidateDesignVisibility(designId, [
    current.current_version_id,
    wedding.published_design_version_id,
  ]);
  refresh();
  return null;
}

export async function updateDesignShowcase(
  weddingId: string,
  designId: string,
  showcase: boolean,
) {
  const { wedding, role } = await getWedding(weddingId);
  if (role !== 'owner') return 'Owner only';

  const db = await createSupabaseServerClient();
  const { data, error } = await db
    .from('designs')
    .update({ showcase_in_gallery: showcase })
    .eq('wedding_id', weddingId)
    .eq('id', designId)
    .eq('kind', 'community')
    .eq('tier', 'exclusive')
    .select('id,current_version_id')
    .single();

  if (error) return finish(error);

  invalidateDesignVisibility(designId, [
    data.current_version_id,
    wedding.published_design_version_id,
  ]);
  refresh();
  return null;
}
