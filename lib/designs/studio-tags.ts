import { cacheTags, invalidateSWR, type CacheTag } from '@/lib/cache/tags';

export function invalidateStudio(
  designId: string,
  versions: (string | null)[],
  expire: (tags: CacheTag[]) => void,
) {
  expire([
    cacheTags.galleryDesign(designId),
    ...versions.flatMap((id) => (id ? [cacheTags.designVersion(id)] : [])),
  ]);
  invalidateSWR(cacheTags.gallery());
}
