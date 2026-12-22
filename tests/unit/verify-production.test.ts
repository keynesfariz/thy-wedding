import { describe, expect, it } from 'vitest';
import {
  formatVerificationReport,
  parseVerifyProductionArgs,
  runProductionVerification,
  type ProductionDbProbe,
} from '../../scripts/verify-production';

const VALID_PROD_ENV: Record<string, string | undefined> = {
  NEXT_PUBLIC_SUPABASE_URL: 'https://projref.supabase.co',
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_live_abc123',
  SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_live_service_role_key_999',
  UPSTASH_REDIS_REST_URL: 'https://sg1-redis.upstash.io',
  UPSTASH_REDIS_REST_TOKEN: 'upstash_live_secret_token_999',
  RATE_LIMIT_HMAC_SECRET: '9f8e7d6c5b4a3210fedcba9876543210abcdef0123456789',
  GOOGLE_GENERATIVE_AI_API_KEY: 'AIzaSyLiveProductionKey123456',
  GOOGLE_GENERATIVE_AI_MODEL: 'gemini-2.5-pro',
  GOOGLE_GENERATIVE_AI_FALLBACK_MODEL: 'gemini-2.5-flash',
  NEXT_PUBLIC_APP_URL: 'https://thywedding.com',
  MEDIA_SWEEP_SECRET: '0123456789abcdef9876543210fedcba4b3c2d1e5f6a7b8c',
};

const PASSING_DB_PROBE: ProductionDbProbe = {
  listActivePricingCatalogCodes: async () => [
    'base_wedding',
    'feature_smart_rsvp',
    'feature_love_story',
    'feature_photo_gallery',
    'feature_video_embed',
    'feature_cash_fund_registry',
    'feature_wishes',
    'exclusive_design_upgrade',
    'credit_pack_10',
    'credit_pack_25',
  ],
  listStudioGalleryDesignNames: async () => [
    'Botanical Sage',
    'Warm Champagne Celebration',
    'Midnight Navy & Gold',
    'Vintage Sepia Film',
  ],
  listCronJobs: async () => [
    {
      jobname: 'thywedding_expire_stale_pending_media',
      schedule: '*/5 * * * *',
      active: true,
    },
    {
      jobname: 'thywedding_reclaim_stale_generation_runs',
      schedule: '*/5 * * * *',
      active: true,
    },
  ],
  hasBootstrappedSaasAdmin: async () => true,
};

const STUDIO_DESIGN_ID = '019c0000-0000-7000-8000-000000000001';
const STUDIO_VERSION_ID = '019c0000-0000-7000-8000-000000000101';

type MockHandler = (
  url: URL,
  init?: RequestInit,
) => Response | Promise<Response>;

