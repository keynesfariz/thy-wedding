import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockCacheLife,
  mockCacheTag,
  mockAdminClient,
  mockGetSharedGalleryPage,
} = vi.hoisted(() => ({
  mockCacheLife: vi.fn(),
  mockCacheTag: vi.fn(),
  mockAdminClient: vi.fn(),
  mockGetSharedGalleryPage: vi.fn(),
}));

vi.mock('next/cache', () => ({
  cacheLife: mockCacheLife,
  cacheTag: mockCacheTag,
}));

vi.mock('@/lib/supabase/admin', () => ({
  createSupabaseAdminClient: mockAdminClient,
}));

vi.mock('@/lib/gallery/data', () => ({
  getSharedGalleryPage: mockGetSharedGalleryPage,
}));

import {
  getFeaturedGalleryDesigns,
  getMarketingPricingCatalog,
} from '@/lib/marketing/data';

describe('getMarketingPricingCatalog', () => {
  beforeEach(() => {
    mockCacheLife.mockReset();
    mockCacheTag.mockReset();
    mockAdminClient.mockReset();
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service-role-key');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('loads active base_wedding and feature pricing rows with pricing-catalog tag and days cacheLife', async () => {
    const builder = {
      select: vi.fn(() => builder),
      eq: vi.fn(() => builder),
      in: vi.fn(() => builder),
      order: vi.fn(() => builder),
      throwOnError: vi.fn(async () => ({
        data: [
          {
            code: 'base_wedding',
            item_type: 'base_wedding',
            label: 'Base Wedding Invitation',
            description: 'Core sections and custom slug.',
            price_idr: 99000,
          },
          {
            code: 'feature_smart_rsvp',
            item_type: 'feature',
            label: 'Smart RSVP & Guest Management',
            description: 'Personalized guest RSVP links.',
            price_idr: 79000,
          },
        ],
      })),
    };
    mockAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        expect(table).toBe('pricing_catalog');
        return builder;
      }),
    });

    const result = await getMarketingPricingCatalog();

    expect(mockCacheLife).toHaveBeenCalledWith('days');
    expect(mockCacheTag).toHaveBeenCalledWith('pricing-catalog');
    expect(builder.eq).toHaveBeenCalledWith('is_active', true);
    expect(builder.in).toHaveBeenCalledWith('item_type', [
      'base_wedding',
      'feature',
    ]);
    expect(result.baseWedding?.priceIdr).toBe(99000);
    expect(result.features).toHaveLength(1);
    expect(result.features[0]?.key).toBe('smart_rsvp');
  });

  it('returns an empty catalog without calling Supabase when admin env is absent', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
    vi.stubEnv('SUPABASE_SECRET_KEY', '');

    const result = await getMarketingPricingCatalog();

    expect(result).toEqual({ baseWedding: null, features: [] });
    expect(mockAdminClient).not.toHaveBeenCalled();
  });
});

describe('getFeaturedGalleryDesigns', () => {
  beforeEach(() => {
    mockGetSharedGalleryPage.mockReset();
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service-role-key');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('reuses getSharedGalleryPage and returns only remixable Studio and Open Community Designs', async () => {
    mockGetSharedGalleryPage.mockResolvedValue({
      items: [
        {
          designId: 'd-1',
          designVersionId: 'v-1',
          kind: 'studio',
          name: 'Silk Editorial',
          tier: 'open',
          studioPriceIdr: 99000,
          remixCount: 12,
          creatorDisplayName: 'ThyWedding Studio',
          creatorAvatarUrl: null,
          publishedAt: '2026-04-01T00:00:00Z',
          canRemix: true,
        },
        {
          designId: 'd-2',
          designVersionId: 'v-2',
          kind: 'community',
          name: 'Private Gold',
          tier: 'exclusive',
          studioPriceIdr: 0,
          remixCount: 0,
          creatorDisplayName: 'Alya',
          creatorAvatarUrl: null,
          publishedAt: '2026-04-02T00:00:00Z',
          canRemix: false,
        },
        {
          designId: 'd-3',
          designVersionId: 'v-3',
          kind: 'community',
          name: 'Garden Minimal',
          tier: 'open',
          studioPriceIdr: 0,
          remixCount: 5,
          creatorDisplayName: 'Budi',
          creatorAvatarUrl: null,
          publishedAt: '2026-04-03T00:00:00Z',
          canRemix: true,
        },
      ],
      totalCount: 3,
      page: 1,
      pageSize: 6,
      totalPages: 1,
      hasPrev: false,
      hasNext: false,
    });

    const items = await getFeaturedGalleryDesigns();

    expect(mockGetSharedGalleryPage).toHaveBeenCalledWith({
      kind: 'all',
      price: 'all',
      sort: 'most_remixed',
      page: 1,
      pageSize: 6,
    });
    expect(items.map((item) => item.designId)).toEqual(['d-1', 'd-3']);
  });
});
