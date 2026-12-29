import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getWedding: vi.fn(),
  createSupabaseServerClient: vi.fn(),
  invalidateImmediate: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  getWedding: mocks.getWedding,
}));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: mocks.createSupabaseServerClient,
}));

vi.mock('@/lib/cache/tags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/cache/tags')>();
  return {
    ...actual,
    invalidateImmediate: mocks.invalidateImmediate,
  };
});

import {
  WISH_REPLY_MAX_LENGTH,
  groupWishesByStatus,
  sanitizeCoupleReply,
  shouldShowBurstQuarantineBanner,
} from '@/lib/wishes/moderation';
import {
  wishQueueParser,
  wishQueueValues,
  wishesQueueHref,
} from '@/lib/wishes/queue';
import {
  deleteWish,
  moderateWish,
  saveCoupleReply,
  updateWishSettings,
} from '@/lib/wishes/actions';
import { cacheTags } from '@/lib/cache/tags';

const WEDDING_ID = '019c0000-0000-7000-8000-000000000010';
const WISH_ID = '019c0000-0000-7000-8000-000000000020';

describe('wishes moderation domain helpers', () => {
  it('sanitizes couple replies by stripping control and invisible characters while preserving line breaks', () => {
    expect(
      sanitizeCoupleReply(
        '  Thank\u200B you\u202E!\r\n\r\n\r\nSee you soon\x00  ',
      ),
    ).toBe('Thank you!\n\nSee you soon');
    expect(sanitizeCoupleReply('   \u200B\t  ')).toBeNull();
  });

  it('detects burst-quarantine alert banner condition accurately', () => {
    expect(
      shouldShowBurstQuarantineBanner({ wishes_require_approval: false }, 1),
    ).toBe(true);
    expect(
      shouldShowBurstQuarantineBanner({ wishes_require_approval: false }, 0),
    ).toBe(false);
    expect(
      shouldShowBurstQuarantineBanner({ wishes_require_approval: true }, 5),
    ).toBe(false);
  });

  it('groups wishes by moderation status preserving newest-first order', () => {
    const grouped = groupWishesByStatus([
      { id: '1', moderation_status: 'approved' as const },
      { id: '2', moderation_status: 'pending' as const },
      { id: '3', moderation_status: 'approved' as const },
      { id: '4', moderation_status: 'hidden' as const },
    ]);

    expect(grouped.approved.map((w) => w.id)).toEqual(['1', '3']);
    expect(grouped.pending.map((w) => w.id)).toEqual(['2']);
    expect(grouped.hidden.map((w) => w.id)).toEqual(['4']);
  });

  it('builds stable queue deep links and falls back invalid queue values to approved', () => {
    expect(wishQueueValues).toEqual(['approved', 'pending', 'hidden']);
    expect(wishesQueueHref(WEDDING_ID)).toBe(
      `/dashboard/weddings/${WEDDING_ID}/wishes`,
    );
    expect(wishesQueueHref(WEDDING_ID, 'approved')).toBe(
      `/dashboard/weddings/${WEDDING_ID}/wishes`,
    );
    expect(wishesQueueHref(WEDDING_ID, 'pending')).toBe(
      `/dashboard/weddings/${WEDDING_ID}/wishes?queue=pending`,
    );
    expect(wishesQueueHref(WEDDING_ID, 'hidden')).toBe(
      `/dashboard/weddings/${WEDDING_ID}/wishes?queue=hidden`,
    );
    expect(wishQueueParser.parse('pending')).toBe('pending');
    expect(wishQueueParser.parse('settings')).toBeNull();
  });
});

function createDbMock(handlers: {
  featureEnabled?: boolean;
  updateWeddingError?: { message: string } | null;
  wishRow?: Record<string, unknown> | null;
  wishError?: { message: string } | null;
}) {
  return {
    from: vi.fn((table: string) => {
      if (table === 'wedding_features') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { enabled: handlers.featureEnabled ?? true },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      if (table === 'weddings') {
        return {
          update: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({
              error: handlers.updateWeddingError ?? null,
            }),
          }),
        };
      }
      if (table === 'wishes') {
        const result = {
          data: handlers.wishRow ?? null,
          error: handlers.wishError ?? null,
        };
        const chain = {
          eq: vi.fn().mockReturnThis(),
          select: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue(result),
          }),
        };
        return {
          update: vi.fn().mockReturnValue(chain),
          delete: vi.fn().mockReturnValue(chain),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    }),
  };
}

