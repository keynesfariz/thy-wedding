'use client';
import { z } from 'zod';
import { categories, maxRaster, maxSvg, raster } from './common';

export type MediaScope = { weddingId: string } | { studioDesignId: string };

type Category = (typeof categories)[number] | 'logo';
async function request(route: string, body: FormData | object) {
  const result = await fetch('/api/media/' + route, {
    method: 'POST',
    body: body instanceof FormData ? body : JSON.stringify(body),
  });
  const data = await result.json();
  if (!result.ok) throw Error(data.message ?? data.error.message);
  return data;
}

async function resize(file: File, logo: boolean) {
  const valid = z
    .file()
    .max(maxRaster)
    .mime(logo ? ['image/png', 'image/webp'] : [...raster]);
  if (!valid.safeParse(file).success)
    throw Error('Check image type and size (5 MB maximum).');
  const canvas = await fit(file);
  const output = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(
      resolve,
      file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp',
      0.86,
    ),
  );
  return z
    .instanceof(Blob)
    .refine((b) => b.size <= maxRaster)
    .parse(output);
}

async function fit(file: File) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw Error('Image resizing unavailable.');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas;
}

async function logoFile(file: File) {
  if (file.type !== 'image/svg+xml') return resize(file, true);
  if (file.size > maxSvg) throw Error('SVG logos must be 500 KB or smaller.');
  return file;
}

function put(url: string, blob: Blob, progress: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const fail = () => reject(Error('Unable to upload image.'));
    xhr.open('PUT', url);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) progress(Math.round((100 * e.loaded) / e.total));
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300 ? resolve() : fail();
    xhr.onerror = xhr.onabort = xhr.ontimeout = fail;
    xhr.send(blob);
  });
}
export async function uploadMedia(
  scope: MediaScope,
  category: Category,
  file: File,
  progress: (percent: number) => void,
): Promise<{ id: string; url: string; remaining_bytes?: number }> {
  if (category === 'logo') {
    const form = new FormData();
    if (!('weddingId' in scope)) throw Error('A logo requires a Wedding.');
    form.set('weddingId', scope.weddingId);
    form.set('file', await logoFile(file));
    return request('logo', form);
  }
  const blob = await resize(file, false);
  const { asset_id, signedUrl } = await request('reserve', {
    ...scope,
    category,
    sizeBytes: blob.size,
    mimeType: blob.type,
  });
  await put(signedUrl, blob, progress);
  return request('confirm', { ...scope, assetId: asset_id });
}

export async function deleteMedia(
  scope: MediaScope,
  assetId: string,
  confirmedUses: string[],
) {
  await request('delete', { ...scope, assetId, confirmedUses });
  window.dispatchEvent(new Event('media-change'));
}
