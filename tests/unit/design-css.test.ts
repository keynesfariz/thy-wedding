import { afterEach, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/designs/[versionId]/style.css/route';
import { resetInMemoryRateLimitStore } from '@/lib/rate-limit';
const access = vi.hoisted(() => ({
  getPublicDesignVersionCss: vi.fn(),
  getPrivateDesignVersionCss: vi.fn(),
}));
vi.mock('@/lib/design-css', () => access);
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  resetInMemoryRateLimitStore();
});
const version = '019c0000-0000-7000-8000-000000000101';
function css(versionId: string, headers: Record<string, string> = {}) {
  return GET(
    new Request('https://example.org/api/designs/' + versionId + '/style.css', {
      headers,
    }),
    { params: Promise.resolve({ versionId }) },
  );
}
it('shares a 30 miss limit per IP across malformed URLs without database or session access', async () => {
  vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
  const headers = { 'x-forwarded-for': '203.0.113.1' };
  for (let i = 0; i < 30; i++) {
    const response = await css('bogus' + i, headers);
    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  }
  const limited = await css('bad', headers);
  expect(limited.status).toBe(429);
  expect(limited.headers.get('retry-after')).toMatch(/^\d+$/);
  expect(limited.headers.get('cache-control')).toBe('no-store');
  expect(limited.headers.get('x-content-type-options')).toBe('nosniff');
  expect((await css('bad', { 'x-forwarded-for': '203.0.113.2' })).status).toBe(
    404,
  );
  expect(access.getPublicDesignVersionCss).not.toHaveBeenCalled();
  expect(access.getPrivateDesignVersionCss).not.toHaveBeenCalled();
});
it('serves public CSS and weakly matching validators without accessing cookies', async () => {
  const tag = 'W/"' + version + '-s2"';
  access.getPublicDesignVersionCss.mockResolvedValue({
    sanitized_css: 'body{}',
    sanitizer_version: '2',
  });
  const response = await css(version);
  expect(response.status).toBe(200);
  expect(await response.text()).toBe('body{}');
  expect(response.headers.get('content-type')).toBe('text/css; charset=utf-8');
  expect(response.headers.get('etag')).toBe(tag);
  expect(response.headers.get('cache-control')).toBe(
    'public, max-age=31536000, s-maxage=31536000, immutable',
  );
  expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  for (const validator of [tag, '*', '"other", ' + tag.slice(2)]) {
    const cached = await css(version, { 'if-none-match': validator });
    expect(cached.status).toBe(304);
    expect(await cached.text()).toBe('');
    expect(cached.headers.get('etag')).toBe(tag);
  }
  expect(access.getPrivateDesignVersionCss).not.toHaveBeenCalled();
});
it('keeps draft CSS private even with a wildcard validator', async () => {
  access.getPrivateDesignVersionCss.mockResolvedValue({
    sanitized_css: 'draft',
  });
  const response = await css(version, { 'if-none-match': '*' });
  expect(response.status).toBe(200);
  expect(await response.text()).toBe('draft');
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(response.headers.get('vary')).toBe('Cookie');
  expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  expect(response.headers.has('etag')).toBe(false);
});
