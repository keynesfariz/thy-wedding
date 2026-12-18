import { z } from 'zod';
import { mediaUsage } from '@/lib/media/usage';
import {
  mutation,
  assetSchema,
  asset,
  fail,
  removeObject,
} from '@/lib/media/server';
const deletion = assetSchema.extend({
  confirmedUses: z.array(z.string()).optional(),
});
const conflict = z.object({
  code: z.literal('P0001'),
  message: z.literal('Media usage changed'),
});
const changed = 'Image usage changed. Review the library before deleting.';
function matchesConfirmation(uses: string[], confirmed?: string[]) {
  if (!confirmed) return uses.length < 2;
  return (
    uses.length === confirmed.length &&
    uses.every((use, index) => use === confirmed[index])
  );
}

export const POST = mutation(
  deletion,
  async (context, { assetId, confirmedUses }) => {
    const row = await asset(context, assetId, 'ready');
    const usageFor = await mediaUsage(context.client, context.weddingId);
    const uses = usageFor(row.id).map((use) => use.id);
    if (!matchesConfirmation(uses, confirmedUses)) fail(changed, 409);
    const restore = await removeObject(context, row);
    try {
      const { data } = await context.admin
        .rpc('delete_media_asset', {
          p_asset_id: assetId,
          p_confirmed_uses: uses,
        })
        .single()
        .throwOnError();
      return data;
    } catch (error) {
      await restore();
      if (conflict.safeParse(error).success) fail(changed, 409);
      throw error;
    }
  },
);
