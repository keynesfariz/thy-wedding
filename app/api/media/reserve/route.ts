import { z } from 'zod';
import { mutation, reserve, stage } from '@/lib/media/server';
import { categories, maxRaster, raster } from '@/lib/media/common';
const schema = z.object({
  category: z.enum(categories),
  mimeType: z.enum(raster),
  sizeBytes: z.int().positive().max(maxRaster),
});
export const POST = mutation(
  schema,
  async (context, { category, mimeType, sizeBytes }) => {
    const target = await reserve(context, category, mimeType, sizeBytes);
    // Never issue a client-writable URL in a bucket that accepts SVG.
    const { storage, path } = stage(context, target.asset_id);
    const { data, error } = await storage.createSignedUploadUrl(path);
    if (error) throw error;
    return { ...target, signedUrl: data.signedUrl };
  },
);
