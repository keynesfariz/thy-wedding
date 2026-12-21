import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cacheTags } from '@/lib/cache/tags';

const mocks = vi.hoisted(() => ({
  getWedding: vi.fn(),
  invalidateImmediate: vi.fn(),
  refresh: vi.fn(),
  createSupabaseServerClient: vi.fn(),
}));

vi.mock('next/cache', () => ({
  refresh: mocks.refresh,
}));

vi.mock('@/lib/auth/session', () => ({
  getWedding: mocks.getWedding,
}));

vi.mock('@/lib/cache/tags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/cache/tags')>();
  return {
    ...actual,
    invalidateImmediate: mocks.invalidateImmediate,
  };
});

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: mocks.createSupabaseServerClient,
}));

import {
  deleteGuestAction,
  updateGuestAction,
} from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/guests/actions';

const WEDDING_ID = '019c0000-0000-7000-8000-000000000010';
const GUEST_ID = '019c0000-0000-7000-8000-000000000020';

function makeDbMock() {
  const chain = {
    select: () => chain,
    update: () => chain,
    delete: () => chain,
    insert: () => chain,
    eq: () => chain,
    in: () => chain,
    single: () => chain,
    throwOnError: vi.fn().mockResolvedValue({ data: [] }),
  };

  return {
    from: vi.fn().mockReturnValue(chain),
  };
}

describe('Dashboard Guests actions cache invalidation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getWedding.mockResolvedValue({ id: WEDDING_ID });
    mocks.createSupabaseServerClient.mockResolvedValue(makeDbMock());
  });

  it('invalidates both wedding and weddingWishes tags on updateGuestAction', async () => {
    const result = await updateGuestAction(WEDDING_ID, GUEST_ID, {
      display_name: 'Budi Updated',
      phone: null,
      group_label: null,
      occasions: [],
    });

    expect(result).toEqual({});
    expect(mocks.invalidateImmediate).toHaveBeenCalledWith([
      cacheTags.wedding(WEDDING_ID),
      cacheTags.weddingWishes(WEDDING_ID),
    ]);
  });

  it('invalidates both wedding and weddingWishes tags on deleteGuestAction', async () => {
    const result = await deleteGuestAction(WEDDING_ID, GUEST_ID);

    expect(result).toEqual({});
    expect(mocks.invalidateImmediate).toHaveBeenCalledWith([
      cacheTags.wedding(WEDDING_ID),
      cacheTags.weddingWishes(WEDDING_ID),
    ]);
  });
});
