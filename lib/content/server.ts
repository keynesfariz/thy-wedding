import { compatible } from '@/lib/media/common';
import type { createSupabaseServerClient } from '@/lib/supabase/server';

export async function verifyMedia(
  db: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  weddingId: string,
  category: string,
  ids: (string | null | undefined)[],
) {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (!unique.length) return true;
  const { data } = await db
    .from('media_assets')
    .select('id,category,mime_type')
    .eq('wedding_id', weddingId)
    .eq('bucket_id', 'wedding-media')
    .eq('status', 'ready')
    .in('id', unique);
  return (
    data?.length === unique.length &&
    data.every((image) => compatible(image, category))
  );
}
