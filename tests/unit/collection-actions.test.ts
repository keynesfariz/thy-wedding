import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockGetWedding,
  mockCreateClient,
  mockVerifyMedia,
  mockInvalidateImmediate,
  mockRpc,
  mockFrom,
} = vi.hoisted(() => ({
  mockGetWedding: vi.fn(),
  mockCreateClient: vi.fn(),
  mockVerifyMedia: vi.fn(),
  mockInvalidateImmediate: vi.fn(),
  mockRpc: vi.fn(),
  mockFrom: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  getWedding: (id: string) => mockGetWedding(id),
}));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: () => mockCreateClient(),
}));

vi.mock('@/lib/content/server', () => ({
  verifyMedia: (
    db: unknown,
    weddingId: string,
    category: string,
    ids: (string | null | undefined)[],
  ) => mockVerifyMedia(db, weddingId, category, ids),
}));

vi.mock('@/lib/cache/tags', () => ({
  cacheTags: {
    wedding: (id: string) => `wedding:${id}`,
    weddingSlug: (slug: string) => `wedding-slug:${slug}`,
  },
  invalidateImmediate: (tags: string[]) => mockInvalidateImmediate(tags),
}));

import {
  deleteEntourageItem,
  deleteLoveStoryItem,
  reorderEntourageItems,
  reorderLoveStoryItems,
  saveEntourageItem,
  saveLoveStoryItem,
} from '@/lib/content/collection-actions';

const WEDDING_ID = '00000000-0000-4000-8000-000000000001';
const ITEM_1 = '11111111-1111-4111-8111-111111111111';
const ITEM_2 = '22222222-2222-4222-8222-222222222222';
const PHOTO_ID = '33333333-3333-4333-8333-333333333333';

function mockLatestFetch(
  column: 'entourage' | 'love_story_items',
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
  mockVerifyMedia.mockReset();
  mockInvalidateImmediate.mockReset();
  mockRpc.mockReset();
  mockFrom.mockReset();

  mockGetWedding.mockResolvedValue({
    wedding: { id: WEDDING_ID, slug: 'ada-grace' },
    role: 'editor',
  });
  mockCreateClient.mockResolvedValue({ rpc: mockRpc, from: mockFrom });
  mockVerifyMedia.mockResolvedValue(true);
});

