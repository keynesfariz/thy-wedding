import { allowSlugCheck } from '@/lib/wedding/slug';
import { limitMagicLink } from '@/lib/auth/limit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  RATE_LIMIT_POLICIES,
  checkRateLimit,
  claimDedupeKey,
  createRateLimitResponse,
  extractClientIp,
  hashClientIp,
  hashRateLimitIdentifier,
  normalizeIp,
  resetInMemoryRateLimitStore,
  type DedupeBackend,
  type RateLimitBackend,
  type RateLimitLocale,
  type RateLimitPolicyName,
  type RateLimitResult,
} from '@/lib/rate-limit';

const ORIGINAL_SECRET = process.env.RATE_LIMIT_HMAC_SECRET;
const ORIGINAL_UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
const ORIGINAL_UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

describe('rate-limit IP extraction, IPv6 /64 normalization, and HMAC-SHA256 keying', () => {
  beforeEach(() => {
    delete process.env.RATE_LIMIT_HMAC_SECRET;
  });

  afterEach(() => {
    if (ORIGINAL_SECRET === undefined) {
      delete process.env.RATE_LIMIT_HMAC_SECRET;
    } else {
      process.env.RATE_LIMIT_HMAC_SECRET = ORIGINAL_SECRET;
    }
  });

  it('prefers x-real-ip over x-forwarded-for, falls back to leftmost x-forwarded-for, strips ports and IPv4-mapped IPv6 prefixes, and defaults cleanly', () => {
    expect(
      extractClientIp(
        new Headers({
          'x-real-ip': '203.0.113.42',
          'x-forwarded-for': '198.51.100.1, 10.0.0.1',
        }),
      ),
    ).toBe('203.0.113.42');

    expect(
      extractClientIp(
        new Headers({
          'x-forwarded-for': ' 198.51.100.7 , 10.0.0.2 ',
        }),
      ),
    ).toBe('198.51.100.7');

    expect(
      extractClientIp({
        'x-real-ip': '::ffff:203.0.113.9',
      }),
    ).toBe('203.0.113.9');

    expect(
      extractClientIp({
        'x-forwarded-for': '[2001:db8:abcd:12::1]:44321, 10.0.0.1',
      }),
    ).toBe('2001:db8:abcd:12::1');

    expect(
      extractClientIp({
        'x-real-ip': '203.0.113.8:54321',
      }),
    ).toBe('203.0.113.8');

    expect(
      extractClientIp({
        'x-forwarded-for': ', , 198.51.100.77, 10.0.0.1',
      }),
    ).toBe('198.51.100.77');

    expect(
      extractClientIp({
        'x-forwarded-for': ' , , ',
      }),
    ).toBe('127.0.0.1');

    expect(extractClientIp(new Headers())).toBe('127.0.0.1');
  });

  it('normalizes IPv6 addresses sharing a /64 prefix to the exact same canonical network prefix while separating distinct /64 prefixes', () => {
    const a = normalizeIp('2001:db8:abcd:12::1');
    const b = normalizeIp('2001:0db8:ABCD:0012:ffff:9999:1:2');
    const c = normalizeIp('2001:db8:abcd:13::1');

    expect(a).toBe('2001:0db8:abcd:0012::/64');
    expect(b).toBe('2001:0db8:abcd:0012::/64');
    expect(c).toBe('2001:0db8:abcd:0013::/64');

    expect(normalizeIp('::1')).toBe('0000:0000:0000:0000::/64');
    expect(normalizeIp('::ffff:192.0.2.128')).toBe('192.0.2.128');
    expect(normalizeIp('2001:db8:1:2::192.0.2.128')).toBe(
      '2001:0db8:0001:0002::/64',
    );
    expect(normalizeIp('fe80::1%eth0')).toBe('fe80:0000:0000:0000::/64');
    expect(normalizeIp('203.0.113.42')).toBe('203.0.113.42');
  });

  it.each([
    '2001:db8::192.0.2.256',
    '2001:db8::192.0.2.1:2',
    '2001:db8::zzzz',
    '2001::db8::1',
  ])('leaves malformed IPv6 address %s outside normalized networks', (ip) => {
    expect(normalizeIp(ip)).toBe(ip);
  });

  it('derives deterministic 64-hex HMAC-SHA256 keys without exposing raw IP addresses', () => {
    process.env.RATE_LIMIT_HMAC_SECRET = 'test-hmac-secret-value';

    const ip = '203.0.113.42';
    const hash1 = hashClientIp(ip);
    const hash2 = hashClientIp(new Headers({ 'x-real-ip': ip }));

    expect(hash1).toBe(hash2);
    expect(hash1).toMatch(/^[0-9a-f]{64}$/);
    expect(hash1).not.toContain(ip);

    // Same IPv6 /64 prefix hashes identically regardless of interface ID
    expect(hashClientIp('2001:db8:abcd:12::1')).toBe(
      hashClientIp('2001:db8:abcd:12:dead:beef:cafe:1'),
    );

    // Changing HMAC secret changes the derived digest
    const directWithSecretA = hashRateLimitIdentifier('user@example.com');
    process.env.RATE_LIMIT_HMAC_SECRET = 'different-hmac-secret-value';
    const directWithSecretB = hashRateLimitIdentifier('user@example.com');
    expect(directWithSecretA).not.toBe(directWithSecretB);
  });

  it('warns once and uses a stable per-process ephemeral secret instead of the dev fallback when NODE_ENV=production and RATE_LIMIT_HMAC_SECRET is unset', () => {
    delete process.env.RATE_LIMIT_HMAC_SECRET;
    const devFallbackDigest = hashRateLimitIdentifier('203.0.113.42');

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubEnv('NODE_ENV', 'production');

    try {
      const prodDigest1 = hashRateLimitIdentifier('203.0.113.42');
      const prodDigest2 = hashRateLimitIdentifier('203.0.113.42');

      expect(prodDigest1).toMatch(/^[0-9a-f]{64}$/);
      expect(prodDigest1).toBe(prodDigest2);
      expect(prodDigest1).not.toBe(devFallbackDigest);
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(JSON.parse(String(warnSpy.mock.calls[0]?.[0]))).toEqual({
        event: 'rate_limit_hmac_secret_missing',
      });
    } finally {
      vi.unstubAllEnvs();
      warnSpy.mockRestore();
    }
  });
});

