import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCacheLife, mockCacheTag, mockAdminClient } = vi.hoisted(() => ({
  mockCacheLife: vi.fn(),
  mockCacheTag: vi.fn(),
  mockAdminClient: vi.fn(),
}));

vi.mock('next/cache', () => ({
  cacheLife: mockCacheLife,
  cacheTag: mockCacheTag,
}));

vi.mock('@/lib/supabase/admin', () => ({
  createSupabaseAdminClient: mockAdminClient,
}));

import {
  getPublicGalleryDesignDetail,
  getSharedGalleryPage,
} from '@/lib/gallery/data';

const STUDIO_ID = '01950000-0000-7000-8000-000000000001';
const COMMUNITY_OPEN_ID = '01950000-0000-7000-8000-000000000002';
const COMMUNITY_EXCLUSIVE_ID = '01950000-0000-7000-8000-000000000003';
const VERSION_ID = '01950000-0000-7000-8000-000000000010';
const WEDDING_ID = '01950000-0000-7000-8000-000000000020';
const CREATOR_ID = '01950000-0000-7000-8000-000000000030';

describe('getSharedGalleryPage', () => {
  beforeEach(() => {
    mockCacheLife.mockReset();
    mockCacheTag.mockReset();
    mockAdminClient.mockReset();
  });

  it('applies bounded filters, sort, pagination range, and canonical gallery cache tags', async () => {
    const calls: Array<{ method: string; args: unknown[] }> = [];
    const builder = {
      select: vi.fn((...args: unknown[]) => {
        calls.push({ method: 'select', args });
        return builder;
      }),
      eq: vi.fn((...args: unknown[]) => {
        calls.push({ method: 'eq', args });
        return builder;
      }),
      gt: vi.fn((...args: unknown[]) => {
        calls.push({ method: 'gt', args });
        return builder;
      }),
      order: vi.fn((...args: unknown[]) => {
        calls.push({ method: 'order', args });
        return builder;
      }),
      range: vi.fn((...args: unknown[]) => {
        calls.push({ method: 'range', args });
        return builder;
      }),
      throwOnError: vi.fn(async () => ({
        data: [
          {
            design_id: STUDIO_ID,
            design_version_id: VERSION_ID,
            kind: 'studio',
            name: 'Silk Editorial',
            tier: 'open',
            studio_price_idr: 99000,
            remix_count: 14,
            creator_display_name: 'ThyWedding Studio',
            creator_avatar_url: null,
            published_at: '2026-04-01T00:00:00Z',
          },
        ],
        count: 15,
      })),
    };
    mockAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        expect(table).toBe('public_gallery_designs');
        return builder;
      }),
    });

    const result = await getSharedGalleryPage({
      kind: 'studio',
      price: 'paid',
      sort: 'newest',
      page: 2,
      pageSize: 6,
    });

    expect(mockCacheTag).toHaveBeenCalledWith('gallery');
    expect(mockCacheLife).toHaveBeenCalledWith('hours');
    expect(calls).toContainEqual({ method: 'eq', args: ['kind', 'studio'] });
    expect(calls).toContainEqual({
      method: 'gt',
      args: ['studio_price_idr', 0],
    });
    expect(calls).toContainEqual({
      method: 'order',
      args: ['published_at', { ascending: false, nullsFirst: false }],
    });
    expect(calls).toContainEqual({ method: 'range', args: [6, 11] });
    expect(result).toEqual({
      items: [
        {
          designId: STUDIO_ID,
          designVersionId: VERSION_ID,
          kind: 'studio',
          name: 'Silk Editorial',
          tier: 'open',
          studioPriceIdr: 99000,
          remixCount: 14,
          creatorDisplayName: 'ThyWedding Studio',
          creatorAvatarUrl: null,
          publishedAt: '2026-04-01T00:00:00Z',
          canRemix: true,
        },
      ],
      totalCount: 15,
      page: 2,
      pageSize: 6,
      totalPages: 3,
      hasPrev: true,
      hasNext: true,
    });
  });

  it('filters free designs and sorts by most_remixed by default', async () => {
    const calls: Array<{ method: string; args: unknown[] }> = [];
    const builder = {
      select: vi.fn(() => builder),
      eq: vi.fn((...args: unknown[]) => {
        calls.push({ method: 'eq', args });
        return builder;
      }),
      gt: vi.fn(() => builder),
      order: vi.fn((...args: unknown[]) => {
        calls.push({ method: 'order', args });
        return builder;
      }),
      range: vi.fn((...args: unknown[]) => {
        calls.push({ method: 'range', args });
        return builder;
      }),
      throwOnError: vi.fn(async () => ({ data: [], count: 0 })),
    };
    mockAdminClient.mockReturnValue({ from: vi.fn(() => builder) });

    await getSharedGalleryPage({ price: 'free' });

    expect(calls).toContainEqual({
      method: 'eq',
      args: ['studio_price_idr', 0],
    });
    expect(calls).toContainEqual({
      method: 'order',
      args: ['remix_count', { ascending: false }],
    });
    expect(calls).toContainEqual({ method: 'range', args: [0, 8] });
  });

  it('excludes exclusive designs before range pagination when remixableOnly is true', async () => {
    const calls: Array<{ method: string; args: unknown[] }> = [];
    const builder = {
      select: vi.fn(() => builder),
      neq: vi.fn((...args: unknown[]) => {
        calls.push({ method: 'neq', args });
        return builder;
      }),
      eq: vi.fn(() => builder),
      gt: vi.fn(() => builder),
      order: vi.fn(() => builder),
      range: vi.fn((...args: unknown[]) => {
        calls.push({ method: 'range', args });
        return builder;
      }),
      throwOnError: vi.fn(async () => ({ data: [], count: 0 })),
    };
    mockAdminClient.mockReturnValue({ from: vi.fn(() => builder) });

    await getSharedGalleryPage({
      page: 1,
      pageSize: 6,
      remixableOnly: true,
    });

    const neqIndex = calls.findIndex((call) => call.method === 'neq');
    const rangeIndex = calls.findIndex((call) => call.method === 'range');
    expect(calls[neqIndex]).toEqual({
      method: 'neq',
      args: ['tier', 'exclusive'],
    });
    expect(neqIndex).toBeGreaterThanOrEqual(0);
    expect(neqIndex).toBeLessThan(rangeIndex);
    expect(calls[rangeIndex]).toEqual({ method: 'range', args: [0, 5] });
  });
});

