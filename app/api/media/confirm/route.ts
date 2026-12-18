import { z } from 'zod';
import {
  mutation,
  stage,
  assetSchema,
  asset,
  fail,
  persist,
  validateRaster,
} from '@/lib/media/server';
import { maxRaster } from '@/lib/media/common';

async function verified(
  { storage, path }: ReturnType<typeof stage>,
  mime: string,
) {
  const { data } = await storage.info(path);
  const metadata = z
    .object({
      size: z.int().positive().max(maxRaster),
      contentType: z.literal(mime),
    })
    .safeParse(data);
  if (!metadata.success) fail('Missing or mismatched image');
  const file = await storage.download(path);
  if (file.data?.size !== metadata.data.size) fail('Incomplete upload');
  const bytes = Buffer.from(await file.data.arrayBuffer());
  await validateRaster(bytes, mime);
  return bytes;
}

export const POST = mutation(assetSchema, async (context, { assetId }) => {
  const row = await asset(context, assetId, 'pending');
  if (row.category === 'logo') fail('Use logo upload');
  const pending = stage(context, assetId);
  try {
    const bytes = await verified(pending, row.mime_type);
    return await persist(
      context,
      { asset_id: assetId, path: row.storage_path, bucket: row.bucket_id },
      bytes,
      row.mime_type,
    );
  } catch (error) {
    if (error instanceof Response)
      await context.admin
        .from('media_assets')
        .update({ status: 'expired' })
        .eq('id', assetId)
        .eq('status', 'pending')
        .throwOnError();
    throw error;
  } finally {
    await pending.storage.remove([pending.path]);
  }
});