describe('rate-limit policy presets and in-memory sliding-window fallback', () => {
  beforeEach(() => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    resetInMemoryRateLimitStore();
  });

  afterEach(() => {
    if (ORIGINAL_UPSTASH_URL === undefined) {
      delete process.env.UPSTASH_REDIS_REST_URL;
    } else {
      process.env.UPSTASH_REDIS_REST_URL = ORIGINAL_UPSTASH_URL;
    }

    if (ORIGINAL_UPSTASH_TOKEN === undefined) {
      delete process.env.UPSTASH_REDIS_REST_TOKEN;
    } else {
      process.env.UPSTASH_REDIS_REST_TOKEN = ORIGINAL_UPSTASH_TOKEN;
    }

    resetInMemoryRateLimitStore();
  });

  it('allows thirty media requests per user in ten minutes', async () => {
    const attempt = (key: string, ms = 0) =>
      checkRateLimit('mediaUploadPerUser', key, { now: () => ms });
    for (let i = 0; i < 30; i++)
      expect((await attempt('sam')).success).toBe(true);
    expect((await attempt('sam', 599999)).success).toBe(false);
    expect((await attempt('alex')).success).toBe(true);
    expect((await attempt('sam', 600001)).success).toBe(true);
  });

  it('limits slug checks to 30 per user per minute', async () => {
    for (let n = 0; n < 30; n++)
      expect(await allowSlugCheck('sam', () => 0)).toBe(true);
    expect(await allowSlugCheck('sam', () => 59999)).toBe(false);
    expect(await allowSlugCheck('alex', () => 59999)).toBe(true);
    expect(await allowSlugCheck('sam', () => 60001)).toBe(true);
  });

  it('exposes all 13 locked rate-limit policy presets with exact limits and windows', () => {
    expect(RATE_LIMIT_POLICIES.invalidInvitePerSlug).toMatchObject({
      limit: 10,
      window: '15 m',
      windowMs: 15 * 60_000,
    });
    expect(RATE_LIMIT_POLICIES.invalidInvitePerIp).toMatchObject({
      limit: 25,
      window: '15 m',
      windowMs: 15 * 60_000,
    });
    expect(RATE_LIMIT_POLICIES.rsvpSubmitPerToken).toMatchObject({
      limit: 10,
      window: '1 h',
      windowMs: 60 * 60_000,
    });
    expect(RATE_LIMIT_POLICIES.rsvpSubmitPerIp).toMatchObject({
      limit: 60,
      window: '15 m',
      windowMs: 15 * 60_000,
    });
    expect(RATE_LIMIT_POLICIES.wishPostPerWedding).toMatchObject({
      limit: 5,
      window: '15 m',
      windowMs: 15 * 60_000,
    });
    expect(RATE_LIMIT_POLICIES.wishPostPerIp).toMatchObject({
      limit: 15,
      window: '15 m',
      windowMs: 15 * 60_000,
    });
    expect(RATE_LIMIT_POLICIES.wishTokenlessBurst).toMatchObject({
      limit: 20,
      window: '10 m',
      windowMs: 10 * 60_000,
    });
    expect(RATE_LIMIT_POLICIES.designCssMiss).toMatchObject({
      limit: 30,
      window: '5 m',
      windowMs: 5 * 60_000,
    });
    expect(RATE_LIMIT_POLICIES.authMagicLinkPerEmail).toMatchObject({
      limit: 3,
      window: '15 m',
      windowMs: 15 * 60_000,
    });
    expect(RATE_LIMIT_POLICIES.authMagicLinkPerIp).toMatchObject({
      limit: 10,
      window: '15 m',
      windowMs: 15 * 60_000,
    });
    expect(RATE_LIMIT_POLICIES.aiGeneratePerUser).toMatchObject({
      limit: 5,
      window: '5 m',
      windowMs: 5 * 60_000,
    });
    expect(RATE_LIMIT_POLICIES.mediaUploadPerUser).toMatchObject({
      limit: 30,
      window: '10 m',
      windowMs: 10 * 60_000,
    });
    expect(RATE_LIMIT_POLICIES.slugCheckPerUser).toMatchObject({
      limit: 30,
      window: '1 m',
      windowMs: 60_000,
    });
  });

  it('enforces sliding-window budgets in memory when Upstash env vars are unset and releases slots as timestamps slide out', async () => {
    let nowMs = 1_700_000_000_000;
    const now = () => nowMs;
    const key = hashRateLimitIdentifier('couple@example.com');

    // authMagicLinkPerEmail has limit 3 per 15 minutes
    const r1 = await checkRateLimit('authMagicLinkPerEmail', key, { now });
    expect(r1).toMatchObject({
      success: true,
      limit: 3,
      remaining: 2,
      retryAfterSec: 0,
    });

    nowMs += 60_000; // +1 min
    const r2 = await checkRateLimit('authMagicLinkPerEmail', key, { now });
    expect(r2).toMatchObject({ success: true, remaining: 1, retryAfterSec: 0 });

    nowMs += 60_000; // +2 min
    const r3 = await checkRateLimit('authMagicLinkPerEmail', key, { now });
    expect(r3).toMatchObject({ success: true, remaining: 0, retryAfterSec: 0 });

    // 4th request at +2 min must be denied with Retry-After covering until r1 expires (+13 min = 780s)
    const r4 = await checkRateLimit('authMagicLinkPerEmail', key, { now });
    expect(r4.success).toBe(false);
    expect(r4.remaining).toBe(0);
    expect(r4.retryAfterSec).toBe(13 * 60);

    // Different key under same policy is unaffected
    const otherKeyResult = await checkRateLimit(
      'authMagicLinkPerEmail',
      hashRateLimitIdentifier('other@example.com'),
      { now },
    );
    expect(otherKeyResult.success).toBe(true);
    expect(otherKeyResult.remaining).toBe(2);

    // Advance past r1's 15-minute window (+15 min + 1 ms from start): 1 slot slides free!
    nowMs = 1_700_000_000_000 + 15 * 60_000 + 1;
    const r5 = await checkRateLimit('authMagicLinkPerEmail', key, { now });
    expect(r5.success).toBe(true);
    expect(r5.remaining).toBe(0);

    // Reset clears all in-memory buckets
    resetInMemoryRateLimitStore();
    const afterReset = await checkRateLimit('authMagicLinkPerEmail', key, {
      now,
    });
    expect(afterReset.success).toBe(true);
    expect(afterReset.remaining).toBe(2);
  });

  it('fails open on backend errors via injectable seam and emits a structured non-PII warning', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const sensitiveKey = '203.0.113.42:AbCdEf123456:?invite=AbCdEf123456';
    const policy: RateLimitPolicyName = 'invalidInvitePerSlug';
    const failingBackend: RateLimitBackend = {
      async limit() {
        throw new Error('Upstash Redis timeout after 5000ms');
      },
    };

    try {
      const result: RateLimitResult = await checkRateLimit(
        policy,
        sensitiveKey,
        {
          now: () => 1_700_000_000_000,
          backend: failingBackend,
        },
      );

      expect(result).toEqual({
        success: true,
        degraded: true,
        limit: RATE_LIMIT_POLICIES.invalidInvitePerSlug.limit,
        remaining: RATE_LIMIT_POLICIES.invalidInvitePerSlug.limit,
        reset:
          1_700_000_000_000 + RATE_LIMIT_POLICIES.invalidInvitePerSlug.windowMs,
        retryAfterSec: 0,
      });

      expect(warnSpy).toHaveBeenCalledTimes(1);
      const loggedPayload = String(warnSpy.mock.calls[0]?.[0]);
      const parsed = JSON.parse(loggedPayload) as Record<string, unknown>;
      expect(parsed).toEqual({
        event: 'rate_limit_backend_error',
        policy: 'invalidInvitePerSlug',
        errorMessage: 'Upstash Redis timeout after 5000ms',
      });
      expect(loggedPayload).not.toContain('203.0.113.42');
      expect(loggedPayload).not.toContain('AbCdEf123456');
      expect(loggedPayload).not.toContain('invite=');
    } finally {
      warnSpy.mockRestore();
    }
  });
});

