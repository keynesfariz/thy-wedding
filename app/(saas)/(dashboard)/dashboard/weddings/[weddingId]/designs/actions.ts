'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { getWedding, requireUser } from '@/lib/auth/session';
import {
  cacheTags,
  invalidateImmediate,
  invalidateSWR,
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
  if (data?.tier === 'open' || data?.showcase_in_gallery) {
    invalidateImmediate(cacheTags.galleryDesign(designId));
    invalidateSWR(cacheTags.gallery());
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
