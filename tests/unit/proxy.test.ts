import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCreateServerClient, mockGetClaims } = vi.hoisted(() => ({
  mockCreateServerClient: vi.fn(),
  mockGetClaims: vi.fn(),
}));

vi.mock('@supabase/ssr', () => ({
  createServerClient: mockCreateServerClient,
}));

vi.mock('@/lib/invitation/availability', () => ({
  publishedPage: async () => true,
}));

import { config, proxy } from '@/proxy';

const ORIGINAL_ENV = {
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  SUPABASE_URL: process.env.SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
};

function clearSupabaseEnv() {
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
}

describe('root proxy security headers on published Wedding routes', () => {
  beforeEach(() => {
    clearSupabaseEnv();
    mockCreateServerClient.mockReset();
    mockGetClaims.mockReset();
  });

  afterEach(() => {
    for (const [key, value] of Object.entries(ORIGINAL_ENV)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it('emits Referrer-Policy: no-referrer and omits X-Robots-Tag when neither ?invite= nor ?to= is present', async () => {
    const urls = [
      'http://localhost:3000/wedding/demo',
      'http://localhost:3000/wedding/demo/events',
      'http://localhost:3000/wedding/demo/rsvp?utm_source=whatsapp',
    ];

    for (const url of urls) {
      const response = await proxy(new NextRequest(url));
      expect(response.headers.get('Referrer-Policy'), url).toBe('no-referrer');
      expect(response.headers.get('X-Robots-Tag'), url).toBeNull();
    }
  });

  it('emits Referrer-Policy: no-referrer and X-Robots-Tag: noindex, nofollow when ?invite= or ?to= is present', async () => {
    const urls = [
      'http://localhost:3000/wedding/demo?invite=AbCdEf123456',
      'http://localhost:3000/wedding/demo/events?invite=AbCdEf123456',
      'http://localhost:3000/wedding/demo?to=Budi%20Santoso',
      'http://localhost:3000/wedding/demo/rsvp?invite=AbCdEf123456&to=Budi',
      'http://localhost:3000/wedding/demo?invite=',
      'http://localhost:3000/wedding/demo?to=',
    ];

    for (const url of urls) {
      const response = await proxy(new NextRequest(url));
      expect(response.headers.get('Referrer-Policy'), url).toBe('no-referrer');
      expect(response.headers.get('X-Robots-Tag'), url).toBe(
        'noindex, nofollow',
      );
    }
  });

  it('omits wedding privacy headers on SaaS routes and passes through without Supabase when env vars are unset', async () => {
    const response = await proxy(new NextRequest('http://localhost:3000/'));
    expect(response.headers.get('Referrer-Policy')).toBeNull();
    expect(response.headers.get('X-Robots-Tag')).toBeNull();
    expect(mockCreateServerClient).not.toHaveBeenCalled();
  });

  it('refreshes Supabase SSR auth cookies on SaaS routes when Supabase env vars are configured', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-test-key';

    mockCreateServerClient.mockImplementation((_url, _key, options) => ({
      auth: {
        getClaims: mockGetClaims.mockImplementation(async () => {
          expect(options.cookies.getAll()).toEqual([
            { name: 'sb-access-token', value: 'old-token' },
          ]);
          options.cookies.setAll([
            {
              name: 'sb-access-token',
              value: 'refreshed-token',
              options: { path: '/', httpOnly: true },
            },
          ]);
          return { data: { claims: { sub: 'user-1' } }, error: null };
        }),
      },
    }));

    const request = new NextRequest('http://localhost:3000/dashboard', {
      headers: { cookie: 'sb-access-token=old-token' },
    });

    const response = await proxy(request);

    expect(mockCreateServerClient).toHaveBeenCalledTimes(1);
    expect(mockCreateServerClient).toHaveBeenCalledWith(
      'http://127.0.0.1:54321',
      'anon-test-key',
      expect.objectContaining({
        cookies: expect.objectContaining({
          getAll: expect.any(Function),
          setAll: expect.any(Function),
        }),
      }),
    );
    expect(mockGetClaims).toHaveBeenCalledTimes(1);
    expect(response.cookies.get('sb-access-token')?.value).toBe(
      'refreshed-token',
    );
    expect(response.headers.get('Referrer-Policy')).toBeNull();
    expect(response.headers.get('X-Robots-Tag')).toBeNull();
  });

  it('skips Supabase SSR cookie refresh on published Wedding and anonymized gallery preview routes even when env vars are configured', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-test-key';

    const weddingResponse = await proxy(
      new NextRequest('http://localhost:3000/wedding/demo?invite=abc123456789'),
    );
    expect(weddingResponse.headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(weddingResponse.headers.get('X-Robots-Tag')).toBe(
      'noindex, nofollow',
    );

    const previewResponse = await proxy(
      new NextRequest('http://localhost:3000/preview/gallery/design-1'),
    );
    expect(previewResponse.headers.get('Referrer-Policy')).toBeNull();
    expect(previewResponse.headers.get('X-Robots-Tag')).toBeNull();

    expect(mockCreateServerClient).not.toHaveBeenCalled();
  });

  it('skips Supabase SSR cookie refresh on /api/* routes (e.g. cacheable CSS and guest BFF routes) even when env vars are configured', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'publishable-test-key';

    const apiUrls = [
      'http://localhost:3000/api/designs/v1/style.css',
      'http://localhost:3000/api/guest/rsvp',
      'http://localhost:3000/api/guest/wishes',
    ];

    for (const url of apiUrls) {
      const response = await proxy(new NextRequest(url));
      expect(response.status, url).toBe(200);
      expect(response.headers.get('Set-Cookie'), url).toBeNull();
    }

    expect(mockCreateServerClient).not.toHaveBeenCalled();
  });

  it('prefers NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY over NEXT_PUBLIC_SUPABASE_ANON_KEY and falls back to SUPABASE_URL', async () => {
    process.env.SUPABASE_URL = 'http://127.0.0.1:54321';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'publishable-preferred';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-fallback';

    mockCreateServerClient.mockImplementation(() => ({
      auth: {
        getClaims: mockGetClaims.mockResolvedValue({
          data: { claims: null },
          error: null,
        }),
      },
    }));

    await proxy(new NextRequest('http://localhost:3000/dashboard'));

    expect(mockCreateServerClient).toHaveBeenCalledWith(
      'http://127.0.0.1:54321',
      'publishable-preferred',
      expect.any(Object),
    );
  });

  it('passes through gracefully on SaaS routes if Supabase auth refresh throws', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-test-key';

    mockCreateServerClient.mockImplementation(() => ({
      auth: {
        getClaims: mockGetClaims.mockRejectedValue(
          new Error('auth service unreachable'),
        ),
      },
    }));

    const response = await proxy(
      new NextRequest('http://localhost:3000/login'),
    );
    expect(response.status).toBe(200);
    expect(mockGetClaims).toHaveBeenCalledTimes(1);
  });

  it('matches app and wedding routes while excluding static assets and metadata files', () => {
    expect(unstable_doesMiddlewareMatch({ config, url: '/' })).toBe(true);
    expect(unstable_doesMiddlewareMatch({ config, url: '/dashboard' })).toBe(
      true,
    );
    expect(unstable_doesMiddlewareMatch({ config, url: '/wedding/demo' })).toBe(
      true,
    );
    expect(
      unstable_doesMiddlewareMatch({
        config,
        url: '/wedding/demo/events?invite=abc123456789',
      }),
    ).toBe(true);

    expect(
      unstable_doesMiddlewareMatch({
        config,
        url: '/_next/static/chunks/app.js',
      }),
    ).toBe(false);
    expect(
      unstable_doesMiddlewareMatch({
        config,
        url: '/_next/image?url=%2Fhero.png&w=640&q=75',
      }),
    ).toBe(false);
    expect(unstable_doesMiddlewareMatch({ config, url: '/favicon.ico' })).toBe(
      false,
    );
    expect(unstable_doesMiddlewareMatch({ config, url: '/robots.txt' })).toBe(
      false,
    );
    expect(unstable_doesMiddlewareMatch({ config, url: '/sitemap.xml' })).toBe(
      false,
    );
    expect(unstable_doesMiddlewareMatch({ config, url: '/logo.svg' })).toBe(
      false,
    );
  });
});

