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
