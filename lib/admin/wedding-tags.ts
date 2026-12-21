import { cacheTags, type CacheTag } from '@/lib/cache/tags';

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
  const tags: CacheTag[] = [cacheTags.wedding(input.weddingId)];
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