it.each([
  '/dashboard',
  '/onboarding?features=music',
  '/admin',
  '/admin/payments',
  '/admin/pricing',
  '/admin/weddings',
  '/admin/studio-designs',
  '/admin/telemetry',
  '/preview/canvas',
  '/preview/weddings/id',
])('requires login on %s', async (path) => {
  const url = new URL(path, 'https://example.org');
  const response = await proxy(new NextRequest(url));
  expect(response.headers.get('location')).toBe(
    'https://example.org/login?' + new URLSearchParams({ next: path }),
  );
});

it.each([
  [false, 403],
  ['true', 403],
  [true, 200],
])(
  'checks SaaS Admin app metadata %s even with spoofed user metadata',
  async (flag, status) => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'test');
    try {
      mockCreateServerClient.mockReturnValue({
        auth: {
          getClaims: async () => ({
            data: {
              claims: {
                sub: 'account',
                user_metadata: { is_saas_admin: true },
                app_metadata: { is_saas_admin: flag },
              },
            },
          }),
        },
      });
      expect(
        (await proxy(new NextRequest('https://example.org/admin/users')))
          .status,
      ).toBe(status);
    } finally {
      vi.unstubAllEnvs();
    }
  },
);

it('forwards a fresh script nonce after refreshing a private preview session', async () => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://storage.example.org');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'test');
  try {
    mockCreateServerClient.mockImplementation((_url, _key, options) => ({
      auth: {
        getClaims: async () => {
          options.cookies.setAll([
            { name: 'token', value: 'new', options: { path: '/' } },
          ]);
          return { data: { claims: { sub: 'creator' } } };
        },
      },
    }));
    const response = await proxy(
      new NextRequest('https://example.org/preview/canvas'),
    );
    expect(response.headers.get('X-Frame-Options')).toBe('SAMEORIGIN');
    const policy = response.headers.get('Content-Security-Policy');
    expect(policy).toContain("script-src 'nonce-");
    expect(policy).not.toContain('unsafe-inline');
    expect(policy).toContain("style-src 'self' 'nonce-");
    expect(policy).toContain("frame-ancestors 'self'");
    expect(
      response.headers.get('x-middleware-request-content-security-policy'),
    ).toBe(policy);
    expect(response.cookies.get('token')?.value).toBe('new');
  } finally {
    vi.unstubAllEnvs();
  }
});