describe('collection-actions (#119)', () => {
  it('saves a single entourage entry, verifies its photo, and invalidates wedding caches', async () => {
    const entry = {
      id: ITEM_1,
      name: '  Alex Rivera  ',
      role: '  Best Man ',
      photo_media_id: PHOTO_ID,
    };
    const saved = [
      {
        id: ITEM_1,
        name: 'Alex Rivera',
        role: 'Best Man',
        photo_media_id: PHOTO_ID,
      },
      {
        id: ITEM_2,
        name: 'Jordan',
        role: 'Maid of Honor',
        photo_media_id: null,
      },
    ];
    mockRpc.mockResolvedValueOnce({ data: saved, error: null });

    const result = await saveEntourageItem(WEDDING_ID, entry, null);

    expect(result).toEqual({ ok: true, items: saved });
    expect(mockVerifyMedia).toHaveBeenCalledWith(
      expect.anything(),
      WEDDING_ID,
      'entourage',
      [PHOTO_ID],
    );
    expect(mockRpc).toHaveBeenCalledWith('save_collection_item', {
      p_wedding_id: WEDDING_ID,
      p_collection: 'entourage',
      p_item: {
        id: ITEM_1,
        name: 'Alex Rivera',
        role: 'Best Man',
        photo_media_id: PHOTO_ID,
      },
      p_expected: undefined,
    });
    expect(mockInvalidateImmediate).toHaveBeenCalledWith([
      `wedding:${WEDDING_ID}`,
      'wedding-slug:ada-grace',
    ]);
  });

  it('rejects invalid entourage input before touching media or RPC', async () => {
    const result = await saveEntourageItem(
      WEDDING_ID,
      { id: ITEM_1, name: '   ', role: 'Best Man' },
      null,
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('validation');
    }
    expect(mockVerifyMedia).not.toHaveBeenCalled();
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockInvalidateImmediate).not.toHaveBeenCalled();
  });

  it('rejects unavailable photo without writing', async () => {
    mockVerifyMedia.mockResolvedValueOnce(false);
    const result = await saveLoveStoryItem(
      WEDDING_ID,
      {
        id: ITEM_1,
        date_label: 'May 2021',
        title: 'First Coffee',
        story: 'Met at a cafe.',
        photo_media_id: PHOTO_ID,
      },
      null,
    );

    expect(result).toMatchObject({ ok: false, code: 'media' });
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockInvalidateImmediate).not.toHaveBeenCalled();
  });

  it('returns conflict with latest items and entry when a stale write is detected', async () => {
    const latest = {
      id: ITEM_1,
      name: 'Alex Updated Elsewhere',
      role: 'Best Man',
      photo_media_id: null,
    };
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'Collection item changed' },
    });
    mockLatestFetch('entourage', [latest]);

    const result = await saveEntourageItem(
      WEDDING_ID,
      { id: ITEM_1, name: 'My Draft', role: 'Best Man', photo_media_id: null },
      { id: ITEM_1, name: 'Old Alex', role: 'Best Man', photo_media_id: null },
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

  it('deletes a single love story milestone with expected snapshot and invalidates caches', async () => {
    const expected = {
      id: ITEM_1,
      date_label: 'May 2021',
      title: 'First Coffee',
      story: 'Met at a cafe.',
      photo_media_id: null,
    };
    mockRpc.mockResolvedValueOnce({ data: [], error: null });

    const result = await deleteLoveStoryItem(WEDDING_ID, ITEM_1, expected);

    expect(result).toEqual({ ok: true, items: [] });
    expect(mockRpc).toHaveBeenCalledWith('delete_collection_item', {
      p_wedding_id: WEDDING_ID,
      p_collection: 'love_story_items',
      p_item_id: ITEM_1,
      p_expected: expected,
    });
    expect(mockInvalidateImmediate).toHaveBeenCalledWith([
      `wedding:${WEDDING_ID}`,
      'wedding-slug:ada-grace',
    ]);
  });

  it('returns conflict when deleting a concurrently modified entourage entry', async () => {
    const latest = {
      id: ITEM_1,
      name: 'Changed Name',
      role: 'Best Man',
      photo_media_id: null,
    };
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'Collection item changed' },
    });
    mockLatestFetch('entourage', [latest]);

    const result = await deleteEntourageItem(WEDDING_ID, ITEM_1, {
      id: ITEM_1,
      name: 'Old Name',
      role: 'Best Man',
      photo_media_id: null,
    });

    expect(result).toMatchObject({
      ok: false,
      code: 'conflict',
      items: [latest],
      latest,
    });
    expect(mockInvalidateImmediate).not.toHaveBeenCalled();
  });

  it('reorders entourage and love story entries atomically and rejects duplicate ids', async () => {
    const ordered = [
      {
        id: ITEM_2,
        name: 'Jordan',
        role: 'Maid of Honor',
        photo_media_id: null,
      },
      { id: ITEM_1, name: 'Alex', role: 'Best Man', photo_media_id: null },
    ];
    mockRpc.mockResolvedValueOnce({ data: ordered, error: null });

    const okRes = await reorderEntourageItems(WEDDING_ID, [ITEM_2, ITEM_1]);
    expect(okRes).toEqual({ ok: true, items: ordered });
    expect(mockRpc).toHaveBeenCalledWith('reorder_collection_items', {
      p_wedding_id: WEDDING_ID,
      p_collection: 'entourage',
      p_ids: [ITEM_2, ITEM_1],
    });
    expect(mockInvalidateImmediate).toHaveBeenCalledOnce();

    const dupRes = await reorderLoveStoryItems(WEDDING_ID, [ITEM_1, ITEM_1]);
    expect(dupRes).toMatchObject({ ok: false, code: 'validation' });
    expect(mockRpc).toHaveBeenCalledOnce();
  });

  it('propagates unauthorized access errors from getWedding', async () => {
    mockGetWedding.mockRejectedValueOnce(new Error('NEXT_NOT_FOUND'));
    await expect(
      saveEntourageItem(
        WEDDING_ID,
        { id: ITEM_1, name: 'Alex', role: 'Best Man' },
        null,
      ),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
