import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildWishDedupeKey,
  capWishAuthorName,
  containsBlockedLink,
  decodeWishCursor,
  encodeWishCursor,
  sanitizeWishAuthorName,
  sanitizeWishMessage,
} from '@/lib/wishes/guest';
import { resetInMemoryRateLimitStore } from '@/lib/rate-limit';

const revalidateTagMock = vi.fn();

vi.mock('next/cache', () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidateTag: (...args: unknown[]) => revalidateTagMock(...args),
  updateTag: vi.fn(),
}));

interface MockWeddingRow {
  id: string;
  slug: string;
  locale: 'id' | 'en';
  status: string;
  is_paid: boolean;
  wishes_token_only: boolean;
  wishes_require_approval: boolean;
  wedding_features: Array<{
    feature_key: string;
    enabled: boolean;
    is_paid_feature: boolean;
    billing_status: string;
  }>;
}

interface MockGuestRow {
  id: string;
  wedding_id: string;
  display_name: string;
  rsvp_token: string;
}

interface InsertedWish {
  wedding_id: string;
  guest_id: string | null;
  author_name: string;
  message: string;
  moderation_status: string;
}

const state: {
  weddings: Map<string, MockWeddingRow>;
  guests: MockGuestRow[];
  attendingGuestIds: Set<string>;
  insertedWishes: InsertedWish[];
} = {
  weddings: new Map(),
  guests: [],
  attendingGuestIds: new Set(),
  insertedWishes: [],
};

function makeAdminMock() {
  return {
    from(table: string) {
      if (table === 'weddings') {
        const filters: Record<string, unknown> = {};
        const builder = {
          select: () => builder,
          eq(col: string, val: unknown) {
            filters[col] = val;
            return builder;
          },
          async maybeSingle() {
            const w = state.weddings.get(String(filters.slug));
            if (
              !w ||
              (filters.status !== undefined && w.status !== filters.status) ||
              (filters.is_paid !== undefined && w.is_paid !== filters.is_paid)
            ) {
              return { data: null, error: null };
            }
            return { data: w, error: null };
          },
        };
        return builder;
      }

      if (table === 'guests') {
        const filters: Record<string, unknown> = {};
        const builder = {
          select: () => builder,
          eq(col: string, val: unknown) {
            filters[col] = val;
            return builder;
          },
          async maybeSingle() {
            const found = state.guests.find(
              (g) =>
                g.wedding_id === filters.wedding_id &&
                g.rsvp_token === filters.rsvp_token,
            );
            return { data: found ?? null, error: null };
          },
        };
        return builder;
      }

      if (table === 'guest_occasion_rsvps') {
        const filters: Record<string, unknown> = {};
        const builder = {
          select: () => builder,
          eq(col: string, val: unknown) {
            filters[col] = val;
            return builder;
          },
          limit: () => builder,
          async maybeSingle() {
            const isAttending =
              filters.status === 'attending' &&
              state.attendingGuestIds.has(String(filters.guest_id));
            return {
              data: isAttending ? { id: 'rsvp-1' } : null,
              error: null,
            };
          },
        };
        return builder;
      }

      if (table === 'wishes') {
        return {
          insert(payload: InsertedWish) {
            state.insertedWishes.push(payload);
            return {
              select: () => ({
                async single() {
                  return {
                    data: {
                      id: '00000000-0000-4000-8000-000000000001',
                      author_name: payload.author_name,
                      message: payload.message,
                      couple_reply: null,
                      couple_replied_at: null,
                      created_at: '2026-12-21T08:00:00.000Z',
                    },
                    error: null,
                  };
                },
              }),
            };
          },
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    },
    rpc(name: string) {
      if (name === 'invitation_fingerprints') {
        return {
          throwOnError: async () => ({ data: [] }),
        };
      }
      throw new Error(`Unexpected rpc: ${name}`);
    },
  };
}

vi.mock('@/lib/supabase/admin', () => ({
  createSupabaseAdminClient: () => makeAdminMock(),
}));

import { POST } from '@/app/api/guest/wishes/route';

const WEDDING_ID = '11111111-1111-4111-8111-111111111111';
const WEDDING_SLUG = 'nadia-bima';
const VALID_TOKEN = 'AbCdEf123456';
const GUEST_ID = '22222222-2222-4222-8222-222222222222';

function seedWedding(overrides: Partial<MockWeddingRow> = {}) {
  state.weddings.set(WEDDING_SLUG, {
    id: WEDDING_ID,
    slug: WEDDING_SLUG,
    locale: 'en',
    status: 'published',
    is_paid: true,
    wishes_token_only: false,
    wishes_require_approval: false,
    wedding_features: [
      {
        feature_key: 'wishes',
        enabled: true,
        is_paid_feature: true,
        billing_status: 'paid',
      },
    ],
    ...overrides,
  });
}

function postWish(body: Record<string, unknown>, ip = '203.0.113.10') {
  return POST(
    new Request('http://localhost/api/guest/wishes', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-real-ip': ip,
      },
      body: JSON.stringify({
        slug: WEDDING_SLUG,
        authorName: 'Budi Santoso',
        message: 'Selamat menempuh hidup baru!',
        clientMountedAtMs: Date.now() - 5000,
        ...body,
      }),
    }),
  );
}