it('applies strict SAMEORIGIN CSP headers to /preview/gallery/* without touching auth cookies', async () => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://storage.example.org');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'test');
  mockCreateServerClient.mockReset();
  try {
    const response = await proxy(
      new NextRequest(
        'https://example.org/preview/gallery/design-1?page=home&thumb=1',
      ),
    );
    expect(response.headers.get('X-Frame-Options')).toBe('SAMEORIGIN');
    const policy = response.headers.get('Content-Security-Policy');
    expect(policy).toContain("frame-ancestors 'self'");
    expect(policy).toContain("form-action 'none'");
    expect(policy).toContain("frame-src 'none'");
    expect(policy).toContain("script-src 'nonce-");
    expect(policy).toContain("style-src 'self' https://example.org 'nonce-");
    expect(policy).toContain('https://fonts.googleapis.com');
    expect(policy).toContain(
      "font-src 'self' https://example.org https://fonts.gstatic.com",
    );
    expect(policy).toContain("img-src 'self' https://example.org");
    expect(response.headers.get('x-middleware-request-x-nonce')).toBeTruthy();
    expect(response.headers.get('x-middleware-rewrite')).toBe(
      'https://example.org/api/gallery-thumb/design-1',
    );
    expect(mockCreateServerClient).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
  }
});

it('rewrites /preview/gallery/[designId]?thumb=true to /api/gallery-thumb/[designId] with strict CSP', async () => {
  const response = await proxy(
    new NextRequest(
      'https://example.org/preview/gallery/design-2?page=home&thumb=true',
    ),
  );
  expect(response.headers.get('x-middleware-rewrite')).toBe(
    'https://example.org/api/gallery-thumb/design-2',
  );
  expect(response.headers.get('X-Frame-Options')).toBe('SAMEORIGIN');
  expect(response.headers.get('Content-Security-Policy')).toContain(
    "script-src 'nonce-",
  );
  expect(response.headers.get('x-middleware-request-x-nonce')).toBeTruthy();
});

it('applies strict SAMEORIGIN CSP headers to direct /api/gallery-thumb/* requests without touching auth cookies', async () => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://storage.example.org');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'test');
  mockCreateServerClient.mockReset();
  try {
    const response = await proxy(
      new NextRequest('https://example.org/api/gallery-thumb/design-1'),
    );
    expect(response.headers.get('X-Frame-Options')).toBe('SAMEORIGIN');
    const policy = response.headers.get('Content-Security-Policy');
    expect(policy).toContain("frame-ancestors 'self'");
    expect(policy).toContain("script-src 'nonce-");
    expect(policy).toContain("style-src 'self' https://example.org 'nonce-");
    expect(response.headers.get('x-middleware-request-x-nonce')).toBeTruthy();
    expect(mockCreateServerClient).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
  }
});

it('limits the sample guest rewrite to the exact development GET path', async () => {
  const sample =
    'https://example.org/dashboard/weddings/event-editor-demo/guests?occasionId=event-2';
  vi.stubEnv('NODE_ENV', 'development');
  try {
    const response = await proxy(new NextRequest(sample));
    expect(response.headers.get('x-middleware-rewrite')).toBe(
      'https://example.org/prototype/event-editor/guests?occasionId=event-2',
    );
    for (const request of [
      new NextRequest(sample, { method: 'POST' }),
      new NextRequest(
        sample.replace(
          'event-editor-demo',
          '019c0000-0000-7000-8000-000000000101',
        ),
      ),
    ]) {
      expect((await proxy(request)).headers.get('location')).toContain(
        '/login?next=',
      );
    }
    vi.stubEnv('NODE_ENV', 'production');
    expect(
      (await proxy(new NextRequest(sample))).headers.get('location'),
    ).toContain('/login?next=');
  } finally {
    vi.unstubAllEnvs();
  }
});
