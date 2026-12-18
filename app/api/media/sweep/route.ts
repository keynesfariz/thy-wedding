import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  const secret = process.env.MEDIA_SWEEP_SECRET;
  if (!secret || request.headers.get('authorization') !== 'Bearer ' + secret)
    return new Response(null, { status: 401 });
  const admin = createSupabaseAdminClient();
  await admin.rpc('expire_stale_pending_media', {}).throwOnError();
  const { data } = await admin.rpc('media_cleanup_candidates').throwOnError();
  const groups = Map.groupBy(data, (row) => row.bucket_id);
  await Promise.all(
    [...groups].map(([bucket, rows]) =>
      admin.storage
        .from(bucket)
        .throwOnError()
        .remove(rows.map((row) => row.storage_path)),
    ),
  );
  await admin
    .rpc('prune_expired_media', {
      p_removed_paths: data.map((row) => row.storage_path),
    })
    .throwOnError();
  return new Response(null, { status: 204 });
}