describe('createRateLimitResponse', () => {
  it('formats standardized 429 JSON responses with Retry-After and localized en/id copy', async () => {
    const locales: Array<{ locale: RateLimitLocale; expectedSnippet: RegExp }> =
      [
        { locale: 'en', expectedSnippet: /too many requests/i },
        { locale: 'id', expectedSnippet: /terlalu banyak permintaan/i },
      ];

    for (const { locale, expectedSnippet } of locales) {
      const response = createRateLimitResponse({
        retryAfterSec: 42.2,
        locale,
      });

      expect(response.status).toBe(429);
      expect(response.headers.get('Content-Type')).toBe(
        'application/json; charset=utf-8',
      );
      expect(response.headers.get('Retry-After')).toBe('43');
      expect(response.headers.get('Cache-Control')).toBe('no-store');

      const body = (await response.json()) as {
        error: { code: string; message: string; retryAfterSec: number };
      };
      expect(body.error.code).toBe('rate_limited');
      expect(body.error.retryAfterSec).toBe(43);
      expect(body.error.message).toMatch(expectedSnippet);
    }

    // Clamps retryAfterSec to minimum 1 second and defaults to 'en'
    const minResponse = createRateLimitResponse({ retryAfterSec: 0 });
    expect(minResponse.headers.get('Retry-After')).toBe('1');
    const minBody = (await minResponse.json()) as {
      error: { code: string; message: string; retryAfterSec: number };
    };
    expect(minBody.error.retryAfterSec).toBe(1);
    expect(minBody.error.message).toMatch(/too many requests/i);
  });
});

