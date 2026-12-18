import { cache } from 'react';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getWedding } from '@/lib/auth/session';
export const storage = cache(async (id: string) => {
  await getWedding(id);
  const client = await createSupabaseServerClient();
  const rows = [];
  const categories: Record<string, number> = {};
  const cutoff = new Date(Date.now() - 900000).toISOString();
  let bytes = 0;
  const limit = 500;
  for (let start = 0; ; start += limit) {
    const { data } = await client
      .from('media_assets')
      .select('size_bytes,id,status,category,storage_path,bucket_id')
      .eq('wedding_id', id)
      .or(
        'status.eq.ready,and(status.eq.pending,created_at.gte.' + cutoff + ')',
      )
      .order('id')
      .range(start, start + limit - 1)
      .throwOnError();
    rows.push(...data);
    if (data.length < limit) break;
  }
  rows.forEach((row) => {
    bytes += row.size_bytes;
    categories[row.category] = (categories[row.category] ?? 0) + row.size_bytes;
  });
  const mb = bytes / 1024 / 1024;
  return {
    assets: rows.filter((row) => row.status === 'ready'),
    categories,
    mb,
    label: mb.toFixed(1) + ' / 50 MB',
  };
});
