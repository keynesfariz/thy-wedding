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
  deleteRundownItem,
  reorderRundownItems,
  saveRundownItem,
} from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/rundown-actions';

const WEDDING_ID = '00000000-0000-4000-8000-000000000001';
const OCCASION_ID = '00000000-0000-4000-8000-000000000010';
const ITEM_1 = '11111111-1111-4111-8111-111111111111';
const ITEM_2 = '22222222-2222-4222-8222-222222222222';

function mockLatestRundown(rows: unknown[]) {
  const chain = {
    select: () => chain,
    eq: () => chain,
    single: async () => ({ data: { rundown_items: rows }, error: null }),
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

describe('rundown-actions (#125)', () => {
  it('saves a single rundown activity, invalidates caches, and refreshes', async () => {
    const entry = {
      id: ITEM_1,
      title: '  Doors Open  ',
      start_time: '17:00',
      end_time: '17:30',
      description: '  Welcome drinks  ',
    };
    const saved = [
      {
        id: ITEM_1,
        title: 'Doors Open',
        start_time: '17:00',
        end_time: '17:30',
        description: 'Welcome drinks',
      },
    ];
    mockRpc.mockResolvedValueOnce({ data: saved, error: null });

    const result = await saveRundownItem(WEDDING_ID, OCCASION_ID, entry, null);

    expect(result).toEqual({ ok: true, items: saved });
    expect(mockRpc).toHaveBeenCalledWith('save_occasion_rundown_item', {
      p_wedding_id: WEDDING_ID,
      p_occasion_id: OCCASION_ID,
      p_item: {
        id: ITEM_1,
        title: 'Doors Open',
        start_time: '17:00',
        end_time: '17:30',
        description: 'Welcome drinks',
      },
      p_expected: undefined,
    });
    expect(mockInvalidateImmediate).toHaveBeenCalledWith([
      `wedding:${WEDDING_ID}`,
      'wedding-slug:ada-grace',
    ]);
    expect(mockRefresh).toHaveBeenCalledOnce();
  });

  it('rejects missing title or invalid start time without calling RPC', async () => {
    const missingTitle = await saveRundownItem(
      WEDDING_ID,
      OCCASION_ID,
      { id: ITEM_1, title: '   ', start_time: '18:00' },
      null,
    );
    expect(missingTitle).toMatchObject({ ok: false, code: 'validation' });

    const invalidTime = await saveRundownItem(
      WEDDING_ID,
      OCCASION_ID,
      { id: ITEM_1, title: 'Toast', start_time: '25:00' },
      null,
    );
    expect(invalidTime).toMatchObject({ ok: false, code: 'validation' });

    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockInvalidateImmediate).not.toHaveBeenCalled();
  });

  it('returns conflict with latest rundown items when a stale write is detected', async () => {
    const latest = {
      id: ITEM_1,
      title: 'Updated Elsewhere',
      start_time: '18:15',
    };
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'Rundown item changed' },
    });
    mockLatestRundown([latest]);

    const result = await saveRundownItem(
      WEDDING_ID,
      OCCASION_ID,
      { id: ITEM_1, title: 'My Draft', start_time: '18:00' },
      { id: ITEM_1, title: 'Original', start_time: '18:00' },
    );

    expect(result).toEqual({
      ok: false,
      code: 'conflict',
      message: 'This activity was updated elsewhere. Your draft is still here.',
      items: [latest],
      latest,
    });
    expect(mockInvalidateImmediate).not.toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it('deletes a single rundown activity with expected snapshot and handles conflicts', async () => {
    const expected = { id: ITEM_1, title: 'Toast', start_time: '19:00' };
    mockRpc.mockResolvedValueOnce({ data: [], error: null });

    const okRes = await deleteRundownItem(
      WEDDING_ID,
      OCCASION_ID,
      ITEM_1,
      expected,
    );
    expect(okRes).toEqual({ ok: true, items: [] });
    expect(mockRpc).toHaveBeenCalledWith('delete_occasion_rundown_item', {
      p_wedding_id: WEDDING_ID,
      p_occasion_id: OCCASION_ID,
      p_item_id: ITEM_1,
      p_expected: expected,
    });
    expect(mockInvalidateImmediate).toHaveBeenCalledOnce();

    const latest = { id: ITEM_1, title: 'Toast Edited', start_time: '19:15' };
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'Rundown item changed' },
    });
    mockLatestRundown([latest]);

    const conflictRes = await deleteRundownItem(
      WEDDING_ID,
      OCCASION_ID,
      ITEM_1,
      expected,
    );
    expect(conflictRes).toMatchObject({
      ok: false,
      code: 'conflict',
      items: [latest],
      latest,
    });
  });

  it('reorders rundown activities atomically and rejects duplicate ids', async () => {
    const ordered = [
      { id: ITEM_2, title: 'Dinner', start_time: '19:00' },
      { id: ITEM_1, title: 'Cocktail', start_time: '18:00' },
    ];
    mockRpc.mockResolvedValueOnce({ data: ordered, error: null });

    const okRes = await reorderRundownItems(WEDDING_ID, OCCASION_ID, [
      ITEM_2,
      ITEM_1,
    ]);
    expect(okRes).toEqual({ ok: true, items: ordered });
    expect(mockRpc).toHaveBeenCalledWith('reorder_occasion_rundown_items', {
      p_wedding_id: WEDDING_ID,
      p_occasion_id: OCCASION_ID,
      p_ids: [ITEM_2, ITEM_1],
    });
    expect(mockInvalidateImmediate).toHaveBeenCalledOnce();

    const dupRes = await reorderRundownItems(WEDDING_ID, OCCASION_ID, [
      ITEM_1,
      ITEM_1,
    ]);
    expect(dupRes).toMatchObject({ ok: false, code: 'validation' });
    expect(mockRpc).toHaveBeenCalledOnce();
  });

  it('propagates unauthorized errors from getWedding', async () => {
    mockGetWedding.mockRejectedValueOnce(new Error('NEXT_NOT_FOUND'));
    await expect(
      saveRundownItem(
        WEDDING_ID,
        OCCASION_ID,
        { id: ITEM_1, title: 'Toast', start_time: '18:00' },
        null,
      ),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
