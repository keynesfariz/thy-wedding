'use server';
import { invalidateStudio } from '@/lib/designs/studio-tags';
import { refresh } from 'next/cache';
import { getMemberships, requireUser } from '@/lib/auth/session';
import {
  cacheTags,
  invalidateImmediate,
  invalidateSWR,
} from '@/lib/cache/tags';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { z } from 'zod';

const ids = z.strictObject({
  weddingId: z.uuid().nullable(),
  designId: z.uuid(),
  versionId: z.uuid(),
});
type Target = z.infer<typeof ids>;

export async function switchVersion(target: Target) {
  const user = await requireUser();
  const failed = 'Could not switch working version.';
  const parsed = ids.safeParse(target);
  if (!parsed.success) return failed;
  const { weddingId, designId, versionId } = parsed.data;
  if (!weddingId && user.app_metadata.is_saas_admin !== true) return failed;
  const db = await createSupabaseServerClient();
  const query = db
    .from('designs')
    .update({ current_version_id: versionId })
    .eq('id', designId);
  const { data, error } = await (
    weddingId ? query.eq('wedding_id', weddingId) : query.is('wedding_id', null)
  )
    .select(
      'studio_published,design_versions!design_versions_design_id_fkey(id)',
    )
    .single();
  if (error) return failed;
  if (!weddingId && data.studio_published)
    invalidateStudio(
      designId,
      data.design_versions.map((v) => v.id),
      invalidateImmediate,
    );
  refresh();
  return null;
}

export async function publishVersion(target: Target) {
  const actor = await requireUser();
  const parsed = ids.safeParse(target);
  if (!parsed.success || !parsed.data.weddingId) return 'Owner only';
  const { weddingId, designId, versionId } = parsed.data;
  const owner = (await getMemberships()).some(
    (m) => m.wedding_id === weddingId && m.role === 'owner',
  );
  if (!owner) return 'Owner only';
  const failed = 'Could not publish this Design Version.';
  const { data, error } = await createSupabaseAdminClient()
    .rpc('publish_design_version', {
      p_wedding_id: weddingId,
      p_design_id: designId,
      p_version_id: versionId,
      p_actor_id: actor.id,
    })
    .single();
  if (error)
    return [
      'Pay to Publish',
      'Pay Exclusive Design Upgrade',
      'Unlock Studio Design',
      'Owner only',
    ].includes(error.message)
      ? error.message
      : failed;
  const { data: designRow } = await createSupabaseAdminClient()
    .from('designs')
    .select('parent_design_id')
    .eq('id', designId)
    .maybeSingle();
  const listings = [
    data.old_listing,
    data.new_listing,
    designRow?.parent_design_id ?? null,
  ].filter((id): id is string => Boolean(id));
  invalidateImmediate([
    cacheTags.wedding(weddingId),
    cacheTags.weddingSlug(data.wedding_slug),
    ...[versionId, data.replaced].filter(Boolean).map(cacheTags.designVersion),
    ...listings.map(cacheTags.galleryDesign),
  ]);
  if (listings.length) invalidateSWR(cacheTags.gallery());
  return null;
}

export async function previewVersion(target: Target) {
  const user = await requireUser();
  const parsed = ids.safeParse(target);
  if (!parsed.success) return null;
  const { weddingId, designId, versionId } = parsed.data;
  if (!weddingId && user.app_metadata.is_saas_admin !== true) return null;
  const db = await createSupabaseServerClient();
  const { data } = await db
    .from('design_versions')
    .select(
      'id,version_number,sanitized_css,google_fonts_json,designs!design_versions_design_id_fkey!inner(wedding_id)',
    )
    .eq('design_id', designId)
    .eq('id', versionId)
    .maybeSingle();
  if (data?.designs?.wedding_id !== weddingId) return null;
  return {
    id: data.id,
    version_number: data.version_number,
    sanitizedCss: data.sanitized_css,
    googleFonts: z.array(z.string()).catch([]).parse(data.google_fonts_json),
  };
}
