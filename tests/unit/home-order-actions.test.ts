import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGetWedding, mockFrom, mockRpc, mockInvalidate } = vi.hoisted(
  () => ({
    mockGetWedding: vi.fn(),
    mockFrom: vi.fn(),
    mockRpc: vi.fn(),
    mockInvalidate: vi.fn(),
  }),
);

vi.mock('@/lib/auth/session', () => ({
  getWedding: (...args: unknown[]) => mockGetWedding(...args),
}));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({
    from: mockFrom,
    rpc: mockRpc,
  }),
}));

vi.mock('@/lib/cache/tags', () => ({
  cacheTags: {
    wedding: (id: string) => `wedding:${id}`,
    weddingSlug: (slug: string) => `wedding-slug:${slug}`,
  },
  invalidateImmediate: (...args: unknown[]) => mockInvalidate(...args),
}));

import { saveContent } from '@/lib/content/actions';

const WEDDING_ID = '00000000-0000-4000-8000-000000000015';

describe('saveContent Home Order & feature lock guards', () => {
  beforeEach(() => {
    mockGetWedding.mockReset();
    mockFrom.mockReset();
    mockRpc.mockReset();
    mockInvalidate.mockReset();
    mockGetWedding.mockResolvedValue({
      wedding: { id: WEDDING_ID, slug: 'ada-grace' },
      role: 'owner',
    });
  });

  it('rejects toggling a feature while billing_status is pending_verification', async () => {
    const filters: Array<[string, string, unknown]> = [];
    const chain = {
      update: () => chain,
      eq: (col: string, val: unknown) => {
        filters.push(['eq', col, val]);
        return chain;
      },
      neq: (col: string, val: unknown) => {
        filters.push(['neq', col, val]);
        return chain;
      },
      select: () => chain,
      single: async () => ({ data: null }),
    };
    mockFrom.mockReturnValue(chain);

    const error = await saveContent(WEDDING_ID, {
      feature: 'photo_gallery',
      enabled: false,
    });

    expect(error).toContain('Unable to save');
    expect(filters).toContainEqual([
      'neq',
      'billing_status',
      'pending_verification',
    ]);
    expect(mockInvalidate).not.toHaveBeenCalled();
  });

  it('persists valid 8-section Home order and invalidates wedding cache tags', async () => {
    mockRpc.mockResolvedValue({ error: null });
    const order = [
      'couple_intro',
      'countdown',
      'entourage',
      'occasions',
      'love_story',
      'photo_gallery',
      'video_embed',
      'wishes',
    ];

    const error = await saveContent(WEDDING_ID, { order });

    expect(error).toBeNull();
    expect(mockRpc).toHaveBeenCalledWith('reorder_home', {
      p_wedding_id: WEDDING_ID,
      p_keys: order,
    });
    expect(mockInvalidate).toHaveBeenCalledWith([
      `wedding:${WEDDING_ID}`,
      'wedding-slug:ada-grace',
    ]);
  });
});
