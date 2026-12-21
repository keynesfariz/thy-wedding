import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetInMemoryRateLimitStore } from '@/lib/rate-limit';

const rpcMock = vi.fn();
const maybeSingleMock = vi.fn();
const eqMock = vi.fn();
const selectMock = vi.fn();
const fromMock = vi.fn();

vi.mock('next/cache', () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
}));

vi.mock('@/lib/supabase/admin', () => ({
  createSupabaseAdminClient: () => ({
    rpc: rpcMock,
    from: fromMock,
  }),
}));

import { POST } from '@/app/api/guest/rsvp/route';

const WEDDING_ID = '00000000-0000-0000-0000-000000000101';
const OCCASION_ID = '00000000-0000-0000-0000-000000000201';
const VALID_TOKEN = 'ValidToken01';

function buildRequest(body: unknown, ip = '203.0.113.10') {
  return new Request('http://localhost/api/guest/rsvp', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-real-ip': ip,
    },
    body: JSON.stringify(body),
  });
}

function setupSupabaseMocks({
  wedding = {
    id: WEDDING_ID,
    slug: 'demo-wedding',
    locale: 'id',
    status: 'published',
    is_paid: true,
    wedding_features: [
      { feature_key: 'smart_rsvp', enabled: true, billing_status: 'paid' },
    ],
  } as Record<string, unknown> | null,
  guest = {
    id: '00000000-0000-0000-0000-000000000401',
    display_name: 'Budi',
  } as Record<string, unknown> | null,
  rpcResult = {
    data: [
      {
        occasion_id: OCCASION_ID,
        status: 'attending',
        attending_pax: 2,
        max_pax: 2,
        dietary_notes: null,
        responded_at: '2026-12-21T08:00:00Z',
        meal_selections: [],
      },
    ],
    error: null,
  } as { data: unknown; error: { message: string; code?: string } | null },
} = {}) {
  fromMock.mockImplementation((table: string) => {
    const chain = {
      select: selectMock,
      eq: eqMock,
      maybeSingle: maybeSingleMock,
    };
    selectMock.mockReturnValue(chain);
    eqMock.mockReturnValue(chain);
    maybeSingleMock.mockImplementation(async () => {
      if (table === 'weddings') return { data: wedding, error: null };
      if (table === 'guests') return { data: guest, error: null };
      return { data: null, error: null };
    });
    return chain;
  });

  rpcMock.mockImplementation((fn: string) => {
    if (fn === 'invitation_fingerprints') {
      return {
        throwOnError: async () => ({ data: [] }),
      };
    }
    return Promise.resolve(rpcResult);
  });
}