function createDetailClient(tables: Record<string, unknown>) {
  return {
    from: vi.fn((table: string) => {
      const filters: Record<string, unknown> = {};
      const builder = {
        select: vi.fn(() => builder),
        eq: vi.fn((column: string, value: unknown) => {
          filters[column] = value;
          return builder;
        }),
        maybeSingle: vi.fn(() => builder),
        throwOnError: vi.fn(async () => {
          const row = tables[table] as Record<string, unknown> | undefined;
          if (row && 'id' in filters && 'id' in row && row.id !== filters.id) {
            return { data: null };
          }
          return { data: row ?? null };
        }),
      };
      return builder;
    }),
  };
}

describe('getPublicGalleryDesignDetail', () => {
  beforeEach(() => {
    mockCacheLife.mockReset();
    mockCacheTag.mockReset();
    mockAdminClient.mockReset();
  });

  it('rejects invalid UUIDs before hitting the database or remote cache', async () => {
    const result = await getPublicGalleryDesignDetail('not-a-uuid');
    expect(result).toBeNull();
    expect(mockAdminClient).not.toHaveBeenCalled();
    expect(mockCacheTag).not.toHaveBeenCalled();
  });

  it('resolves published Studio Designs using studio_published_version_id instead of working current_version_id', async () => {
    const WORKING_VERSION_ID = '01950000-0000-7000-8000-000000000099';
    mockAdminClient.mockReturnValue(
      createDetailClient({
        designs: {
          id: STUDIO_ID,
          wedding_id: null,
          creator_id: CREATOR_ID,
          kind: 'studio',
          name: 'Botanical Serif',
          tier: 'open',
          studio_published: true,
          studio_published_version_id: VERSION_ID,
          studio_price_idr: 149000,
          current_version_id: WORKING_VERSION_ID,
          remix_count: 5,
          updated_at: '2026-04-02T00:00:00Z',
        },
        design_versions: {
          id: VERSION_ID,
          design_id: STUDIO_ID,
          google_fonts_json: ['Cormorant Garamond', 'Inter'],
          theme_config_json: {
            hero: 'editorial-arch',
            motif: 'batik-border',
          },
          sanitizer_version: 'v1',
        },
        profiles: {
          display_name: 'Studio Artisan',
          avatar_url: null,
        },
      }),
    );

    const detail = await getPublicGalleryDesignDetail(STUDIO_ID);

    expect(mockCacheTag).toHaveBeenCalledWith(`gallery:${STUDIO_ID}`);
    expect(mockCacheTag).toHaveBeenCalledWith(`design-version:${VERSION_ID}`);
    expect(mockCacheTag).not.toHaveBeenCalledWith(
      `design-version:${WORKING_VERSION_ID}`,
    );
    expect(mockCacheLife).toHaveBeenCalledWith('days');
    expect(detail).toEqual({
      designId: STUDIO_ID,
      designVersionId: VERSION_ID,
      kind: 'studio',
      name: 'Botanical Serif',
      tier: 'open',
      studioPriceIdr: 149000,
      remixCount: 5,
      creatorDisplayName: 'Studio Artisan',
      creatorAvatarUrl: null,
      publishedAt: '2026-04-02T00:00:00Z',
      googleFonts: ['Cormorant Garamond', 'Inter'],
      themeConfig: {
        hero: 'editorial-arch',
        header: 'centered',
        cards: 'elevated',
        nav: 'bar',
        motif: 'batik-border',
        motion: 'none',
      },
      sanitizerVersion: 'v1',
      canRemix: true,
    });
  });

  it('returns null with minutes caching when a Studio Design has no studio_published_version_id', async () => {
    mockAdminClient.mockReturnValue(
      createDetailClient({
        designs: {
          id: STUDIO_ID,
          wedding_id: null,
          creator_id: CREATOR_ID,
          kind: 'studio',
          name: 'Private Studio Draft',
          tier: 'open',
          studio_published: true,
          studio_published_version_id: null,
          studio_price_idr: 0,
          current_version_id: VERSION_ID,
          remix_count: 0,
          updated_at: '2026-04-02T00:00:00Z',
        },
      }),
    );

    const detail = await getPublicGalleryDesignDetail(STUDIO_ID);

    expect(detail).toBeNull();
    expect(mockCacheTag).toHaveBeenCalledWith(`gallery:${STUDIO_ID}`);
    expect(mockCacheLife).toHaveBeenCalledWith('minutes');
  });

  it('resolves direct-link unlisted published Exclusive Community Designs with canRemix=false', async () => {
    mockAdminClient.mockReturnValue(
      createDetailClient({
        designs: {
          id: COMMUNITY_EXCLUSIVE_ID,
          wedding_id: WEDDING_ID,
          creator_id: CREATOR_ID,
          kind: 'community',
          name: 'Velvet Noir',
          tier: 'exclusive',
          studio_published: false,
          studio_price_idr: 0,
          current_version_id: VERSION_ID,
          remix_count: 0,
          updated_at: '2026-04-02T00:00:00Z',
        },
        weddings: {
          status: 'published',
          published_design_version_id: VERSION_ID,
          published_at: '2026-04-03T00:00:00Z',
        },
        design_versions: {
          id: VERSION_ID,
          design_id: COMMUNITY_EXCLUSIVE_ID,
          google_fonts_json: ['Playfair Display'],
          sanitizer_version: 'v1',
        },
        profiles: {
          display_name: 'Alya',
          avatar_url: null,
        },
      }),
    );

    const detail = await getPublicGalleryDesignDetail(COMMUNITY_EXCLUSIVE_ID);

    expect(detail?.tier).toBe('exclusive');
    expect(detail?.canRemix).toBe(false);
    expect(detail?.creatorDisplayName).toBe('Alya');
    expect(mockCacheLife).toHaveBeenCalledWith('days');
  });

  it('returns null with minutes negative caching when a Community Design wedding is unpublished', async () => {
    mockAdminClient.mockReturnValue(
      createDetailClient({
        designs: {
          id: COMMUNITY_OPEN_ID,
          wedding_id: WEDDING_ID,
          creator_id: CREATOR_ID,
          kind: 'community',
          name: 'Draft Theme',
          tier: 'open',
          studio_published: false,
          studio_price_idr: 0,
          current_version_id: VERSION_ID,
          remix_count: 0,
          updated_at: '2026-04-02T00:00:00Z',
        },
        weddings: {
          status: 'draft',
          published_design_version_id: null,
          published_at: null,
        },
      }),
    );

    const detail = await getPublicGalleryDesignDetail(COMMUNITY_OPEN_ID);

    expect(detail).toBeNull();
    expect(mockCacheTag).toHaveBeenCalledWith(`gallery:${COMMUNITY_OPEN_ID}`);
    expect(mockCacheLife).toHaveBeenCalledWith('minutes');
  });
});
