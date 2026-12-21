import { cacheTags, type CacheTag } from '@/lib/cache/tags';

interface OrderInvalidationInput {
  weddingId: string | null;
  weddingSlug: string | null;
  publishedDesignVersionId: string | null;
  galleryDesignIds: readonly string[];
}

export function collectOrderInvalidationTags(
  input: OrderInvalidationInput,
): CacheTag[] {
  const tags: CacheTag[] = [];
  if (input.weddingId) {
    tags.push(cacheTags.wedding(input.weddingId));
  }
  if (input.weddingSlug) {
    tags.push(cacheTags.weddingSlug(input.weddingSlug));
  }
  if (input.publishedDesignVersionId) {
    tags.push(cacheTags.designVersion(input.publishedDesignVersionId));
  }
  if (input.galleryDesignIds.length > 0) {
    tags.push(cacheTags.gallery());
    for (const designId of input.galleryDesignIds) {
      tags.push(cacheTags.galleryDesign(designId));
    }
  }
  return tags;
}