describe('POST /api/guest/rsvp security & rate limiting', () => {
  beforeEach(() => {
    resetInMemoryRateLimitStore();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns uniform anti-enumeration responses with privacy headers for missing slug, unpaid/draft wedding, disabled smart_rsvp, malformed token, and unknown token', async () => {
    const scenarios = [
      { wedding: null, token: VALID_TOKEN },
      {
        wedding: {
          id: WEDDING_ID,
          slug: 'demo-wedding',
          locale: 'en',
          status: 'draft',
          is_paid: true,
          wedding_features: [
            {
              feature_key: 'smart_rsvp',
              enabled: true,
              billing_status: 'paid',
            },
          ],
        },
        token: VALID_TOKEN,
      },
      {
        wedding: {
          id: WEDDING_ID,
          slug: 'demo-wedding',
          locale: 'id',
          status: 'published',
          is_paid: false,
          wedding_features: [
            {
              feature_key: 'smart_rsvp',
              enabled: true,
              billing_status: 'paid',
            },
          ],
        },
        token: VALID_TOKEN,
      },
      {
        wedding: {
          id: WEDDING_ID,
          slug: 'demo-wedding',
          locale: 'en',
          status: 'published',
          is_paid: true,
          wedding_features: [
            {
              feature_key: 'smart_rsvp',
              enabled: true,
              billing_status: 'unpaid',
            },
          ],
        },
        token: VALID_TOKEN,
      },
      {
        wedding: {
          id: WEDDING_ID,
          slug: 'demo-wedding',
          locale: 'id',
          status: 'published',
          is_paid: true,
          wedding_features: [
            {
              feature_key: 'smart_rsvp',
              enabled: true,
              billing_status: 'paid',
            },
          ],
        },
        token: 'short!',
      },
      {
        wedding: {
          id: WEDDING_ID,
          slug: 'demo-wedding',
          locale: 'id',
          status: 'published',
          is_paid: true,
          wedding_features: [
            {
              feature_key: 'smart_rsvp',
              enabled: true,
              billing_status: 'paid',
            },
          ],
        },
        guest: null,
        token: 'UnknownTok99',
      },
    ];

    const bodies: string[] = [];
    for (const [index, scenario] of scenarios.entries()) {
      setupSupabaseMocks({
        wedding: scenario.wedding,
        guest:
          'guest' in scenario
            ? scenario.guest
            : { id: 'g1', display_name: 'A' },
      });
      const res = await POST(
        buildRequest(
          {
            slug: 'demo-wedding',
            rsvpToken: scenario.token,
            locale: 'en',
            responses: [{ occasionId: OCCASION_ID, status: 'declined' }],
          },
          `198.51.100.${index + 1}`,
        ),
      );
      expect(res.status).toBe(400);
      expect(res.headers.get('referrer-policy')).toBe('no-referrer');
      expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow');
      expect(res.headers.get('cache-control')).toBe('no-store');
      bodies.push(await res.text());
    }

    expect(new Set(bodies).size).toBe(1);
    expect(JSON.parse(bodies[0])).toEqual({
      error: {
        code: 'invalid_invitation',
        message: expect.any(String),
      },
    });
  });

  it('enforces per-token 10/1h limit with localized 429 JSON, Retry-After, and non-PII structured abuse log', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setupSupabaseMocks();

    const rawIp = '203.0.113.77';
    for (let i = 0; i < 10; i++) {
      const res = await POST(
        buildRequest(
          {
            slug: 'demo-wedding',
            rsvpToken: VALID_TOKEN,
            responses: [
              { occasionId: OCCASION_ID, status: 'attending', attendingPax: 2 },
            ],
          },
          rawIp,
        ),
      );
      expect(res.status).toBe(200);
    }

    const throttled = await POST(
      buildRequest(
        {
          slug: 'demo-wedding',
          rsvpToken: VALID_TOKEN,
          responses: [
            { occasionId: OCCASION_ID, status: 'attending', attendingPax: 2 },
          ],
        },
        rawIp,
      ),
    );

    expect(throttled.status).toBe(429);
    expect(Number(throttled.headers.get('retry-after'))).toBeGreaterThanOrEqual(
      1,
    );
    expect(throttled.headers.get('cache-control')).toBe('no-store');
    expect(throttled.headers.get('referrer-policy')).toBe('no-referrer');
    expect(throttled.headers.get('x-robots-tag')).toBe('noindex, nofollow');

    const payload = await throttled.json();
    expect(payload.error.code).toBe('rate_limited');
    expect(payload.error.message).toContain('Terlalu banyak permintaan');

    expect(warnSpy).toHaveBeenCalledTimes(1);
    const logged = String(warnSpy.mock.calls[0][0]);
    expect(logged).not.toContain(rawIp);
    expect(logged).not.toContain(VALID_TOKEN);
    expect(JSON.parse(logged)).toEqual({
      event: 'rsvp_rate_limited',
      bucket: 'rsvpSubmitPerToken',
      ipHash: expect.any(String),
      weddingId: WEDDING_ID,
      path: '/api/guest/rsvp',
    });
  });

  it('allows CGNAT-safe 60/15m IP submissions across distinct tokens and throttles at 61', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    setupSupabaseMocks();
    const sharedIp = '198.51.100.200';

    for (let i = 0; i < 60; i++) {
      const token = `GuestTok${String(i).padStart(4, '0')}`;
      const res = await POST(
        buildRequest(
          {
            slug: 'demo-wedding',
            rsvpToken: token,
            responses: [{ occasionId: OCCASION_ID, status: 'declined' }],
          },
          sharedIp,
        ),
      );
      expect(res.status).toBe(200);
    }

    const blocked = await POST(
      buildRequest(
        {
          slug: 'demo-wedding',
          rsvpToken: 'GuestTok9999',
          responses: [{ occasionId: OCCASION_ID, status: 'declined' }],
        },
        sharedIp,
      ),
    );
    expect(blocked.status).toBe(429);
  });

  it('returns localized validation feedback only for verified valid-token RPC errors', async () => {
    setupSupabaseMocks({
      rpcResult: {
        data: null,
        error: { message: 'meal_sum_mismatch', code: '22023' },
      },
    });

    const res = await POST(
      buildRequest(
        {
          slug: 'demo-wedding',
          rsvpToken: VALID_TOKEN,
          responses: [
            { occasionId: OCCASION_ID, status: 'attending', attendingPax: 2 },
          ],
        },
        '203.0.113.88',
      ),
    );

    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error.code).toBe('meal_sum_mismatch');
    expect(body.error.message).toMatch(/porsi|menu/i);
  });

  it('short-circuits exhausted per-slug invalid-token bucket without hitting Postgres even for a valid token', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ip = '203.0.113.120';

    for (let i = 0; i < 10; i++) {
      setupSupabaseMocks({ guest: null });
      const res = await POST(
        buildRequest(
          {
            slug: 'demo-wedding',
            rsvpToken: `BadToken00${String(i).padStart(2, '0')}`,
            responses: [{ occasionId: OCCASION_ID, status: 'declined' }],
          },
          ip,
        ),
      );
      expect(res.status).toBe(400);
    }

    vi.clearAllMocks();
    setupSupabaseMocks();

    const blocked = await POST(
      buildRequest(
        {
          slug: 'demo-wedding',
          rsvpToken: VALID_TOKEN,
          responses: [{ occasionId: OCCASION_ID, status: 'declined' }],
        },
        ip,
      ),
    );

    expect(blocked.status).toBe(400);
    expect(blocked.headers.get('referrer-policy')).toBe('no-referrer');
    expect(fromMock).not.toHaveBeenCalled();
    expect(rpcMock).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('"event":"invalid_token_throttled"'),
    );
  });

  it('short-circuits exhausted per-IP invalid-token bucket before querying Postgres for unknown slugs', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ip = '203.0.113.121';

    for (let i = 0; i < 25; i++) {
      setupSupabaseMocks({ wedding: null });
      const res = await POST(
        buildRequest(
          {
            slug: `unknown-slug-${i}`,
            rsvpToken: VALID_TOKEN,
            responses: [{ occasionId: OCCASION_ID, status: 'declined' }],
          },
          ip,
        ),
      );
      expect(res.status).toBe(400);
    }

    vi.clearAllMocks();
    setupSupabaseMocks({ wedding: null });

    const blocked = await POST(
      buildRequest(
        {
          slug: 'brand-new-probed-slug',
          rsvpToken: VALID_TOKEN,
          responses: [{ occasionId: OCCASION_ID, status: 'declined' }],
        },
        ip,
      ),
    );

    expect(blocked.status).toBe(400);
    expect(fromMock).not.toHaveBeenCalled();
    expect(rpcMock).not.toHaveBeenCalled();
  });
});