describe('wishes server actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getWedding.mockResolvedValue({
      wedding: { id: WEDDING_ID, slug: 'sam-alex' },
      role: 'owner',
    });
  });

  it('persists wish settings and invalidates wedding and wishes tags immediately', async () => {
    const db = createDbMock({ featureEnabled: true });
    mocks.createSupabaseServerClient.mockResolvedValue(db);

    const res = await updateWishSettings(WEDDING_ID, {
      wishes_require_approval: true,
      wishes_token_only: true,
    });

    expect(res).toEqual({ ok: true });
    expect(mocks.invalidateImmediate).toHaveBeenCalledWith([
      cacheTags.wedding(WEDDING_ID),
      cacheTags.weddingWishes(WEDDING_ID),
    ]);
  });

  it('blocks enabling wishes_token_only when Smart RSVP is disabled', async () => {
    const db = createDbMock({ featureEnabled: false });
    mocks.createSupabaseServerClient.mockResolvedValue(db);

    const res = await updateWishSettings(WEDDING_ID, {
      wishes_token_only: true,
    });

    expect(res.ok).toBe(false);
    expect(mocks.invalidateImmediate).not.toHaveBeenCalled();
  });

  it('allows disabling wishes_token_only even when Smart RSVP is disabled', async () => {
    const db = createDbMock({ featureEnabled: false });
    mocks.createSupabaseServerClient.mockResolvedValue(db);

    const res = await updateWishSettings(WEDDING_ID, {
      wishes_token_only: false,
    });

    expect(res).toEqual({ ok: true });
    expect(mocks.invalidateImmediate).toHaveBeenCalledWith([
      cacheTags.wedding(WEDDING_ID),
      cacheTags.weddingWishes(WEDDING_ID),
    ]);
  });

  it('approves or hides a wish and invalidates weddingWishes immediately', async () => {
    const db = createDbMock({
      wishRow: { id: WISH_ID, moderation_status: 'approved' },
    });
    mocks.createSupabaseServerClient.mockResolvedValue(db);

    const res = await moderateWish(WEDDING_ID, {
      wishId: WISH_ID,
      status: 'approved',
    });

    expect(res).toEqual({ ok: true });
    expect(mocks.invalidateImmediate).toHaveBeenCalledWith(
      cacheTags.weddingWishes(WEDDING_ID),
    );
  });

  it('returns an error when moderating a non-existent wish', async () => {
    const db = createDbMock({ wishRow: null });
    mocks.createSupabaseServerClient.mockResolvedValue(db);

    const res = await moderateWish(WEDDING_ID, {
      wishId: WISH_ID,
      status: 'hidden',
    });

    expect(res.ok).toBe(false);
    expect(mocks.invalidateImmediate).not.toHaveBeenCalled();
  });

  it('deletes a wish and invalidates weddingWishes immediately', async () => {
    const db = createDbMock({ wishRow: { id: WISH_ID } });
    mocks.createSupabaseServerClient.mockResolvedValue(db);

    const res = await deleteWish(WEDDING_ID, { wishId: WISH_ID });

    expect(res).toEqual({ ok: true });
    expect(mocks.invalidateImmediate).toHaveBeenCalledWith(
      cacheTags.weddingWishes(WEDDING_ID),
    );
  });

  it('saves, clears, and enforces 500-char limit on couple replies', async () => {
    const db = createDbMock({
      wishRow: {
        id: WISH_ID,
        couple_reply: 'Thank you so much!',
        couple_replied_at: '2026-12-21T08:00:00.000Z',
      },
    });
    mocks.createSupabaseServerClient.mockResolvedValue(db);

    const saved = await saveCoupleReply(WEDDING_ID, {
      wishId: WISH_ID,
      reply: '  Thank you so much!\u200B  ',
    });
    expect(saved).toEqual({
      ok: true,
      coupleReply: 'Thank you so much!',
      coupleRepliedAt: '2026-12-21T08:00:00.000Z',
    });
    expect(mocks.invalidateImmediate).toHaveBeenCalledWith(
      cacheTags.weddingWishes(WEDDING_ID),
    );

    vi.clearAllMocks();
    const tooLong = await saveCoupleReply(WEDDING_ID, {
      wishId: WISH_ID,
      reply: 'a'.repeat(WISH_REPLY_MAX_LENGTH + 1),
    });
    expect(tooLong.ok).toBe(false);
    expect(mocks.invalidateImmediate).not.toHaveBeenCalled();

    const clearDb = createDbMock({
      wishRow: {
        id: WISH_ID,
        couple_reply: null,
        couple_replied_at: null,
      },
    });
    mocks.createSupabaseServerClient.mockResolvedValue(clearDb);

    const cleared = await saveCoupleReply(WEDDING_ID, {
      wishId: WISH_ID,
      reply: '   ',
    });
    expect(cleared).toEqual({
      ok: true,
      coupleReply: null,
      coupleRepliedAt: null,
    });
  });
});
