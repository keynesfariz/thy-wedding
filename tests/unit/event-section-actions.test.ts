import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockGetWedding,
  mockCreateClient,
  mockInvalidateImmediate,
  mockRefresh,
  mockRpc,
  mockFrom,
} = vi.hoisted(() => ({
  mockGetWedding: vi.fn(),
  mockCreateClient: vi.fn(),
  mockInvalidateImmediate: vi.fn(),
  mockRefresh: vi.fn(),
  mockRpc: vi.fn(),
  mockFrom: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  getWedding: (id: string) => mockGetWedding(id),
}));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: () => mockCreateClient(),
}));

vi.mock('@/lib/cache/tags', () => ({
  cacheTags: {
    wedding: (id: string) => `wedding:${id}`,
    weddingSlug: (slug: string) => `wedding-slug:${slug}`,
  },
  invalidateImmediate: (tags: string[]) => mockInvalidateImmediate(tags),
}));

vi.mock('next/cache', () => ({
  refresh: () => mockRefresh(),
}));

import {
  deleteOccasionInformationItem,
  deleteOccasionTravelBlock,
  saveOccasionInformationItem,
  saveOccasionTravelBlock,
} from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/section-actions';

const WEDDING_ID = '00000000-0000-4000-8000-000000000001';
const OCCASION_ID = '00000000-0000-4000-8000-000000000002';
const ITEM_1 = '11111111-1111-4111-8111-111111111111';
const ITEM_2 = '22222222-2222-4222-8222-222222222222';

function mockLatestOccasionFetch(
  column: 'information_items' | 'travel_blocks',
  rows: unknown[],
) {
  const chain = {
    select: () => chain,
    eq: () => chain,
    single: async () => ({ data: { [column]: rows }, error: null }),
  };
  mockFrom.mockReturnValue(chain);
}

beforeEach(() => {
  mockGetWedding.mockReset();
  mockCreateClient.mockReset();
  mockInvalidateImmediate.mockReset();
  mockRefresh.mockReset();
  mockRpc.mockReset();
  mockFrom.mockReset();

  mockGetWedding.mockResolvedValue({
    wedding: { id: WEDDING_ID, slug: 'ada-grace' },
    role: 'editor',
  });
  mockCreateClient.mockResolvedValue({ rpc: mockRpc, from: mockFrom });
});

describe('event section-actions (#126)', () => {
  it('saves a single Guest Information entry with a validated Lucide icon and invalidates caches', async () => {
    const entry = {
      id: ITEM_1,
      title: '  Venue Access  ',
      body: '  Use the north lift.  ',
      icon: 'Info',
    };
    const saved = [
      {
        id: ITEM_1,
        title: 'Venue Access',
        body: 'Use the north lift.',
        icon: 'Info',
      },
      { id: ITEM_2, title: 'Children', body: 'Welcome!' },
    ];
    mockRpc.mockResolvedValueOnce({ data: saved, error: null });

    const result = await saveOccasionInformationItem(
      WEDDING_ID,
      OCCASION_ID,
      entry,
      null,
    );

    expect(result).toEqual({ ok: true, items: saved });
    expect(mockRpc).toHaveBeenCalledWith('save_occasion_section_item', {
      p_wedding_id: WEDDING_ID,
      p_occasion_id: OCCASION_ID,
      p_section: 'information_items',
      p_item: {
        id: ITEM_1,
        title: 'Venue Access',
        body: 'Use the north lift.',
        icon: 'Info',
      },
      p_expected: undefined,
    });
    expect(mockInvalidateImmediate).toHaveBeenCalledWith([
      `wedding:${WEDDING_ID}`,
      'wedding-slug:ada-grace',
    ]);
    expect(mockRefresh).toHaveBeenCalledOnce();
  });

  it('rejects unsupported Lucide icons before calling RPC', async () => {
    const result = await saveOccasionInformationItem(
      WEDDING_ID,
      OCCASION_ID,
      { id: ITEM_1, title: 'Access', body: 'North lift', icon: 'NotARealIcon' },
      null,
    );

    expect(result).toMatchObject({ ok: false, code: 'validation' });
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockInvalidateImmediate).not.toHaveBeenCalled();
  });

  it('returns conflict with latest items when a stale write is detected', async () => {
    const latest = {
      id: ITEM_1,
      title: 'Updated Elsewhere',
      body: 'South lift',
      icon: 'MapPin',
    };
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'Occasion item changed' },
    });
    mockLatestOccasionFetch('information_items', [latest]);

    const result = await saveOccasionInformationItem(
      WEDDING_ID,
      OCCASION_ID,
      { id: ITEM_1, title: 'My Draft', body: 'East lift', icon: 'Info' },
      { id: ITEM_1, title: 'Original', body: 'North lift', icon: 'Info' },
    );

    expect(result).toEqual({
      ok: false,
      code: 'conflict',
      message: 'This entry was updated elsewhere. Your draft is still here.',
      items: [latest],
      latest,
    });
    expect(mockInvalidateImmediate).not.toHaveBeenCalled();
  });

  it('saves and deletes a single Travel block with expected snapshot', async () => {
    const travel = {
      id: ITEM_1,
      category: 'Parking',
      title: 'Valet',
      description: 'At the main entrance',
      link_url: 'https://example.org/valet',
      link_label: 'Directions',
      icon: 'Car',
    };
    mockRpc.mockResolvedValueOnce({ data: [travel], error: null });

    const saveRes = await saveOccasionTravelBlock(
      WEDDING_ID,
      OCCASION_ID,
      travel,
      null,
    );
    expect(saveRes).toEqual({ ok: true, items: [travel] });
    expect(mockRpc).toHaveBeenLastCalledWith('save_occasion_section_item', {
      p_wedding_id: WEDDING_ID,
      p_occasion_id: OCCASION_ID,
      p_section: 'travel_blocks',
      p_item: travel,
      p_expected: undefined,
    });

    mockRpc.mockResolvedValueOnce({ data: [], error: null });
    const delRes = await deleteOccasionTravelBlock(
      WEDDING_ID,
      OCCASION_ID,
      ITEM_1,
      travel,
    );
    expect(delRes).toEqual({ ok: true, items: [] });
    expect(mockRpc).toHaveBeenLastCalledWith('delete_occasion_section_item', {
      p_wedding_id: WEDDING_ID,
      p_occasion_id: OCCASION_ID,
      p_section: 'travel_blocks',
      p_item_id: ITEM_1,
      p_expected: travel,
    });
  });

  it('returns conflict when deleting a concurrently modified Guest Information entry', async () => {
    const latest = { id: ITEM_1, title: 'Changed', body: 'Updated body' };
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'Occasion item changed' },
    });
    mockLatestOccasionFetch('information_items', [latest]);

    const result = await deleteOccasionInformationItem(
      WEDDING_ID,
      OCCASION_ID,
      ITEM_1,
      { id: ITEM_1, title: 'Old', body: 'Old body' },
    );

    expect(result).toMatchObject({
      ok: false,
      code: 'conflict',
      items: [latest],
      latest,
    });
    expect(mockInvalidateImmediate).not.toHaveBeenCalled();
  });

  it('propagates unauthorized access errors from getWedding', async () => {
    mockGetWedding.mockRejectedValueOnce(new Error('NEXT_NOT_FOUND'));
    await expect(
      saveOccasionTravelBlock(
        WEDDING_ID,
        OCCASION_ID,
        {
          id: ITEM_1,
          category: 'Parking',
          title: 'Valet',
          description: 'At gate',
        },
        null,
      ),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