describe('wish plain-text hygiene, link blocking, and cursor codec', () => {
  it('strips invisible/control characters and caps authoritative display names to 80 code points', () => {
    expect(sanitizeWishAuthorName('  \u200BBudi\u0007   Santoso\u202E  ')).toBe(
      'Budi Santoso',
    );
    const longName = 'A'.repeat(110);
    expect(capWishAuthorName(longName)).toHaveLength(80);
    expect(
      sanitizeWishMessage('  Baris 1\u200B\r\n\r\n\r\n\r\nBaris   2  '),
    ).toBe('Baris 1\n\nBaris 2');
  });

  it('rejects URLs and bare promotional domains (judol) while allowing normal wedding wishes', () => {
    for (const spam of [
      'Cek https://gacor88.com sekarang',
      'Kunjungi http://example.org/promo',
      'Main di www.slotmaxwin.net yuk',
      'Daftar sekarang di slot88.vip pasti jp',
      'Promo keren di judol.co.id hari ini',
      'Hubungi wa.me/6281234567890 untuk bonus',
      'Klik linktr.ee/promosi88',
    ]) {
      expect(containsBlockedLink(spam), spam).toBe(true);
    }

    for (const clean of [
      'Selamat menempuh hidup baru! Semoga langgeng selalu.',
      'Happy wedding Dr. Budi & Mrs. Sari! Wishing you joy.',
      'Doa terbaik untuk kalian berdua, Rp 1.000.000 kebahagiaan!',
    ]) {
      expect(containsBlockedLink(clean), clean).toBe(false);
    }
  });

  it('round-trips cursors and rejects malformed cursors', () => {
    const cursor = encodeWishCursor(
      '2026-12-21T08:00:00.000Z',
      '11111111-1111-4111-8111-111111111111',
    );
    expect(decodeWishCursor(cursor)).toEqual({
      createdAt: '2026-12-21T08:00:00.000Z',
      id: '11111111-1111-4111-8111-111111111111',
    });
    expect(decodeWishCursor('not-valid-cursor')).toBeNull();
  });

  it('produces identical dedupe keys for case and whitespace variations', () => {
    expect(buildWishDedupeKey('w1', 'Budi', 'Selamat  ya!')).toBe(
      buildWishDedupeKey('w1', '  budi ', 'selamat ya!'),
    );
  });
});

