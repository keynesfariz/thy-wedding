import { forgetMissing } from './missing-slugs';
import { revalidateTag, updateTag } from 'next/cache';

export const cacheTags = {
  wedding: (weddingId: string) => `wedding:${weddingId}` as const,
  weddingSlug: (slug: string) => `wedding-slug:${slug}` as const,
  weddingWishes: (weddingId: string) => `wedding-wishes:${weddingId}` as const,
  designVersion: (versionId: string) => `design-version:${versionId}` as const,
  gallery: () => 'gallery' as const,
  galleryDesign: (designId: string) => `gallery:${designId}` as const,
  pricingCatalog: () => 'pricing-catalog' as const,
} as const;

export type CacheTag =
  | ReturnType<typeof cacheTags.wedding>
  | ReturnType<typeof cacheTags.weddingSlug>
  | ReturnType<typeof cacheTags.weddingWishes>
  | ReturnType<typeof cacheTags.designVersion>
  | ReturnType<typeof cacheTags.gallery>
  | ReturnType<typeof cacheTags.galleryDesign>
  | ReturnType<typeof cacheTags.pricingCatalog>;

function normalizeTags(tags: CacheTag | readonly CacheTag[]): CacheTag[] {
  return Array.from(new Set(typeof tags === 'string' ? [tags] : tags));
}

/**
 * Immediate read-your-own-writes cache invalidation for Server Actions.
 */
export function invalidateImmediate(
  tags: CacheTag | readonly CacheTag[],
): void {
  for (const tag of normalizeTags(tags)) {
    forgetMissing(tag);
    updateTag(tag);
  }
}

/**
 * Immediate cache expiration for Route Handlers and webhooks (where updateTag cannot be called).
 */
export function invalidateRouteHandlerImmediate(
  tags: CacheTag | readonly CacheTag[],
): void {
  for (const tag of normalizeTags(tags)) {
    forgetMissing(tag);
    revalidateTag(tag, { expire: 0 });
  }
}

/**
 * Stale-while-revalidate invalidation for high-churn surfaces (Wishes bursts, Shared Gallery).
 */
export function invalidateSWR(tags: CacheTag | readonly CacheTag[]): void {
  for (const tag of normalizeTags(tags)) {
    forgetMissing(tag);
    revalidateTag(tag, 'max');
  }
}
