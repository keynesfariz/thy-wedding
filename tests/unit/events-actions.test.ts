import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  rpcMock,
  fromMock,
  getWeddingMock,
  invalidateMock,
  refreshMock,
  verifyMediaMock,
} = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  fromMock: vi.fn(),
  getWeddingMock: vi.fn(),
  invalidateMock: vi.fn(),
  refreshMock: vi.fn(),
  verifyMediaMock: vi.fn(),
}));

vi.mock('@/lib/content/server', () => ({
  verifyMedia: verifyMediaMock,
}));

vi.mock('@/lib/auth/session', () => ({
  getWedding: getWeddingMock,
}));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({
    from: fromMock,
    rpc: rpcMock,
  }),
}));

vi.mock('@/lib/cache/tags', () => ({
  cacheTags: {
    wedding: (id: string) => `wedding:${id}`,
    weddingSlug: (slug: string) => `wedding-slug:${slug}`,
  },
  invalidateImmediate: invalidateMock,
}));

vi.mock('next/cache', () => ({
  refresh: refreshMock,
}));

import { saveEvents } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/actions';

const weddingId = '11111111-1111-4111-8111-111111111111';
const occasionId = '22222222-2222-4222-8222-222222222222';
const mealA = '33333333-3333-4333-8333-333333333333';
const mealB = '44444444-4444-4444-8444-444444444444';

describe('saveEvents order command', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getWeddingMock.mockResolvedValue({
      wedding: { slug: 'demo', default_timezone: 'Asia/Jakarta' },
      role: 'owner',
    });
    fromMock.mockReturnValue({
      select: () => ({
        eq: () => ({
          eq: () => ({
            single: () => ({
              throwOnError: async () => ({ data: { id: occasionId } }),
            }),
          }),
        }),
      }),
    });
    rpcMock.mockReturnValue({
      throwOnError: async () => ({ data: null }),
    });
  });

  it('rejects manual occasion reordering when event id is omitted', async () => {
    const result = await saveEvents(weddingId, {
      kind: 'order',
      ids: [occasionId],
    });
    expect(result.error).toBeTruthy();
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it('allows meal option reordering when event id is provided', async () => {
    const result = await saveEvents(weddingId, {
      kind: 'order',
      event: occasionId,
      ids: [mealB, mealA],
    });
    expect(result.error).toBeUndefined();
    expect(rpcMock).toHaveBeenCalledWith('reorder_events', {
      p_wedding_id: weddingId,
      p_occasion_id: occasionId,
      p_ids: [mealB, mealA],
    });
  });
});

describe('saveEvents dress command (#129)', () => {
  const photoA = '55555555-5555-4555-8555-555555555555';
  const photoB = '66666666-6666-4666-8666-666666666666';

  beforeEach(() => {
    vi.clearAllMocks();
    getWeddingMock.mockResolvedValue({
      wedding: { slug: 'demo', default_timezone: 'Asia/Jakarta' },
      role: 'owner',
    });
    verifyMediaMock.mockResolvedValue(true);
  });

  it('updates only the named Event dress_code and restores null default', async () => {
    const updatePayloads: { table: string; payload: unknown }[] = [];
    fromMock.mockImplementation((table: string) => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            single: () => ({
              throwOnError: async () => ({ data: { id: occasionId } }),
            }),
          }),
        }),
      }),
      update: (payload: unknown) => {
        updatePayloads.push({ table, payload });
        return {
          eq: () => ({
            eq: () => ({
              select: () => ({
                single: () => ({
                  throwOnError: async () => ({ data: { id: occasionId } }),
                }),
              }),
            }),
            select: () => ({
              single: () => ({
                throwOnError: async () => ({ data: { id: weddingId } }),
              }),
            }),
          }),
        };
      },
    }));

    const custom = {
      title: 'Cocktail Sparkle',
      summary: 'Evening wear',
      color_palette: ['#112233'],
      women: { description: 'Dress', photo_media_ids: [photoA] },
      men: { description: 'Suit', photo_media_ids: [photoB] },
    };
    const res1 = await saveEvents(weddingId, {
      kind: 'dress',
      event: occasionId,
      value: custom,
    });
    expect(res1.error).toBeUndefined();
    expect(verifyMediaMock).toHaveBeenCalledWith(
      expect.anything(),
      weddingId,
      'dress_code',
      [photoA, photoB],
    );
    expect(updatePayloads[0]).toEqual({
      table: 'occasions',
      payload: { dress_code: custom },
    });
    expect(invalidateMock).toHaveBeenCalledWith([
      `wedding:${weddingId}`,
      'wedding-slug:demo',
    ]);

    const res2 = await saveEvents(weddingId, {
      kind: 'dress',
      event: occasionId,
      value: null,
    });
    expect(res2.error).toBeUndefined();
    expect(updatePayloads[1]).toEqual({
      table: 'occasions',
      payload: { dress_code: null },
    });
  });

  it('updates only weddings.default_dress_code when event is omitted and rejects duplicate or unverified photos', async () => {
    const updatePayloads: { table: string; payload: unknown }[] = [];
    fromMock.mockImplementation((table: string) => ({
      update: (payload: unknown) => {
        updatePayloads.push({ table, payload });
        return {
          eq: () => ({
            select: () => ({
              single: () => ({
                throwOnError: async () => ({ data: { id: weddingId } }),
              }),
            }),
          }),
        };
      },
    }));

    const shared = {
      title: 'Garden Pastel',
      summary: 'Soft colors',
      color_palette: ['#d8bd94'],
      women: { photo_media_ids: [photoA] },
      men: { photo_media_ids: [photoB] },
    };
    const ok = await saveEvents(weddingId, { kind: 'dress', value: shared });
    expect(ok.error).toBeUndefined();
    expect(updatePayloads).toEqual([
      { table: 'weddings', payload: { default_dress_code: shared } },
    ]);

    const dup = await saveEvents(weddingId, {
      kind: 'dress',
      value: {
        color_palette: [],
        women: { photo_media_ids: [photoA] },
        men: { photo_media_ids: [photoA] },
      },
    });
    expect(dup.error).toMatch(/distinct inspiration photos/i);

    verifyMediaMock.mockResolvedValueOnce(false);
    const badMedia = await saveEvents(weddingId, {
      kind: 'dress',
      value: shared,
    });
    expect(badMedia.error).toBeTruthy();
  });
});

