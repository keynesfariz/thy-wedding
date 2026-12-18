import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { WeddingInvitationViewModel as Wedding } from './model';
import { photoIds } from '@/lib/events/schema';

export async function visibleDetails(
  id: string,
  faq: boolean,
  invited?: string[],
) {
  const db = createSupabaseAdminClient();
  const query = db
    .from('occasions')
    .select('*')
    .eq('wedding_id', id)
    .order('sort_order');
  if (invited) query.eq('visibility', 'invite_only').in('id', invited);
  else query.eq('visibility', 'public');
  const { data: occasions } = await query.throwOnError();
  const ids = occasions.map((o) => o.id);
  if (!faq || (invited && !ids.length)) return { occasions, faqs: [] };
  const questions = db
    .from('faqs')
    .select('id,question,answer,category,occasion_id,sort_order')
    .eq('wedding_id', id)
    .order('sort_order');
  if (invited) questions.in('occasion_id', ids);
  else if (ids.length)
    questions.or('occasion_id.is.null,occasion_id.in.(' + ids.join(',') + ')');
  else questions.is('occasion_id', null);
  const { data: faqs } = await questions.throwOnError();
  return { occasions, faqs };
}

export function eventPhotos(occasions: Wedding['occasions']) {
  return occasions.flatMap((o) => photoIds(o.dress_code));
}

export async function mediaUrls(
  id: string,
  references: (string | null | undefined)[],
): Promise<Wedding['media']> {
  const ids = Array.from(
    new Set(references.filter((item): item is string => !!item)),
  );
  const db = createSupabaseAdminClient();
  const bucket = 'wedding-media';
  const result: Wedding['media'] = {};
  for (let i = 0; i < ids.length; i += 100) {
    const { data } = await db
      .from('media_assets')
      .select('id,storage_path')
      .eq('wedding_id', id)
      .eq('bucket_id', bucket)
      .eq('status', 'ready')
      .neq('category', 'ai_reference')
      .in('id', ids.slice(i, i + 100))
      .throwOnError();
    for (const asset of data) {
      if (
        !asset.storage_path.startsWith(id + '/') ||
        !/^[\w/-]+\.[a-z0-9]+$/i.test(asset.storage_path)
      )
        continue;
      result[asset.id] = db.storage
        .from(bucket)
        .getPublicUrl(asset.storage_path).data.publicUrl;
    }
  }
  return result;
}
