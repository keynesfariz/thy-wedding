'use server';
import { getWedding } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { cacheTags, invalidateImmediate } from '@/lib/cache/tags';
import { settings } from '@/lib/wedding/settings';
import { verifyMedia } from '@/lib/content/server';

export async function saveSettings(id: string, input: unknown) {
  const { wedding } = await getWedding(id);
  const db = await createSupabaseServerClient();
  const result = await settings(wedding)
    .refine(
      (fields) => verifyMedia(db, id, 'og_image', [fields.og_image_media_id]),
      'Choose a sharing image for this wedding.',
    )
    .safeParseAsync(input);
  if (!result.success) return result.error.issues[0].message;
  const { initial, ...changes } = result.data;
  const { data, error } = await db
    .from('weddings')
    .update(changes)
    .eq('id', id)
    .eq('slug', initial)
    .select('slug')
    .single();
  if (error)
    return error.code === '23505'
      ? 'Already taken'
      : 'Could not save. Refresh and try again.';
  invalidateImmediate([
    cacheTags.wedding(id),
    cacheTags.weddingSlug(wedding.slug),
    cacheTags.weddingSlug(data.slug),
  ]);
  return null;
}
