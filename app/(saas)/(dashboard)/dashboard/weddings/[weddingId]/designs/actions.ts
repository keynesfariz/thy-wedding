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

const PUBLISHED_DESIGN_DELETE_ERROR =
  'This Design is selected for publishing. Publish another Design before deleting it.';

const failures = new Map([
  [
    '23514',
    'You reached the 10-Design limit. Delete an unused Design to make room.',
  ],
  ['23503', PUBLISHED_DESIGN_DELETE_ERROR],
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

async function isSelectedPublishedDesign(
  db: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  publishedVersionId: string | null,
  designId: string,
): Promise<boolean> {
  if (!publishedVersionId) return false;
  const { data } = await db
    .from('design_versions')
    .select('design_id')
    .eq('id', publishedVersionId)
    .maybeSingle();
  return data?.design_id === designId;
}

function invalidateChangedDesign(
  designId: string,
  data: { tier: string; showcase_in_gallery: boolean } | null,
) {
  if (!data) return;
  invalidateImmediate(cacheTags.galleryDesign(designId));
  if (data.tier === 'open' || data.showcase_in_gallery) {
    invalidateSWR(cacheTags.gallery());
  }
}

export async function renameDesign(
  weddingId: string,
  designId: string,
  name: string,
) {
  const parsed = z.string().trim().min(1).max(100).safeParse(name);
  if (!parsed.success) return 'Enter a name between 1 and 100 characters.';
  if (!z.uuid().safeParse(designId).success) return 'Design not found.';

  const actor = await requireUser();
  if (actor.app_metadata.is_saas_admin !== true) await getWedding(weddingId);

  const db = await createSupabaseServerClient();
  const { data, error } = await db
    .from('designs')
    .update({ name: parsed.data })
    .eq('wedding_id', weddingId)
    .eq('id', designId)
    .eq('kind', 'community')
    .select('id,showcase_in_gallery,tier')
    .single();
  invalidateChangedDesign(designId, data);
  return finish(error);
}

export async function deleteDesign(weddingId: string, designId: string) {
  if (!z.uuid().safeParse(designId).success) return 'Design not found.';

  await requireUser();
  const { wedding } = await getWedding(weddingId);

  const db = await createSupabaseServerClient();
  const isProtected = await isSelectedPublishedDesign(
    db,
    wedding.published_design_version_id,
    designId,
  );
  if (isProtected) return PUBLISHED_DESIGN_DELETE_ERROR;

  const { data, error } = await db
    .from('designs')
    .delete()
    .eq('wedding_id', weddingId)
    .eq('id', designId)
    .eq('kind', 'community')
    .select('id,showcase_in_gallery,tier')
    .single();
  invalidateChangedDesign(designId, data);
  return finish(error);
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
    wedding.status !== 'published'
  ) {
    return false;
  }
  return isSelectedPublishedDesign(
    db,
    wedding.published_design_version_id,
    design.id,
  );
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
