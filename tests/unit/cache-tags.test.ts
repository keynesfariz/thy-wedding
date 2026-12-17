import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockUpdateTag, mockRevalidateTag } = vi.hoisted(() => ({
  mockUpdateTag: vi.fn(),
  mockRevalidateTag: vi.fn(),
}));

vi.mock('next/cache', () => ({
  updateTag: mockUpdateTag,
  revalidateTag: mockRevalidateTag,
}));

import {
  cacheTags,
  invalidateImmediate,
  invalidateRouteHandlerImmediate,
  invalidateSWR,
  type CacheTag,
} from '@/lib/cache/tags';

describe('cacheTags', () => {
  it('builds all 7 locked canonical cache tags', () => {
    const tags: CacheTag[] = [
      cacheTags.wedding('01950000-0000-7000-8000-000000000001'),
      cacheTags.weddingSlug('budi-and-siti'),
      cacheTags.weddingWishes('01950000-0000-7000-8000-000000000001'),
      cacheTags.designVersion('01950000-0000-7000-8000-000000000002'),
      cacheTags.gallery(),
      cacheTags.galleryDesign('01950000-0000-7000-8000-000000000003'),
      cacheTags.pricingCatalog(),
    ];

    expect(tags).toEqual([
      'wedding:01950000-0000-7000-8000-000000000001',
      'wedding-slug:budi-and-siti',
      'wedding-wishes:01950000-0000-7000-8000-000000000001',
      'design-version:01950000-0000-7000-8000-000000000002',
      'gallery',
      'gallery:01950000-0000-7000-8000-000000000003',
      'pricing-catalog',
    ]);
  });
});

describe('cache invalidation helpers', () => {
  beforeEach(() => {
    mockUpdateTag.mockReset();
    mockRevalidateTag.mockReset();
  });

  it('calls updateTag for immediate Server Action invalidation and deduplicates tags', () => {
    invalidateImmediate(cacheTags.wedding('w1'));
    expect(mockUpdateTag).toHaveBeenCalledTimes(1);
    expect(mockUpdateTag).toHaveBeenCalledWith('wedding:w1');

    mockUpdateTag.mockReset();

    invalidateImmediate([
      cacheTags.wedding('w1'),
      cacheTags.weddingSlug('demo'),
      cacheTags.wedding('w1'),
    ]);
    expect(mockUpdateTag).toHaveBeenCalledTimes(2);
    expect(mockUpdateTag).toHaveBeenNthCalledWith(1, 'wedding:w1');
    expect(mockUpdateTag).toHaveBeenNthCalledWith(2, 'wedding-slug:demo');
    expect(mockRevalidateTag).not.toHaveBeenCalled();
  });

  it('calls 2-argument revalidateTag with { expire: 0 } for Route Handler immediate invalidation', () => {
    invalidateRouteHandlerImmediate([
      cacheTags.designVersion('v1'),
      cacheTags.wedding('w1'),
      cacheTags.designVersion('v1'),
    ]);

    expect(mockRevalidateTag).toHaveBeenCalledTimes(2);
    expect(mockRevalidateTag).toHaveBeenNthCalledWith(1, 'design-version:v1', {
      expire: 0,
    });
    expect(mockRevalidateTag).toHaveBeenNthCalledWith(2, 'wedding:w1', {
      expire: 0,
    });
    for (const call of mockRevalidateTag.mock.calls) {
      expect(call).toHaveLength(2);
    }
    expect(mockUpdateTag).not.toHaveBeenCalled();
  });

  it('calls 2-argument revalidateTag with "max" for SWR invalidation', () => {
    invalidateSWR(cacheTags.weddingWishes('w1'));
    invalidateSWR([
      cacheTags.gallery(),
      cacheTags.galleryDesign('d1'),
      cacheTags.gallery(),
    ]);

    expect(mockRevalidateTag).toHaveBeenCalledTimes(3);
    expect(mockRevalidateTag).toHaveBeenNthCalledWith(
      1,
      'wedding-wishes:w1',
      'max',
    );
    expect(mockRevalidateTag).toHaveBeenNthCalledWith(2, 'gallery', 'max');
    expect(mockRevalidateTag).toHaveBeenNthCalledWith(3, 'gallery:d1', 'max');
    for (const call of mockRevalidateTag.mock.calls) {
      expect(call).toHaveLength(2);
    }
    expect(mockUpdateTag).not.toHaveBeenCalled();
  });
});
