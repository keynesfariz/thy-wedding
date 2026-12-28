export const maxRaster = 5242880;
export const maxSvg = 512000;
export const categories = [
  'hero',
  'og_image',
  'page_banner',
  'partner',
  'entourage',
  'love_story',
  'gallery',
  'qris',
  'wishlist',
  'dress_code',
  'ai_reference',
] as const;
export const raster = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type Placement = { id: string; label: string };
export type LibraryImage = {
  id: string;
  url: string;
  label: string;
  category: string;
  mime_type: string;
  uses: Placement[];
};

export type MediaCategory = (typeof categories)[number] | 'logo';
export type MediaOrigin = 'gallery' | 'logo' | 'ai_reference';

const mediaOriginLabels: Record<MediaOrigin, string> = {
  gallery: 'Gallery Images',
  logo: 'Wedding Logo',
  ai_reference: 'Private AI References',
};

export function mediaOrigin(category: string): MediaOrigin {
  if (category === 'logo') return 'logo';
  if (category === 'ai_reference') return 'ai_reference';
  return 'gallery';
}

export function groupByOrigin<T extends { category: string }>(
  items: readonly T[],
): { origin: MediaOrigin; label: string; items: T[] }[] {
  const buckets: Record<MediaOrigin, T[]> = {
    gallery: [],
    logo: [],
    ai_reference: [],
  };
  for (const item of items) {
    buckets[mediaOrigin(item.category)].push(item);
  }
  return (['gallery', 'logo', 'ai_reference'] as const)
    .filter((origin) => buckets[origin].length > 0)
    .map((origin) => ({
      origin,
      label: mediaOriginLabels[origin],
      items: buckets[origin],
    }));
}

export function compatible(
  image: Pick<LibraryImage, 'mime_type' | 'category'>,
  target: string,
) {
  if (target === 'ai_reference' || image.category === 'ai_reference')
    return false;
  if (image.mime_type === 'image/svg+xml')
    return image.category === 'logo' && target === 'logo';
  if (image.mime_type === 'image/jpeg') return target !== 'logo';
  return image.mime_type === 'image/png' || image.mime_type === 'image/webp';
}
