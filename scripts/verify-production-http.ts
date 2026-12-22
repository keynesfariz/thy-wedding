import type { FetchLike, VerificationCheck } from './verify-production';

export const SEEDED_STUDIO_DESIGN_NAMES = [
  'Botanical Sage',
  'Warm Champagne Celebration',
  'Midnight Navy & Gold',
  'Vintage Sepia Film',
] as const;

const SAMPLE_STUDIO_DESIGN_ID = '019c0000-0000-7000-8000-000000000001';
const SAMPLE_STUDIO_VERSION_ID = '019c0000-0000-7000-8000-000000000101';
const REQUEST_TIMEOUT_MS = 15_000;
const REQUIRED_IMMUTABLE_CSS_DIRECTIVES = [
  'public',
  'max-age=31536000',
  's-maxage=31536000',
  'immutable',
] as const;

function decodeHtmlEntities(html: string): string {
  return html.replace(/&amp;/g, '&');
}

async function safeFetch(
  fetchFn: FetchLike,
  url: string,
  init: RequestInit = {},
): Promise<{ readonly response: Response } | { readonly error: string }> {
  try {
    const response = await fetchFn(url, {
      ...init,
      signal: init.signal ?? AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return { response };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'Network request failed.',
    };
  }
}

async function checkHome(
  baseUrl: string,
  fetchFn: FetchLike,
): Promise<VerificationCheck> {
  const result = await safeFetch(fetchFn, `${baseUrl}/`);
  if ('error' in result) {
    return {
      id: 'http-home',
      label: 'GET /',
      status: 'fail',
      detail: result.error,
    };
  }
  const ok = result.response.status === 200;
  return {
    id: 'http-home',
    label: 'GET /',
    status: ok ? 'pass' : 'fail',
    detail: ok
      ? 'HTTP 200 OK.'
      : `Expected HTTP 200, received ${result.response.status}.`,
  };
}

async function checkGalleryIndex(
  baseUrl: string,
  fetchFn: FetchLike,
): Promise<VerificationCheck> {
  const result = await safeFetch(fetchFn, `${baseUrl}/gallery`);
  if ('error' in result) {
    return {
      id: 'http-gallery',
      label: 'GET /gallery',
      status: 'fail',
      detail: result.error,
    };
  }
  if (result.response.status !== 200) {
    return {
      id: 'http-gallery',
      label: 'GET /gallery',
      status: 'fail',
      detail: `Expected HTTP 200, received ${result.response.status}.`,
    };
  }
  const body = decodeHtmlEntities(await result.response.text());
  const missing = SEEDED_STUDIO_DESIGN_NAMES.filter(
    (name) => !body.includes(name),
  );
  if (missing.length > 0) {
    return {
      id: 'http-gallery',
      label: 'GET /gallery',
      status: 'fail',
      detail: `Missing seeded Studio Designs: ${missing.join(', ')}.`,
    };
  }
  return {
    id: 'http-gallery',
    label: 'GET /gallery',
    status: 'pass',
    detail: 'HTTP 200 with all 4 seeded Studio Designs.',
  };
}

async function checkGalleryAnonymizedRoute(
  baseUrl: string,
  fetchFn: FetchLike,
  config: {
    readonly id: string;
    readonly path: string;
    readonly requiredMarkers: readonly string[];
  },
): Promise<VerificationCheck> {
  const label = `GET ${config.path}`;
  const result = await safeFetch(fetchFn, `${baseUrl}${config.path}`);
  if ('error' in result) {
    return { id: config.id, label, status: 'fail', detail: result.error };
  }
  if (result.response.status !== 200) {
    return {
      id: config.id,
      label,
      status: 'fail',
      detail: `Expected HTTP 200, received ${result.response.status}.`,
    };
  }
  const body = decodeHtmlEntities(await result.response.text());
  const missing = config.requiredMarkers.filter(
    (marker) => !body.includes(marker),
  );
  if (missing.length > 0) {
    return {
      id: config.id,
      label,
      status: 'fail',
      detail: `Missing anonymized demo content (${missing.join(', ')}).`,
    };
  }
  return {
    id: config.id,
    label,
    status: 'pass',
    detail: 'HTTP 200 with anonymized Jane & John Doe demo content.',
  };
}

function validateAdminRedirectLocation(
  locationHeader: string | null,
  baseUrl: string,
): string | null {
  if (!locationHeader) return 'Missing Location header on /admin redirect.';
  let target: URL;
  try {
    target = new URL(locationHeader, baseUrl);
  } catch {
    return `Invalid Location header: ${locationHeader}`;
  }
  const expectedOrigin = new URL(baseUrl).origin;
  if (target.origin !== expectedOrigin) {
    return `Expected same-origin redirect (${expectedOrigin}), got ${target.origin}.`;
  }
  if (target.pathname !== '/login') {
    return `Expected redirect to /login, got ${target.pathname}.`;
  }
  const next = target.searchParams.get('next');
  if (!next || !next.startsWith('/') || next.startsWith('//')) {
    return `Expected safe relative ?next= target, got ${next ?? '(missing)'}.`;
  }
  return null;
}

async function checkAdminAuthBoundary(
  baseUrl: string,
  fetchFn: FetchLike,
): Promise<VerificationCheck> {
  const label = 'GET /admin (unauthenticated)';
  const result = await safeFetch(fetchFn, `${baseUrl}/admin`, {
    redirect: 'manual',
  });
  if ('error' in result) {
    return {
      id: 'http-admin-auth',
      label,
      status: 'fail',
      detail: result.error,
    };
  }
  const { status, headers } = result.response;
  if (status !== 307 && status !== 302) {
    return {
      id: 'http-admin-auth',
      label,
      status: 'fail',
      detail: `Expected HTTP 307/302 redirect to /login, received ${status}.`,
    };
  }
  const locationError = validateAdminRedirectLocation(
    headers.get('location'),
    baseUrl,
  );
  if (locationError) {
    return {
      id: 'http-admin-auth',
      label,
      status: 'fail',
      detail: locationError,
    };
  }
  const body = await result.response.text();
  if (/<html|saas admin|payment approvals/i.test(body)) {
    return {
      id: 'http-admin-auth',
      label,
      status: 'fail',
      detail: 'Redirect response leaked admin HTML in body.',
    };
  }
  return {
    id: 'http-admin-auth',
    label,
    status: 'pass',
    detail: `HTTP ${status} redirect to /login preserving safe relative ?next= target.`,
  };
}

function parseHeaderTokens(value: string | null): Set<string> {
  if (!value) return new Set();
  return new Set(
    value
      .split(',')
      .map((token) => token.trim().toLowerCase())
      .filter(Boolean),
  );
}

function validateImmutableCssHeaders(headers: Headers): string[] {
  const issues: string[] = [];
  const contentType = headers.get('content-type')?.toLowerCase() ?? '';
  if (
    !contentType.includes('text/css') ||
    !contentType.includes('charset=utf-8')
  ) {
    issues.push(`unexpected Content-Type (${contentType || 'missing'})`);
  }
  const cacheTokens = parseHeaderTokens(headers.get('cache-control'));
  const missingDirectives = REQUIRED_IMMUTABLE_CSS_DIRECTIVES.filter(
    (directive) => !cacheTokens.has(directive),
  );
  if (missingDirectives.length > 0) {
    issues.push(`Cache-Control missing ${missingDirectives.join(', ')}`);
  }
  if (headers.get('x-content-type-options')?.toLowerCase() !== 'nosniff') {
    issues.push('missing X-Content-Type-Options: nosniff');
  }
  if (!headers.get('etag')?.trim()) {
    issues.push('missing ETag');
  }
  return issues;
}

async function checkImmutableCssAndEtag(
  baseUrl: string,
  fetchFn: FetchLike,
): Promise<VerificationCheck[]> {
  const path = `/api/designs/${SAMPLE_STUDIO_VERSION_ID}/style.css`;
  const url = `${baseUrl}${path}`;
  const initial = await safeFetch(fetchFn, url);
  if ('error' in initial) {
    return [
      {
        id: 'http-css-immutable',
        label: `GET ${path}`,
        status: 'fail',
        detail: initial.error,
      },
      {
        id: 'http-css-etag-304',
        label: `GET ${path} (If-None-Match)`,
        status: 'fail',
        detail: 'Skipped because initial CSS request failed.',
      },
    ];
  }
  if (initial.response.status !== 200) {
    return [
      {
        id: 'http-css-immutable',
        label: `GET ${path}`,
        status: 'fail',
        detail: `Expected HTTP 200, received ${initial.response.status}.`,
      },
      {
        id: 'http-css-etag-304',
        label: `GET ${path} (If-None-Match)`,
        status: 'fail',
        detail: 'Skipped because initial CSS request did not return 200.',
      },
    ];
  }
  const issues = validateImmutableCssHeaders(initial.response.headers);
  const immutableCheck: VerificationCheck = {
    id: 'http-css-immutable',
    label: `GET ${path}`,
    status: issues.length === 0 ? 'pass' : 'fail',
    detail:
      issues.length === 0
        ? 'HTTP 200 with text/css, 1-year immutable Cache-Control, nosniff, and ETag.'
        : issues.join('; '),
  };

  const etag = initial.response.headers.get('etag')?.trim();
  if (!etag) {
    return [
      immutableCheck,
      {
        id: 'http-css-etag-304',
        label: `GET ${path} (If-None-Match)`,
        status: 'fail',
        detail: 'Cannot test 304 revalidation without an ETag header.',
      },
    ];
  }
  const revalidated = await safeFetch(fetchFn, url, {
    headers: { 'If-None-Match': etag },
  });
  if ('error' in revalidated) {
    return [
      immutableCheck,
      {
        id: 'http-css-etag-304',
        label: `GET ${path} (If-None-Match)`,
        status: 'fail',
        detail: revalidated.error,
      },
    ];
  }
  const got304 = revalidated.response.status === 304;
  return [
    immutableCheck,
    {
      id: 'http-css-etag-304',
      label: `GET ${path} (If-None-Match)`,
      status: got304 ? 'pass' : 'fail',
      detail: got304
        ? 'HTTP 304 Not Modified on matching If-None-Match.'
        : `Expected HTTP 304, received ${revalidated.response.status}.`,
    },
  ];
}

async function checkInvalidCssMiss(
  baseUrl: string,
  fetchFn: FetchLike,
): Promise<VerificationCheck> {
  const path = '/api/designs/not-a-uuid/style.css';
  const result = await safeFetch(fetchFn, `${baseUrl}${path}`);
  if ('error' in result) {
    return {
      id: 'http-css-miss',
      label: `GET ${path}`,
      status: 'fail',
      detail: result.error,
    };
  }
  const issues: string[] = [];
  if (result.response.status !== 404) {
    issues.push(`expected HTTP 404, received ${result.response.status}`);
  }
  if (
    !parseHeaderTokens(result.response.headers.get('cache-control')).has(
      'no-store',
    )
  ) {
    issues.push('missing Cache-Control: no-store');
  }
  if (
    result.response.headers.get('x-content-type-options')?.toLowerCase() !==
    'nosniff'
  ) {
    issues.push('missing X-Content-Type-Options: nosniff');
  }
  return {
    id: 'http-css-miss',
    label: `GET ${path}`,
    status: issues.length === 0 ? 'pass' : 'fail',
    detail:
      issues.length === 0
        ? 'HTTP 404 with Cache-Control: no-store and X-Content-Type-Options: nosniff.'
        : issues.join('; '),
  };
}

export async function runPublicHttpChecks(
  baseUrl: string,
  fetchFn: FetchLike,
): Promise<VerificationCheck[]> {
  const [
    home,
    gallery,
    galleryDetail,
    galleryPreview,
    adminAuth,
    cssChecks,
    cssMiss,
  ] = await Promise.all([
    checkHome(baseUrl, fetchFn),
    checkGalleryIndex(baseUrl, fetchFn),
    checkGalleryAnonymizedRoute(baseUrl, fetchFn, {
      id: 'http-gallery-detail',
      path: `/gallery/${SAMPLE_STUDIO_DESIGN_ID}`,
      requiredMarkers: ['Jane & John Doe'],
    }),
    checkGalleryAnonymizedRoute(baseUrl, fetchFn, {
      id: 'http-gallery-preview',
      path: `/preview/gallery/${SAMPLE_STUDIO_DESIGN_ID}`,
      requiredMarkers: ['Jane Doe', 'John Doe'],
    }),
    checkAdminAuthBoundary(baseUrl, fetchFn),
    checkImmutableCssAndEtag(baseUrl, fetchFn),
    checkInvalidCssMiss(baseUrl, fetchFn),
  ]);
  return [
    home,
    gallery,
    galleryDetail,
    galleryPreview,
    adminAuth,
    ...cssChecks,
    cssMiss,
  ];
}

const SMOKE_INVITE_TOKEN = '000000000000';

const WEDDING_CLEAN_PAGES = [
  { id: 'http-wedding-home', suffix: '' },
  { id: 'http-wedding-events', suffix: '/events' },
  { id: 'http-wedding-rsvp', suffix: '/rsvp' },
  { id: 'http-wedding-gifts', suffix: '/gifts' },
  { id: 'http-wedding-faq', suffix: '/faq' },
] as const;

function hasNoindexNofollow(headers: Headers): boolean {
  const tokens = parseHeaderTokens(headers.get('x-robots-tag'));
  return tokens.has('noindex') && tokens.has('nofollow');
}

function headerEchoesValue(
  headers: Headers,
  secretValue: string,
): string | null {
  for (const [name, value] of headers.entries()) {
    if (value.includes(secretValue)) return name;
  }
  return null;
}

function collectWeddingHeaderIssues(
  response: Response,
  expectNoindex: boolean,
  forbiddenHeaderValue?: string,
): string[] {
  const issues: string[] = [];
  if (response.status !== 200) {
    issues.push(`expected HTTP 200, received ${response.status}`);
  }
  if (
    response.headers.get('referrer-policy')?.toLowerCase() !== 'no-referrer'
  ) {
    issues.push('missing Referrer-Policy: no-referrer');
  }
  const hasNoindex = hasNoindexNofollow(response.headers);
  if (expectNoindex !== hasNoindex) {
    issues.push(
      expectNoindex
        ? 'missing X-Robots-Tag: noindex, nofollow'
        : 'unexpected X-Robots-Tag: noindex, nofollow on clean URL',
    );
  }
  const leakedHeader = forbiddenHeaderValue
    ? headerEchoesValue(response.headers, forbiddenHeaderValue)
    : null;
  if (leakedHeader) {
    issues.push(`raw invite token echoed in response header ${leakedHeader}`);
  }
  return issues;
}

async function checkWeddingUrl(
  baseUrl: string,
  fetchFn: FetchLike,
  config: {
    readonly id: string;
    readonly path: string;
    readonly expectNoindex: boolean;
    readonly forbiddenHeaderValue?: string;
  },
): Promise<VerificationCheck> {
  const label = `GET ${config.path}`;
  const result = await safeFetch(fetchFn, `${baseUrl}${config.path}`);
  if ('error' in result) {
    return { id: config.id, label, status: 'fail', detail: result.error };
  }
  const issues = collectWeddingHeaderIssues(
    result.response,
    config.expectNoindex,
    config.forbiddenHeaderValue,
  );
  const passDetail = config.expectNoindex
    ? 'HTTP 200 with Referrer-Policy: no-referrer and X-Robots-Tag: noindex, nofollow.'
    : 'HTTP 200 with Referrer-Policy: no-referrer and clean robots headers.';
  return {
    id: config.id,
    label,
    status: issues.length === 0 ? 'pass' : 'fail',
    detail: issues.length === 0 ? passDetail : issues.join('; '),
  };
}

export async function runWeddingHttpChecks(
  baseUrl: string,
  weddingSlug: string,
  fetchFn: FetchLike,
): Promise<VerificationCheck[]> {
  const encodedSlug = encodeURIComponent(weddingSlug);
  const basePath = `/wedding/${encodedSlug}`;
  return Promise.all([
    ...WEDDING_CLEAN_PAGES.map(({ id, suffix }) =>
      checkWeddingUrl(baseUrl, fetchFn, {
        id,
        path: `${basePath}${suffix}`,
        expectNoindex: false,
      }),
    ),
    checkWeddingUrl(baseUrl, fetchFn, {
      id: 'http-wedding-invite-query',
      path: `${basePath}?invite=${SMOKE_INVITE_TOKEN}`,
      expectNoindex: true,
      forbiddenHeaderValue: SMOKE_INVITE_TOKEN,
    }),
    checkWeddingUrl(baseUrl, fetchFn, {
      id: 'http-wedding-to-query',
      path: `${basePath}?to=Budi`,
      expectNoindex: true,
    }),
  ]);
}

function resolveUpstashCredentials(
  env: Record<string, string | undefined>,
  allowUnset: boolean,
):
  | { readonly kind: 'ready'; readonly url: string; readonly token: string }
  | { readonly kind: 'result'; readonly check: VerificationCheck } {
  const label = 'Upstash Redis REST PING';
  const url = env.UPSTASH_REDIS_REST_URL?.trim();
  const token = env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (url && token) return { kind: 'ready', url, token };
  if (!url && !token && allowUnset) {
    return {
      kind: 'result',
      check: {
        id: 'upstash-ping',
        label,
        status: 'skip',
        detail: 'Skipped (Upstash credentials not configured).',
      },
    };
  }
  return {
    kind: 'result',
    check: {
      id: 'upstash-ping',
      label,
      status: 'fail',
      detail:
        'Both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must be set together.',
    },
  };
}

async function parseUpstashPingResponse(
  response: Response,
): Promise<VerificationCheck> {
  const label = 'Upstash Redis REST PING';
  if (response.status !== 200) {
    return {
      id: 'upstash-ping',
      label,
      status: 'fail',
      detail: `Upstash REST /ping returned HTTP ${response.status}.`,
    };
  }
  try {
    const payload = (await response.json()) as { result?: unknown } | null;
    const pong = payload?.result === 'PONG';
    return {
      id: 'upstash-ping',
      label,
      status: pong ? 'pass' : 'fail',
      detail: pong
        ? 'Upstash REST PING returned PONG.'
        : 'Upstash REST /ping did not return { result: "PONG" }.',
    };
  } catch {
    return {
      id: 'upstash-ping',
      label,
      status: 'fail',
      detail: 'Upstash REST /ping returned invalid JSON.',
    };
  }
}

export async function checkUpstashPing(
  env: Record<string, string | undefined>,
  fetchFn: FetchLike,
  allowUnset: boolean,
): Promise<VerificationCheck> {
  const resolved = resolveUpstashCredentials(env, allowUnset);
  if (resolved.kind === 'result') return resolved.check;

  const endpoint = `${resolved.url.replace(/\/+$/, '')}/ping`;
  const result = await safeFetch(fetchFn, endpoint, {
    headers: { Authorization: `Bearer ${resolved.token}` },
    redirect: 'error',
  });
  if ('error' in result) {
    return {
      id: 'upstash-ping',
      label: 'Upstash Redis REST PING',
      status: 'fail',
      detail: result.error,
    };
  }
  return parseUpstashPingResponse(result.response);
}
