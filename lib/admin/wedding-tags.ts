import { cacheTags, type CacheTag } from '@/lib/cache/tags';
import { collectOrderInvalidationTags } from './payment-tags';

export function collectSlugOverrideTags(
  weddingId: string,
  oldSlug: string,
  newSlug: string,
): CacheTag[] {
  const tags: CacheTag[] = [
    cacheTags.wedding(weddingId),
    cacheTags.weddingSlug(oldSlug),
  ];
  if (newSlug !== oldSlug) {
    tags.push(cacheTags.weddingSlug(newSlug));
  }
  return tags;
}

export function collectWeddingLifecycleTags(input: {
  weddingId: string;
  weddingSlug: string | null;
  publishedDesignVersionId: string | null;
  galleryDesignIds: readonly string[];
}): CacheTag[] {
  return collectOrderInvalidationTags(input);
}