describe('POST /api/guest/wishes adversarial spam defense', () => {
  beforeEach(() => {
    resetInMemoryRateLimitStore();
    revalidateTagMock.mockReset();
    state.weddings.clear();
    state.guests = [];
    state.attendingGuestIds.clear();
    state.insertedWishes = [];
    seedWedding();
  });

  it('silently returns fake 201 with zero DB inserts and non-PII abuse log when honeypot is filled', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const res = await postWish({ website: 'https://bot.example' });
      expect(res.status).toBe(201);
      expect(state.insertedWishes).toHaveLength(0);
      expect(revalidateTagMock).not.toHaveBeenCalled();

      expect(warnSpy).toHaveBeenCalledTimes(1);
      const logStr = String(warnSpy.mock.calls[0]?.[0]);
      const parsed = JSON.parse(logStr) as Record<string, unknown>;
      expect(parsed).toMatchObject({
        event: 'wish_honeypot_triggered',
        weddingId: WEDDING_ID,
        path: '/api/guest/wishes',
      });
      expect(logStr).not.toContain('203.0.113.10');
      expect(logStr).not.toContain('Budi Santoso');
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('rejects instantaneous bot submissions failing the client-mount dwell check', async () => {
    const res = await postWish({ clientMountedAtMs: Date.now() - 200 });
    expect(res.status).toBe(422);
    expect(state.insertedWishes).toHaveLength(0);
  });

  it('rejects URLs and bare domains with localized 422 and zero DB writes', async () => {
    const res = await postWish({
      message: 'Main slot di gacor88.xyz sekarang!',
    });
    expect(res.status).toBe(422);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe('links_not_allowed');
    expect(state.insertedWishes).toHaveLength(0);
  });

  it('returns localized 409 Conflict on duplicate wish within 10 minutes', async () => {
    const first = await postWish({});
    expect(first.status).toBe(201);
    expect(revalidateTagMock).toHaveBeenCalledWith(
      `wedding-wishes:${WEDDING_ID}`,
      'max',
    );

    const duplicate = await postWish({
      authorName: '  budi   santoso ',
      message: 'selamat menempuh hidup baru!',
    });
    expect(duplicate.status).toBe(409);
    const body = (await duplicate.json()) as { error: { code: string } };
    expect(body.error.code).toBe('duplicate_wish');
    expect(state.insertedWishes).toHaveLength(1);
  });

  it('enforces 5 / 15m per-Wedding and 15 / 15m per-IP 429 rate limits with Retry-After', async () => {
    for (let i = 0; i < 5; i++) {
      const res = await postWish(
        { message: `Unique wish number ${i}` },
        '198.51.100.77',
      );
      expect(res.status).toBe(201);
    }

    const sixth = await postWish(
      { message: 'Unique wish number 6' },
      '198.51.100.77',
    );
    expect(sixth.status).toBe(429);
    expect(Number(sixth.headers.get('Retry-After'))).toBeGreaterThanOrEqual(1);
    expect(sixth.headers.get('Referrer-Policy')).toBe('no-referrer');

    // Verify 15 / 15m per-IP limit across 4 distinct weddings from one shared IP
    resetInMemoryRateLimitStore();
    const sharedIp = '198.51.100.88';
    for (let w = 0; w < 4; w++) {
      const slug = `wedding-${w}`;
      state.weddings.set(slug, {
        id: `11111111-1111-4111-8111-11111111110${w}`,
        slug,
        locale: 'id',
        status: 'published',
        is_paid: true,
        wishes_token_only: false,
        wishes_require_approval: false,
        wedding_features: [
          {
            feature_key: 'wishes',
            enabled: true,
            is_paid_feature: true,
            billing_status: 'paid',
          },
        ],
      });
    }

    for (let i = 0; i < 15; i++) {
      const slug = `wedding-${Math.floor(i / 5)}`;
      const res = await postWish(
        { slug, message: `Cross-wedding wish ${i}` },
        sharedIp,
      );
      expect(res.status).toBe(201);
    }

    const sixteenth = await postWish(
      { slug: 'wedding-3', message: 'Over IP limit' },
      sharedIp,
    );
    expect(sixteenth.status).toBe(429);
    const body = (await sixteenth.json()) as {
      error: { code: string; message: string };
    };
    expect(body.error.code).toBe('rate_limited');
    expect(body.error.message).toMatch(/terlalu banyak/i);
  });

  it('binds authoritative display_name capped to 80 chars and enforces wishes_token_only', async () => {
    seedWedding({ wishes_token_only: true });
    const longGuestName = 'P'.repeat(95);
    state.guests.push({
      id: GUEST_ID,
      wedding_id: WEDDING_ID,
      display_name: longGuestName,
      rsvp_token: VALID_TOKEN,
    });
    state.attendingGuestIds.add(GUEST_ID);

    const tokenless = await postWish({});
    expect(tokenless.status).toBe(403);
    expect(state.insertedWishes).toHaveLength(0);

    const withToken = await postWish({
      rsvpToken: VALID_TOKEN,
      authorName: 'Spoofed Name',
    });
    expect(withToken.status).toBe(201);
    expect(state.insertedWishes).toHaveLength(1);
    expect(state.insertedWishes[0]).toMatchObject({
      guest_id: GUEST_ID,
      author_name: 'P'.repeat(80),
      moderation_status: 'approved',
    });
    const body = (await withToken.json()) as {
      wish: { is_attending: boolean; author_name: string };
    };
    expect(body.wish.is_attending).toBe(true);
    expect(body.wish.author_name).toHaveLength(80);
  });

  it('stealth-quarantines >20/10m tokenless bursts to pending with identical copy while valid tokens still publish as approved', async () => {
    state.guests.push({
      id: GUEST_ID,
      wedding_id: WEDDING_ID,
      display_name: 'Verified Guest',
      rsvp_token: VALID_TOKEN,
    });

    // Get the exact pre-moderation copy for comparison
    seedWedding({ wishes_require_approval: true });
    const preModRes = await postWish(
      { message: 'Pre-moderation message' },
      '203.0.113.1',
    );
    expect(preModRes.status).toBe(201);
    const preModBody = (await preModRes.json()) as {
      ok: boolean;
      status: string;
      message: string;
    };

    // Switch back to auto-approve and send 20 tokenless wishes from distinct IPs
    resetInMemoryRateLimitStore();
    revalidateTagMock.mockReset();
    state.insertedWishes = [];
    seedWedding({ wishes_require_approval: false });

    for (let i = 0; i < 20; i++) {
      const res = await postWish(
        { authorName: `Guest ${i}`, message: `Congrats ${i}` },
        `203.0.113.${10 + i}`,
      );
      expect(res.status).toBe(201);
    }
    expect(
      state.insertedWishes.every((w) => w.moderation_status === 'approved'),
    ).toBe(true);

    // 21st tokenless wish is stealth-quarantined to pending with identical copy
    revalidateTagMock.mockReset();
    const quarantinedRes = await postWish(
      { authorName: 'Burst Guest', message: 'Congrats 21' },
      '203.0.113.99',
    );
    expect(quarantinedRes.status).toBe(201);
    const quarantinedBody = (await quarantinedRes.json()) as {
      ok: boolean;
      status: string;
      message: string;
    };
    expect(quarantinedBody).toEqual(preModBody);
    expect(state.insertedWishes[20]?.moderation_status).toBe('pending');
    expect(revalidateTagMock).not.toHaveBeenCalled();

    // Valid RSVP Token holder bypasses burst quarantine and publishes directly as approved
    const verifiedRes = await postWish(
      {
        rsvpToken: VALID_TOKEN,
        message: 'Verified guest congratulates you!',
      },
      '203.0.113.100',
    );
    expect(verifiedRes.status).toBe(201);
    expect(state.insertedWishes[21]).toMatchObject({
      guest_id: GUEST_ID,
      moderation_status: 'approved',
    });
    expect(revalidateTagMock).toHaveBeenCalledWith(
      `wedding-wishes:${WEDDING_ID}`,
      'max',
    );
  });
});
