import { collectStudioInvalidationTags } from '@/lib/admin/studio-designs';
import type { CacheTag } from '@/lib/cache/tags';

export function invalidateStudio(
  designId: string,
  versions: (string | null)[],
  expire: (tags: CacheTag[]) => void,
) {
  expire(collectStudioInvalidationTags(designId, versions));
}
