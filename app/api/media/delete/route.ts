import { z } from 'zod';
import {
  mutation,
  assetSchema,
  asset,
  fail,
  removeExpiredObject,
} from '@/lib/media/server';
const deletion = assetSchema.extend({
  confirmedUses: z.array(z.string()).optional(),
});
const conflict = z.object({
  code: z.literal('P0001'),
  message: z.literal('Media usage changed'),
});
const changed = 'Image usage changed. Review the library before deleting.';
export const POST = mutation(
  deletion,
  async (context, { assetId, confirmedUses }) => {
    const row = await asset(context, assetId, 'ready');
    const { data, error } = await context.admin
      .rpc('delete_media_asset', {
        p_asset_id: row.id,
        p_confirmed_uses: confirmedUses,
      })
      .single();
    if (error) {
      if (conflict.safeParse(error).success) fail(changed, 409);
      throw error;
    }
    await removeExpiredObject(context, row).catch(() =>
      console.warn({ event: 'media_cleanup_deferred' }),
    );
    return data;
  },
);
