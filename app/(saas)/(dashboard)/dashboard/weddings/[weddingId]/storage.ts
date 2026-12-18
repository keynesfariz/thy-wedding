import { cache } from 'react';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getWedding } from '@/lib/auth/session';
export const storage = cache(async (id: string) => {
  await getWedding(id);
  const client = await createSupabaseServerClient();
  let bytes = 0;
  const limit = 500;
  for (let start = 0; ; start += limit) {
    const { data } = await client
      .from('media_assets')
      .select('size_bytes')
      .eq('wedding_id', id)
      .in('status', ['pending', 'ready'])
      .order('id')
      .range(start, start + limit - 1)
      .throwOnError();
    bytes += data.reduce((sum, row) => sum + row.size_bytes, 0);
    if (data.length < limit) break;
  }
  const mb = bytes / 1024 / 1024;
  return { mb, label: mb.toFixed(1) + ' / 50 MB' };
});