describe('saveEvents countdown pin command (#130)', () => {
  function mockOccasion(row: { id: string; start_at: string }) {
    fromMock.mockReturnValue({
      select: () => ({
        eq: () => ({
          eq: () => ({
            single: () => ({
              throwOnError: async () => ({ data: row }),
            }),
          }),
        }),
      }),
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    getWeddingMock.mockResolvedValue({
      wedding: { slug: 'demo', default_timezone: 'Asia/Jakarta' },
      role: 'owner',
    });
    rpcMock.mockReturnValue({
      throwOnError: async () => ({ data: null }),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('rejects pinning an event at its exact start instant or in the past even if ongoing', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2030-06-15T11:00:00Z'));

    mockOccasion({ id: occasionId, start_at: '2030-06-15T11:00:00Z' });
    const exact = await saveEvents(weddingId, {
      kind: 'pin',
      event: occasionId,
    });
    expect(exact.error).toBe(
      'Only upcoming events can be pinned to the countdown.',
    );
    expect(rpcMock).not.toHaveBeenCalled();
    expect(invalidateMock).not.toHaveBeenCalled();

    mockOccasion({ id: occasionId, start_at: '2030-06-15T10:30:00Z' });
    const past = await saveEvents(weddingId, {
      kind: 'pin',
      event: occasionId,
    });
    expect(past.error).toBe(
      'Only upcoming events can be pinned to the countdown.',
    );
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it('pins a strictly future event via pin_countdown_occasion RPC and invalidates caches', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2030-06-15T10:59:59Z'));

    mockOccasion({ id: occasionId, start_at: '2030-06-15T11:00:00Z' });
    const result = await saveEvents(weddingId, {
      kind: 'pin',
      event: occasionId,
    });
    expect(result.error).toBeUndefined();
    expect(rpcMock).toHaveBeenCalledWith('pin_countdown_occasion', {
      p_wedding_id: weddingId,
      p_occasion_id: occasionId,
    });
    expect(invalidateMock).toHaveBeenCalledWith([
      `wedding:${weddingId}`,
      'wedding-slug:demo',
    ]);
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it('clears the countdown pin with null occasion id without disabling the feature', async () => {
    const result = await saveEvents(weddingId, {
      kind: 'pin',
      event: undefined,
    });
    expect(result.error).toBeUndefined();
    expect(rpcMock).toHaveBeenCalledWith('pin_countdown_occasion', {
      p_wedding_id: weddingId,
      p_occasion_id: null,
    });
    expect(invalidateMock).toHaveBeenCalledTimes(1);
  });

  it('maps database Event already started rejection to a clear user message', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2030-06-15T10:59:59Z'));

    mockOccasion({ id: occasionId, start_at: '2030-06-15T11:00:00Z' });
    rpcMock.mockReturnValue({
      throwOnError: async () => {
        throw Object.assign(new Error('Event already started'), {
          code: 'P0001',
          message: 'Event already started',
        });
      },
    });

    const result = await saveEvents(weddingId, {
      kind: 'pin',
      event: occasionId,
    });
    expect(result.error).toBe(
      'Only upcoming events can be pinned to the countdown.',
    );
    expect(invalidateMock).not.toHaveBeenCalled();
  });
});
