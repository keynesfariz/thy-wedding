import { z } from 'zod';
import {
  mutation,
  fail,
  reserve,
  persist,
  validateRaster,
} from '@/lib/media/server';
import { sanitizeLogo } from '@/lib/media/svg';
import { maxSvg, maxRaster } from '@/lib/media/common';

export const POST = mutation(
  z.object({
    file: z.file().mime(['image/svg+xml', 'image/png', 'image/webp']),
  }),
  async (context, { file }) => {
    const svg = file.type === 'image/svg+xml';
    if (file.size > (svg ? maxSvg : maxRaster)) fail('Logo is too large', 413);
    const bytes = svg ? await cleanSvg(file) : await cleanRaster(file);
    const target = await reserve(context, 'logo', file.type, bytes.length);
    return persist(context, target, bytes, file.type);
  },
);

async function cleanSvg(file: File) {
  try {
    return Buffer.from(sanitizeLogo(await file.text()));
  } catch {
    fail('Invalid SVG logo');
  }
}

async function cleanRaster(file: File) {
  const bytes = Buffer.from(await file.arrayBuffer());
  await validateRaster(bytes, file.type);
  return bytes;
}
