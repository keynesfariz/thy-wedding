import { z } from 'zod';
import { cacheTags, type CacheTag } from '@/lib/cache/tags';

export const createStudioDesignSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(100),
  studioPriceIdr: z.number().int().min(0, 'Price must be 0 or greater.'),
});

export const updateStudioDesignSchema = z.object({
  designId: z.uuid(),
  name: z.string().trim().min(1, 'Name is required.').max(100),
  studioPriceIdr: z.number().int().min(0, 'Price must be 0 or greater.'),
});

export const toggleStudioDesignPublishSchema = z.object({
  designId: z.uuid(),
  studioPublished: z.boolean(),
});

export const publishStudioVersionSchema = z.object({
  designId: z.uuid(),
  versionId: z.uuid(),
  studioPublished: z.boolean(),
});

export interface AdminStudioDesignItem {
  id: string;
  name: string;
  studio_price_idr: number;
  studio_published: boolean;
  remix_count: number;
  current_version_id: string | null;
  active_version_number: number | null;
  studio_published_version_id: string | null;
  published_version_number: number | null;
  updated_at: string;
}

export function collectStudioInvalidationTags(
  designId: string,
  versionIds: readonly (string | null | undefined)[],
): CacheTag[] {
  const uniqueVersions = new Set<string>();
  for (const id of versionIds) {
    if (id) uniqueVersions.add(id);
  }
  return [
    cacheTags.gallery(),
    cacheTags.galleryDesign(designId),
    ...Array.from(uniqueVersions, (id) => cacheTags.designVersion(id)),
  ];
}
