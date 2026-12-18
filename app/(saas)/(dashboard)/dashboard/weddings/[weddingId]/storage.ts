import { mediaUsage } from '@/lib/media/usage';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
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
      .select('size_bytes,id,mime_type,status,category,storage_path,bucket_id')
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
  const ready = rows.filter((row) => row.status === 'ready');
  const usageFor = ready.length
    ? await mediaUsage(createSupabaseAdminClient(), id)
    : () => [];
  const assets = ready.map((row, index) => ({
    label: row.category.replaceAll('_', ' ') + ' ' + (index + 1),
    ...row,
    uses: usageFor(row.id),
  }));
  const images = assets
    .filter(
      (row) =>
        row.bucket_id === 'wedding-media' && row.category !== 'ai_reference',
    )
    .map(({ id, category, mime_type, storage_path, uses, label }) => ({
      label,
      id,
      category,
      mime_type,
      url: client.storage.from('wedding-media').getPublicUrl(storage_path).data
        .publicUrl,
      uses,
    }));
  const urls = Object.fromEntries(images.map((image) => [image.id, image.url]));
  return {
    assets,
    images,
    urls,
    categories,
    mb,
    label: mb.toFixed(1) + ' / 50 MB',
  };
});
