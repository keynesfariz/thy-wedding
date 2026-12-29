import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockGetWedding,
  mockCreateClient,
  mockInvalidateImmediate,
  mockRefresh,
} = vi.hoisted(() => ({
  mockGetWedding: vi.fn(),
  mockCreateClient: vi.fn(),
  mockInvalidateImmediate: vi.fn(),
  mockRefresh: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  getWedding: (...args: unknown[]) => mockGetWedding(...args),
}));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: (...args: unknown[]) => mockCreateClient(...args),
}));
vi.mock('@/lib/cache/tags', () => ({
  invalidateImmediate: (...args: unknown[]) => mockInvalidateImmediate(...args),
  cacheTags: {
    wedding: (id: string) => `wedding:${id}`,
    weddingSlug: (slug: string) => `wedding-slug:${slug}`,
  },
}));
vi.mock('next/cache', () => ({
  refresh: (...args: unknown[]) => mockRefresh(...args),
}));

import { saveEvents } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/actions';

const WEDDING_ID = '00000000-0000-4000-8000-000000000101';
const EVENT_ID = '00000000-0000-4000-8000-000000000201';
const MEAL_ID = '00000000-0000-4000-8000-000000000301';
const MEAL_ID_2 = '00000000-0000-4000-8000-000000000302';

type EqCall = [string, unknown];

function makeDb(handlers: {
  updateResult?: { data: unknown; error: unknown };
  deleteResult?: { data: unknown; error: unknown };
  insertResult?: { data: unknown; error: unknown };
  rpcResult?: { error: unknown };
}) {
  const eqCalls: EqCall[] = [];
  const isCalls: EqCall[] = [];
  const rpc = vi.fn(() => ({
    throwOnError: async () => {
      if (handlers.rpcResult?.error) throw handlers.rpcResult.error;
      return { data: null, error: null };
    },
  }));

  const from = vi.fn((table: string) => {
    if (table === 'occasions') {
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              single: () => ({
                throwOnError: async () => ({
                  data: { id: EVENT_ID },
                  error: null,
                }),
              }),
            }),
          }),
        }),
      };
    }

    if (table === 'occasion_meal_options') {
      const makeChain = (result: { data: unknown; error: unknown }) => {
        const chain = {
          eq(col: string, val: unknown) {
            eqCalls.push([col, val]);
            return chain;
          },
          is(col: string, val: unknown) {
            isCalls.push([col, val]);
            return chain;
          },
          select() {
            return chain;
          },
          maybeSingle: async () => result,
          single: () => ({
            throwOnError: async () => {
              if (result.error) throw result.error;
              return result;
            },
          }),
        };
        return chain;
      };

      return {
        update: () =>
          makeChain(
            handlers.updateResult ?? { data: { id: MEAL_ID }, error: null },
          ),
        delete: () =>
          makeChain(
            handlers.deleteResult ?? { data: { id: MEAL_ID }, error: null },
          ),
        select: () => ({
          eq: () => ({
            eq: () => ({
              order: () => ({
                limit: () => ({
                  throwOnError: async () => ({
                    data: [{ sort_order: 1 }],
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        }),
        insert: () =>
          makeChain(
            handlers.insertResult ?? { data: { id: MEAL_ID }, error: null },
          ),
      };
    }

    throw new Error(`Unexpected table ${table}`);
  });

  return { db: { from, rpc }, eqCalls, isCalls, rpc };
}

beforeEach(() => {
  mockGetWedding.mockReset();
  mockCreateClient.mockReset();
  mockInvalidateImmediate.mockReset();
  mockRefresh.mockReset();
  mockGetWedding.mockResolvedValue({
    wedding: {
      id: WEDDING_ID,
      slug: 'demo',
      default_timezone: 'Asia/Jakarta',
    },
    role: 'owner',
  });
});

describe('saveEvents meal stale-write and reorder protection (#128)', () => {
  it('checks expected previous fields on meal update and rejects stale writes', async () => {
    const { db, eqCalls, isCalls } = makeDb({
      updateResult: { data: null, error: null },
    });
    mockCreateClient.mockResolvedValue(db);

    const result = await saveEvents(WEDDING_ID, {
      kind: 'meal',
      event: EVENT_ID,
      option: MEAL_ID,
      value: {
        label: 'Beef Rendang',
        description: 'Slow-cooked',
        is_active: false,
      },
      expected: {
        label: 'Beef',
        description: null,
        is_active: true,
      },
    });

    expect(eqCalls).toContainEqual(['label', 'Beef']);
    expect(eqCalls).toContainEqual(['is_active', true]);
    expect(isCalls).toContainEqual(['description', null]);
    expect(result.error).toMatch(/changed elsewhere|refresh/i);
    expect(mockInvalidateImmediate).not.toHaveBeenCalled();
  });

  it('rejects stale meal removal when expected snapshot no longer matches', async () => {
    const { db } = makeDb({
      deleteResult: { data: null, error: null },
    });
    mockCreateClient.mockResolvedValue(db);

    const result = await saveEvents(WEDDING_ID, {
      kind: 'removeMeal',
      event: EVENT_ID,
      option: MEAL_ID,
      expected: {
        label: 'Beef',
        description: 'Spicy',
        is_active: true,
      },
    });

    expect(result.error).toMatch(/changed elsewhere|refresh/i);
    expect(mockInvalidateImmediate).not.toHaveBeenCalled();
  });

  it('prevents duplicate meal creation when the same id is submitted twice', async () => {
    const { db } = makeDb({
      insertResult: { data: null, error: { code: '23505' } },
    });
    mockCreateClient.mockResolvedValue(db);

    const result = await saveEvents(WEDDING_ID, {
      kind: 'meal',
      event: EVENT_ID,
      clientId: MEAL_ID,
      value: {
        label: 'Vegan Bowl',
        description: '',
        is_active: true,
      },
    });

    expect(result.error).toMatch(/already saved/i);
    expect(mockInvalidateImmediate).not.toHaveBeenCalled();
  });

  it('reorders meals within an occasion via reorder_events RPC', async () => {
    const { db, rpc } = makeDb({});
    mockCreateClient.mockResolvedValue(db);

    const result = await saveEvents(WEDDING_ID, {
      kind: 'order',
      event: EVENT_ID,
      ids: [MEAL_ID_2, MEAL_ID],
    });

    expect(result.error).toBeUndefined();
    expect(rpc).toHaveBeenCalledWith('reorder_events', {
      p_wedding_id: WEDDING_ID,
      p_occasion_id: EVENT_ID,
      p_ids: [MEAL_ID_2, MEAL_ID],
    });
    expect(mockInvalidateImmediate).toHaveBeenCalledTimes(1);
  });
});
