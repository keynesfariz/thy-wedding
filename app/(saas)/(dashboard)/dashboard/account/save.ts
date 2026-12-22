'use server';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth/session';
import {
  cacheTags,
  invalidateImmediate,
  invalidateSWR,
} from '@/lib/cache/tags';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

function displayName(value: FormDataEntryValue | null) {
  return typeof value === 'string' ? value.trim() : '';
}

async function invalidatePublishedCreatorDesigns(userId: string) {
  const { data } = await createSupabaseAdminClient()
    .from('designs')
    .select(
      'id,weddings!designs_wedding_id_fkey(status,published_design_version_id),versions:design_versions!design_versions_design_id_fkey(id)',
    )
    .eq('creator_id', userId)
    .eq('kind', 'community');

  const publishedIds = (data ?? [])
    .filter((design) => {
      const wedding = design.weddings;
      if (wedding?.status !== 'published') return false;
      return design.versions.some(
        (v) => v.id === wedding.published_design_version_id,
      );
    })
    .map((design) => design.id);

  if (publishedIds.length > 0) {
    invalidateImmediate(publishedIds.map(cacheTags.galleryDesign));
    invalidateSWR(cacheTags.gallery());
  }
}

export async function saveName(_: string, form: FormData) {
  const user = await requireUser();
  const name = displayName(form.get('name'));
  if (!name || Array.from(name).length > 80) return 'Enter 1–80 characters.';
  const client = await createSupabaseServerClient();
  const { error } = await client
    .from('profiles')
    .update({ display_name: name })
    .eq('id', user.id)
    .select('id')
    .single();
  if (error) return 'Unable to save your name. Try again.';
  await invalidatePublishedCreatorDesigns(user.id);
  revalidatePath('/dashboard/account');
  return 'Name saved';
}
