import { mutation, assetSchema, asset, fail } from '@/lib/media/server';
export const POST = mutation(assetSchema, async (context, { assetId }) => {
  const row = await asset(context, assetId, 'ready');
  const storage = context.admin.storage.from(row.bucket_id);
  // Storage and Postgres don't share a transaction. Keep the bounded original
  // until commit, and restore it only if the asset is still present on rollback.
  const original = await storage.download(row.storage_path);
  if (original.error) fail('Unable to read media', 503);
  const { error } = await storage.remove([row.storage_path]);
  if (error) fail('Unable to delete media', 503);
  try {
    const { data } = await context.admin
      .rpc('delete_media_asset', { p_asset_id: assetId })
      .single()
      .throwOnError();
    return data;
  } catch (error) {
    await asset(context, assetId, 'ready');
    await storage.throwOnError().upload(row.storage_path, original.data, {
      contentType: row.mime_type,
      cacheControl: '31536000',
    });
    throw error;
  }
});
