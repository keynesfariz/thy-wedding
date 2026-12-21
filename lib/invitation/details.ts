import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { WeddingInvitationViewModel as Wedding } from './model';
import { photoIds } from '@/lib/events/schema';

type Details = Pick<
  Wedding,
  'occasions' | 'faqs' | 'primary_countdown_occasion_id'
>;
export async function visibleDetails(id: string, token?: string) {
  const { data } = await createSupabaseAdminClient()
    .rpc('invitation_details', { p_id: id, p_token: token })
    .throwOnError();
  return data as
    | (Details & {
        name: string | null;
        rsvps: NonNullable<
          import('./model').GuestPersonalizationContext['rsvps']
        >;
      })
    | null;
}

export function eventPhotos(occasions: Wedding['occasions']) {
  return occasions.flatMap((o) => photoIds(o.dress_code));
}

export async function mediaUrls(
  id: string,
  references: (string | null | undefined)[],
  draft?: Awaited<
    ReturnType<
      typeof import('@/lib/supabase/server').createSupabaseServerClient
    >
  >,
): Promise<Wedding['media']> {
  const ids = Array.from(
    new Set(references.filter((item): item is string => !!item)),
  );
  const db = draft ?? createSupabaseAdminClient();
  const bucket = 'wedding-media';
  const result: Wedding['media'] = {};
  for (let i = 0; i < ids.length; i += 100) {
    const group = ids.slice(i, i + 100);
    const { data } = draft
      ? await draft
          .from('media_assets')
          .select('id,storage_path')
          .eq('wedding_id', id)
          .eq('bucket_id', bucket)
          .eq('status', 'ready')
          .neq('category', 'ai_reference')
          .in('id', group)
          .throwOnError()
      : await db
          .rpc('invitation_media', { p_id: id, p_assets: group })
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