const DEFAULT_MOCK_ROUTES: Record<string, MockHandler> = {
  '/ping': () => Response.json({ result: 'PONG' }, { status: 200 }),
  '/': () =>
    new Response('<html><title>ThyWedding</title></html>', { status: 200 }),
  '/gallery': () =>
    new Response(
      '<html>Botanical Sage Warm Champagne Celebration Midnight Navy & Gold Vintage Sepia Film</html>',
      { status: 200 },
    ),
  [`/gallery/${STUDIO_DESIGN_ID}`]: () =>
    new Response(
      '<html><meta name="description" content="Preview Botanical Sage with anonymized Jane &amp; John Doe demo content."></html>',
      { status: 200 },
    ),
  [`/preview/gallery/${STUDIO_DESIGN_ID}`]: () =>
    new Response(
      '<html><body><h1>Jane &amp; John</h1><p>Jane Doe</p><p>John Doe</p></body></html>',
      { status: 200 },
    ),
  '/admin': (url) =>
    new Response(null, {
      status: 307,
      headers: { Location: `${url.origin}/login?next=%2Fadmin` },
    }),
  [`/api/designs/${STUDIO_VERSION_ID}/style.css`]: (_url, init) => {
    const etag = `W/"${STUDIO_VERSION_ID}-s1"`;
    const headers = {
      'Content-Type': 'text/css; charset=utf-8',
      'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      ETag: etag,
    };
    const isMatch = new Headers(init?.headers).get('if-none-match') === etag;
    return isMatch
      ? new Response(null, { status: 304, headers })
      : new Response('#tw-hero { color: #111; }', { status: 200, headers });
  },
  '/api/designs/not-a-uuid/style.css': () =>
    new Response(null, {
      status: 404,
      headers: {
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    }),
};

function createMockFetch(overrides: Record<string, MockHandler> = {}) {
  return async (input: string | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(typeof input === 'string' ? input : input.toString());
    const handler =
      overrides[url.pathname + url.search] ??
      overrides[url.pathname] ??
      DEFAULT_MOCK_ROUTES[url.pathname];
    if (handler) return handler(url, init);
    if (url.pathname.startsWith('/wedding/smoke-couple')) {
      const headers = new Headers({ 'Referrer-Policy': 'no-referrer' });
      if (url.searchParams.has('invite') || url.searchParams.has('to')) {
        headers.set('X-Robots-Tag', 'noindex, nofollow');
      }
      return new Response('<html>Wedding page</html>', {
        status: 200,
        headers,
      });
    }
    return new Response('Not Found', { status: 404 });
  };
}

describe('parseVerifyProductionArgs', () => {
  it('defaults baseUrl from NEXT_PUBLIC_APP_URL and strips trailing slash', () => {
    const parsed = parseVerifyProductionArgs([], {
      NEXT_PUBLIC_APP_URL: 'https://thywedding.com/',
    });
    expect(parsed).toEqual({
      baseUrl: 'https://thywedding.com',
      weddingSlug: undefined,
      skipDb: false,
      allowLocal: false,
    });
  });

  it('parses --base-url, --wedding-slug, --skip-db, and --allow-local', () => {
    const parsed = parseVerifyProductionArgs(
      [
        '--base-url',
        'http://127.0.0.1:3000/',
        '--wedding-slug',
        'smoke-couple',
        '--skip-db',
        '--allow-local',
      ],
      {},
    );
    expect(parsed).toEqual({
      baseUrl: 'http://127.0.0.1:3000',
      weddingSlug: 'smoke-couple',
      skipDb: true,
      allowLocal: true,
    });
  });

  it('rejects localhost or http baseUrl when --allow-local is not set', () => {
    expect(() =>
      parseVerifyProductionArgs(['--base-url', 'http://127.0.0.1:3000'], {}),
    ).toThrow(/--allow-local/);
  });

  it('rejects unknown CLI flags', () => {
    expect(() =>
      parseVerifyProductionArgs(['--unknown'], VALID_PROD_ENV),
    ).toThrow(/Unknown option/);
  });
});

describe('runProductionVerification env preflight gating', () => {
  it('fails fast on invalid production env when neither --allow-local nor --skip-db is set', async () => {
    const report = await runProductionVerification(
      {
        baseUrl: 'https://thywedding.com',
        skipDb: false,
        allowLocal: false,
      },
      {
        env: { NEXT_PUBLIC_APP_URL: 'https://thywedding.com' },
        fetchFn: async () => new Response('ok', { status: 200 }),
        dbProbe: PASSING_DB_PROBE,
      },
    );

    expect(report.ok).toBe(false);
    const envCheck = report.checks.find((c) => c.id === 'env-preflight');
    expect(envCheck?.status).toBe('fail');
  });

  it('skips production env preflight when --allow-local is enabled', async () => {
    const report = await runProductionVerification(
      {
        baseUrl: 'http://127.0.0.1:3000',
        skipDb: true,
        allowLocal: true,
      },
      {
        env: {},
        fetchFn: async () => new Response('ok', { status: 200 }),
        dbProbe: PASSING_DB_PROBE,
      },
    );

    const envCheck = report.checks.find((c) => c.id === 'env-preflight');
    expect(envCheck?.status).toBe('skip');
  });
});

describe('Public SaaS, Shared Gallery & SaaS Admin HTTP checks', () => {
  it('passes /, /gallery (all 4 Studio Designs), anonymized gallery previews, and /admin redirect', async () => {
    const report = await runProductionVerification(
      {
        baseUrl: 'https://thywedding.com',
        skipDb: true,
        allowLocal: false,
      },
      {
        env: VALID_PROD_ENV,
        fetchFn: createMockFetch(),
        dbProbe: PASSING_DB_PROBE,
      },
    );

    expect(report.ok).toBe(true);
    for (const id of [
      'http-home',
      'http-gallery',
      'http-gallery-detail',
      'http-gallery-preview',
      'http-admin-auth',
    ]) {
      expect(report.checks.find((c) => c.id === id)?.status).toBe('pass');
    }
  });

  it('detects missing Studio Designs on /gallery', async () => {
    const report = await runProductionVerification(
      { baseUrl: 'https://thywedding.com', skipDb: true, allowLocal: false },
      {
        env: VALID_PROD_ENV,
        fetchFn: createMockFetch({
          '/gallery': () =>
            new Response('<html>Botanical Sage only</html>', { status: 200 }),
        }),
      },
    );

    expect(report.ok).toBe(false);
    const check = report.checks.find((c) => c.id === 'http-gallery');
    expect(check?.status).toBe('fail');
    expect(check?.detail).toContain('Warm Champagne Celebration');
  });

  it('detects missing Jane & John Doe anonymization on /preview/gallery/[designId]', async () => {
    const report = await runProductionVerification(
      { baseUrl: 'https://thywedding.com', skipDb: true, allowLocal: false },
      {
        env: VALID_PROD_ENV,
        fetchFn: createMockFetch({
          [`/preview/gallery/${STUDIO_DESIGN_ID}`]: () =>
            new Response('<html><body>Real Couple Name</body></html>', {
              status: 200,
            }),
        }),
      },
    );

    expect(report.ok).toBe(false);
    expect(
      report.checks.find((c) => c.id === 'http-gallery-preview')?.status,
    ).toBe('fail');
  });

  it('detects leaked HTTP 200 responses on unauthenticated /admin', async () => {
    const report = await runProductionVerification(
      { baseUrl: 'https://thywedding.com', skipDb: true, allowLocal: false },
      {
        env: VALID_PROD_ENV,
        fetchFn: createMockFetch({
          '/admin': () =>
            new Response('<html><h1>SaaS Admin</h1></html>', { status: 200 }),
        }),
      },
    );

    expect(report.ok).toBe(false);
    const check = report.checks.find((c) => c.id === 'http-admin-auth');
    expect(check?.status).toBe('fail');
    expect(check?.detail).toContain('200');
  });

  it('rejects off-origin /admin redirect Location headers', async () => {
    const report = await runProductionVerification(
      { baseUrl: 'https://thywedding.com', skipDb: true, allowLocal: false },
      {
        env: VALID_PROD_ENV,
        fetchFn: createMockFetch({
          '/admin': () =>
            new Response(null, {
              status: 307,
              headers: {
                Location: 'https://evil.example/login?next=%2Fadmin',
              },
            }),
        }),
      },
    );

    expect(report.ok).toBe(false);
    const check = report.checks.find((c) => c.id === 'http-admin-auth');
    expect(check?.status).toBe('fail');
    expect(check?.detail).toContain('origin');
  });
});

describe('Immutable CSS & miss-handling checks (ADR 0003)', () => {
  it('passes valid immutable CSS, 304 ETag revalidation, and 404 no-store miss', async () => {
    const report = await runProductionVerification(
      { baseUrl: 'https://thywedding.com', skipDb: true, allowLocal: false },
      { env: VALID_PROD_ENV, fetchFn: createMockFetch() },
    );

    expect(report.ok).toBe(true);
    expect(
      report.checks.find((c) => c.id === 'http-css-immutable')?.status,
    ).toBe('pass');
    expect(
      report.checks.find((c) => c.id === 'http-css-etag-304')?.status,
    ).toBe('pass');
    expect(report.checks.find((c) => c.id === 'http-css-miss')?.status).toBe(
      'pass',
    );
  });

  it('detects missing immutable directive in Cache-Control', async () => {
    const report = await runProductionVerification(
      { baseUrl: 'https://thywedding.com', skipDb: true, allowLocal: false },
      {
        env: VALID_PROD_ENV,
        fetchFn: createMockFetch({
          [`/api/designs/${STUDIO_VERSION_ID}/style.css`]: () =>
            new Response('#tw-hero {}', {
              status: 200,
              headers: {
                'Content-Type': 'text/css; charset=utf-8',
                'Cache-Control': 'public, max-age=31536000, s-maxage=31536000',
                'X-Content-Type-Options': 'nosniff',
                ETag: `W/"${STUDIO_VERSION_ID}-s1"`,
              },
            }),
        }),
      },
    );

    expect(report.ok).toBe(false);
    const check = report.checks.find((c) => c.id === 'http-css-immutable');
    expect(check?.status).toBe('fail');
    expect(check?.detail).toContain('immutable');
  });

  it('detects broken ETag/304 conditional revalidation', async () => {
    const report = await runProductionVerification(
      { baseUrl: 'https://thywedding.com', skipDb: true, allowLocal: false },
      {
        env: VALID_PROD_ENV,
        fetchFn: createMockFetch({
          [`/api/designs/${STUDIO_VERSION_ID}/style.css`]: () =>
            new Response('#tw-hero {}', {
              status: 200,
              headers: {
                'Content-Type': 'text/css; charset=utf-8',
                'Cache-Control':
                  'public, max-age=31536000, s-maxage=31536000, immutable',
                'X-Content-Type-Options': 'nosniff',
                ETag: `W/"${STUDIO_VERSION_ID}-s1"`,
              },
            }),
        }),
      },
    );

    expect(report.ok).toBe(false);
    expect(
      report.checks.find((c) => c.id === 'http-css-etag-304')?.status,
    ).toBe('fail');
  });

  it('detects missing Cache-Control: no-store on invalid UUID CSS miss', async () => {
    const report = await runProductionVerification(
      { baseUrl: 'https://thywedding.com', skipDb: true, allowLocal: false },
      {
        env: VALID_PROD_ENV,
        fetchFn: createMockFetch({
          '/api/designs/not-a-uuid/style.css': () =>
            new Response(null, {
              status: 404,
              headers: { 'X-Content-Type-Options': 'nosniff' },
            }),
        }),
      },
    );

    expect(report.ok).toBe(false);
    const check = report.checks.find((c) => c.id === 'http-css-miss');
    expect(check?.status).toBe('fail');
    expect(check?.detail).toContain('no-store');
  });
});

describe('Published Wedding 5-page & privacy header checks', () => {
  it('verifies all 5 clean wedding pages and query-gated ?invite= and ?to= headers', async () => {
    const report = await runProductionVerification(
      {
        baseUrl: 'https://thywedding.com',
        weddingSlug: 'smoke-couple',
        skipDb: true,
        allowLocal: false,
      },
      { env: VALID_PROD_ENV, fetchFn: createMockFetch() },
    );

    expect(report.ok).toBe(true);
    for (const id of [
      'http-wedding-home',
      'http-wedding-events',
      'http-wedding-rsvp',
      'http-wedding-gifts',
      'http-wedding-faq',
      'http-wedding-invite-query',
      'http-wedding-to-query',
    ]) {
      expect(report.checks.find((c) => c.id === id)?.status).toBe('pass');
    }
  });

  it('detects missing Referrer-Policy: no-referrer on wedding pages', async () => {
    const report = await runProductionVerification(
      {
        baseUrl: 'https://thywedding.com',
        weddingSlug: 'smoke-couple',
        skipDb: true,
        allowLocal: false,
      },
      {
        env: VALID_PROD_ENV,
        fetchFn: createMockFetch({
          '/wedding/smoke-couple/rsvp': () =>
            new Response('<html>RSVP</html>', { status: 200 }),
        }),
      },
    );

    expect(report.ok).toBe(false);
    const check = report.checks.find((c) => c.id === 'http-wedding-rsvp');
    expect(check?.status).toBe('fail');
    expect(check?.detail).toContain('Referrer-Policy');
  });

  it('detects missing query-gated X-Robots-Tag: noindex, nofollow on ?invite= and ?to=', async () => {
    const report = await runProductionVerification(
      {
        baseUrl: 'https://thywedding.com',
        weddingSlug: 'smoke-couple',
        skipDb: true,
        allowLocal: false,
      },
      {
        env: VALID_PROD_ENV,
        fetchFn: createMockFetch({
          '/wedding/smoke-couple?to=Budi': () =>
            new Response('<html>Hi Budi</html>', {
              status: 200,
              headers: { 'Referrer-Policy': 'no-referrer' },
            }),
        }),
      },
    );

    expect(report.ok).toBe(false);
    const check = report.checks.find((c) => c.id === 'http-wedding-to-query');
    expect(check?.status).toBe('fail');
    expect(check?.detail).toContain('X-Robots-Tag');
  });

  it('detects unexpected X-Robots-Tag on clean wedding URLs and echoed raw invite token in headers', async () => {
    const report = await runProductionVerification(
      {
        baseUrl: 'https://thywedding.com',
        weddingSlug: 'smoke-couple',
        skipDb: true,
        allowLocal: false,
      },
      {
        env: VALID_PROD_ENV,
        fetchFn: createMockFetch({
          '/wedding/smoke-couple': () =>
            new Response('<html>Home</html>', {
              status: 200,
              headers: {
                'Referrer-Policy': 'no-referrer',
                'X-Robots-Tag': 'noindex, nofollow',
              },
            }),
          '/wedding/smoke-couple?invite=000000000000': () =>
            new Response('<html>Invite</html>', {
              status: 200,
              headers: {
                'Referrer-Policy': 'no-referrer',
                'X-Robots-Tag': 'noindex, nofollow',
                'X-Debug-Token': '000000000000',
              },
            }),
        }),
      },
    );

    expect(report.ok).toBe(false);
    expect(
      report.checks.find((c) => c.id === 'http-wedding-home')?.status,
    ).toBe('fail');
    const inviteCheck = report.checks.find(
      (c) => c.id === 'http-wedding-invite-query',
    );
    expect(inviteCheck?.status).toBe('fail');
    expect(inviteCheck?.detail).toContain('echoed');
  });
});

describe('Upstash Redis REST PING -> PONG liveness check', () => {
  it('passes when Upstash REST /ping returns { result: "PONG" } with Bearer auth', async () => {
    let observedAuth: string | null = null;
    const report = await runProductionVerification(
      { baseUrl: 'https://thywedding.com', skipDb: true, allowLocal: false },
      {
        env: VALID_PROD_ENV,
        fetchFn: createMockFetch({
          '/ping': (_url, init) => {
            observedAuth = new Headers(init?.headers).get('authorization');
            return Response.json({ result: 'PONG' }, { status: 200 });
          },
        }),
      },
    );

    expect(report.ok).toBe(true);
    expect(observedAuth).toBe(
      `Bearer ${VALID_PROD_ENV.UPSTASH_REDIS_REST_TOKEN}`,
    );
    expect(report.checks.find((c) => c.id === 'upstash-ping')?.status).toBe(
      'pass',
    );
  });

  it('fails on failed Upstash ping without leaking UPSTASH_REDIS_REST_TOKEN', async () => {
    const report = await runProductionVerification(
      { baseUrl: 'https://thywedding.com', skipDb: true, allowLocal: false },
      {
        env: VALID_PROD_ENV,
        fetchFn: createMockFetch({
          '/ping': () =>
            Response.json(
              { error: 'WRONGPASS invalid token' },
              { status: 401 },
            ),
        }),
      },
    );

    expect(report.ok).toBe(false);
    const check = report.checks.find((c) => c.id === 'upstash-ping');
    expect(check?.status).toBe('fail');
    const rendered = formatVerificationReport(report);
    expect(rendered).not.toContain(VALID_PROD_ENV.UPSTASH_REDIS_REST_TOKEN!);
  });

  it('skips Upstash ping in --allow-local mode when credentials are unset', async () => {
    const report = await runProductionVerification(
      { baseUrl: 'http://127.0.0.1:3000', skipDb: true, allowLocal: true },
      { env: {}, fetchFn: createMockFetch() },
    );

    expect(report.ok).toBe(true);
    expect(report.checks.find((c) => c.id === 'upstash-ping')?.status).toBe(
      'skip',
    );
  });
});

describe('Production database launch invariants', () => {
  it('passes full production verification when all 4 DB launch invariants hold', async () => {
    const report = await runProductionVerification(
      {
        baseUrl: 'https://thywedding.com',
        weddingSlug: 'smoke-couple',
        skipDb: false,
        allowLocal: false,
      },
      {
        env: VALID_PROD_ENV,
        fetchFn: createMockFetch(),
        dbProbe: PASSING_DB_PROBE,
      },
    );

    expect(report.ok).toBe(true);
    for (const id of [
      'env-preflight',
      'db-pricing-catalog',
      'db-studio-gallery',
      'db-pg-cron',
      'db-saas-admin',
    ]) {
      expect(report.checks.find((c) => c.id === id)?.status).toBe('pass');
    }
  });

  it('detects missing pricing_catalog baseline items and missing Studio Designs', async () => {
    const report = await runProductionVerification(
      { baseUrl: 'https://thywedding.com', skipDb: false, allowLocal: false },
      {
        env: VALID_PROD_ENV,
        fetchFn: createMockFetch(),
        dbProbe: {
          ...PASSING_DB_PROBE,
          listActivePricingCatalogCodes: async () => ['base_wedding'],
          listStudioGalleryDesignNames: async () => ['Botanical Sage'],
        },
      },
    );

    expect(report.ok).toBe(false);
    expect(
      report.checks.find((c) => c.id === 'db-pricing-catalog')?.status,
    ).toBe('fail');
    expect(
      report.checks.find((c) => c.id === 'db-studio-gallery')?.status,
    ).toBe('fail');
  });

  it('detects missing, inactive, or wrong-schedule pg_cron sweeper jobs', async () => {
    const report = await runProductionVerification(
      { baseUrl: 'https://thywedding.com', skipDb: false, allowLocal: false },
      {
        env: VALID_PROD_ENV,
        fetchFn: createMockFetch(),
        dbProbe: {
          ...PASSING_DB_PROBE,
          listCronJobs: async () => [
            {
              jobname: 'thywedding_expire_stale_pending_media',
              schedule: '*/5 * * * *',
              active: false,
            },
          ],
        },
      },
    );

    expect(report.ok).toBe(false);
    const check = report.checks.find((c) => c.id === 'db-pg-cron');
    expect(check?.status).toBe('fail');
    expect(check?.detail).toContain('thywedding_reclaim_stale_generation_runs');
  });

  it('detects missing SaaS Admin bootstrap and surfaces cron probe errors without silently passing', async () => {
    const report = await runProductionVerification(
      { baseUrl: 'https://thywedding.com', skipDb: false, allowLocal: false },
      {
        env: VALID_PROD_ENV,
        fetchFn: createMockFetch(),
        dbProbe: {
          ...PASSING_DB_PROBE,
          listCronJobs: async () => {
            throw new Error('DATABASE_URL is required to query cron.job.');
          },
          hasBootstrappedSaasAdmin: async () => false,
        },
      },
    );

    expect(report.ok).toBe(false);
    const cronCheck = report.checks.find((c) => c.id === 'db-pg-cron');
    expect(cronCheck?.status).toBe('fail');
    expect(cronCheck?.detail).toContain('DATABASE_URL');
    expect(report.checks.find((c) => c.id === 'db-saas-admin')?.status).toBe(
      'fail',
    );
  });

  it('marks DB invariants as skipped when --skip-db is passed', async () => {
    const report = await runProductionVerification(
      { baseUrl: 'https://thywedding.com', skipDb: true, allowLocal: false },
      { env: VALID_PROD_ENV, fetchFn: createMockFetch() },
    );

    expect(report.ok).toBe(true);
    expect(report.checks.find((c) => c.id === 'db-invariants')?.status).toBe(
      'skip',
    );
  });
});
