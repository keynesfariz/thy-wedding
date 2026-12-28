import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { createSupabaseServerClient } from '@/lib/supabase/server';

type Scope = {
  client: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  designId: string;
  weddingId: string | null;
};

function privateImages({ client, designId, weddingId }: Scope) {
  const prefix = weddingId ?? 'studio/' + designId;
  const query = client
    .from('media_assets')
    .select('id,storage_path,mime_type')
    .eq('category', 'ai_reference')
    .eq('bucket_id', 'design-references')
    .eq('status', 'ready')
    .like('storage_path', prefix + '/%');
  return weddingId
    ? query.eq('wedding_id', weddingId)
    : query.is('wedding_id', null);
}

export async function studioReferenceIds(
  client: Scope['client'],
  designId: string,
) {
  const ids: string[] = [];
  const limit = 500;
  for (let start = 0; ; start += limit) {
    const { data } = await privateImages({ client, designId, weddingId: null })
      .order('id')
      .range(start, start + limit - 1)
      .throwOnError();
    ids.push(...data.map((row) => row.id));
    if (data.length < limit) return ids;
  }
}

export async function referenceImages(scope: Scope, ids: string[]) {
  if (!ids.length) return [];
  const { data } = await privateImages(scope).in('id', ids).throwOnError();
  if (
    data.length !== ids.length ||
    data.some((row) => row.storage_path.includes('..'))
  )
    return null;
  const storage = createSupabaseAdminClient().storage.from('design-references');
  const files = new Map(data.map((row) => [row.id, row]));
  return Promise.all(
    ids.map(async (id) => {
      const row = files.get(id.toLowerCase())!;
      const { data, error } = await storage.download(row.storage_path);
      if (error) throw error;
      return {
        type: 'file' as const,
        mediaType: row.mime_type,
        data: new Uint8Array(await data.arrayBuffer()),
      };
    }),
  );
}
