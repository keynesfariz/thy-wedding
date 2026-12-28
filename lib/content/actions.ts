'use server';
import { revalidatePath } from 'next/cache';
import { getWedding } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { cacheTags, invalidateImmediate } from '@/lib/cache/tags';
import { mediaReferences, patch } from './patch';
import { verifyMedia } from './server';
import type { z } from 'zod';

type Patch = z.infer<typeof patch>;
type DB = Awaited<ReturnType<typeof createSupabaseServerClient>>;
type Feature = Extract<Patch, { feature: string }>;
async function saveFeature(db: DB, id: string, owner: boolean, input: Feature) {
  const { feature, ...fields } = input;
  const query = db
    .from('wedding_features')
    .update(fields)
    .eq('wedding_id', id)
    .eq('feature_key', feature);
  if ('enabled' in input) {
    if (!owner) query.eq('is_paid_feature', false);
    query.neq('billing_status', 'pending_verification');
  }
  return !!(await query.select('id').single()).data;
}

async function persist(db: DB, id: string, owner: boolean, input: Patch) {
  if ('faqs' in input)
    return !(
      await db.rpc('save_faqs', {
        p_wedding_id: id,
        p_rows: input.faqs,
        p_before: input.before,
      })
    ).error;
  if ('order' in input)
    return !(
      await db.rpc('reorder_home', { p_wedding_id: id, p_keys: input.order })
    ).error;
  if ('feature' in input) return saveFeature(db, id, owner, input);

  return !!(
    await db.from('weddings').update(input).eq('id', id).select('id').single()
  ).data;
}

function affectsFeatureVisibility(input: Patch): boolean {
  return (
    ('feature' in input && 'enabled' in input) ||
    'opening_cover_enabled' in input
  );
}

export async function saveContent(id: string, input: unknown) {
  const { wedding, role } = await getWedding(id);
  const result = patch.safeParse(input);
  if (!result.success)
    return (
      'Check ' +
      result.error.issues[0].path.join(' ') +
      ' and complete all required fields.'
    );
  const db = await createSupabaseServerClient();
  const checks = mediaReferences(result.data).map(([category, ids]) =>
    verifyMedia(db, id, category, ids),
  );
  if (!(await Promise.all(checks)).every(Boolean))
    return 'An image is unavailable. Refresh and select another.';
  if (!(await persist(db, id, role === 'owner', result.data)))
    return 'Unable to save. Refresh and check your permissions and images.';
  invalidateImmediate([
    cacheTags.wedding(id),
    cacheTags.weddingSlug(wedding.slug),
  ]);
  if (affectsFeatureVisibility(result.data)) {
    revalidatePath('/dashboard/weddings/' + id, 'layout');
  }
  return null;
}
