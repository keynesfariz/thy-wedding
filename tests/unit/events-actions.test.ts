import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpcMock, fromMock, getWeddingMock, invalidateMock, refreshMock } =
  vi.hoisted(() => ({
    rpcMock: vi.fn(),
    fromMock: vi.fn(),
    getWeddingMock: vi.fn(),
    invalidateMock: vi.fn(),
    refreshMock: vi.fn(),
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