it('limits Magic Links per normalized email and across addresses on one IP', async () => {
  resetInMemoryRateLimitStore();
  const attempt = (email: string) => limitMagicLink(email, new Headers());
  for (let i = 0; i < 3; i++)
    expect(await attempt('User@site.com')).toBeUndefined();
  expect((await attempt(' user@site.com '))?.status).toBe(429);
  for (let i = 4; i < 10; i++)
    expect(await attempt(i + '@site.com')).toBeUndefined();
  const blocked = await attempt('other@site.com');
  expect(blocked?.status).toBe(429);
  expect(Number(blocked?.headers.get('Retry-After'))).toBeGreaterThan(890);
});

describe('claimDedupeKey (10-minute fail-open dedupe)', () => {
  beforeEach(() => {
    resetInMemoryRateLimitStore();
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  afterEach(() => {
    if (ORIGINAL_UPSTASH_URL === undefined) {
      delete process.env.UPSTASH_REDIS_REST_URL;
    } else {
      process.env.UPSTASH_REDIS_REST_URL = ORIGINAL_UPSTASH_URL;
    }
    if (ORIGINAL_UPSTASH_TOKEN === undefined) {
      delete process.env.UPSTASH_REDIS_REST_TOKEN;
    } else {
      process.env.UPSTASH_REDIS_REST_TOKEN = ORIGINAL_UPSTASH_TOKEN;
    }
  });

  it('claims once in memory, rejects duplicates within TTL, and allows re-claim after expiry', async () => {
    let now = 1_700_000_000_000;
    const clock = () => now;
    const key = 'wish:dedupe:wedding-1:abc123';

    expect(await claimDedupeKey(key, 600, { now: clock })).toEqual({
      claimed: true,
    });
    expect(await claimDedupeKey(key, 600, { now: clock })).toEqual({
      claimed: false,
    });

    now += 599_999;
    expect(await claimDedupeKey(key, 600, { now: clock })).toEqual({
      claimed: false,
    });

    now += 1;
    expect(await claimDedupeKey(key, 600, { now: clock })).toEqual({
      claimed: true,
    });
  });

  it('fails open with degraded=true and non-PII warning when the dedupe backend throws', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const brokenBackend: DedupeBackend = {
        claim: async () => {
          throw new Error('Redis connection refused');
        },
      };
      const result = await claimDedupeKey('wish:dedupe:w1:hash', 600, {
        backend: brokenBackend,
      });
      expect(result).toEqual({ claimed: true, degraded: true });
      expect(warnSpy).toHaveBeenCalledTimes(1);
      const parsed = JSON.parse(String(warnSpy.mock.calls[0]?.[0])) as Record<
        string,
        unknown
      >;
      expect(parsed).toEqual({
        event: 'dedupe_backend_error',
        errorMessage: 'Redis connection refused',
      });
    } finally {
      warnSpy.mockRestore();
    }
  });
});
