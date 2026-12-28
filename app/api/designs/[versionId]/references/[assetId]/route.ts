import sharp from 'sharp';
import { z } from 'zod';
import { authorizeDesign, failure } from '@/lib/designs/access';
import { referenceImages } from '@/lib/designs/references';

export async function GET(
  _request: Request,
  ctx: RouteContext<'/api/designs/[versionId]/references/[assetId]'>,
) {
  const { versionId, assetId } = await ctx.params;
  const access = await authorizeDesign(versionId);
  if (access instanceof Response) return access;
  if (!z.uuid().safeParse(assetId).success) return failure(404, 'not_found');
  const images = await referenceImages(access, [assetId]);
  if (!images) return failure(404, 'not_found');
  const thumbnail = await sharp(images[0].data, { limitInputPixels: 50000000 })
    .rotate()
    .resize(200, 200, { fit: 'inside', withoutEnlargement: true })
    .webp()
    .toBuffer();
  return new Response(new Uint8Array(thumbnail), {
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Type': 'image/webp',
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
    },
  });
}
