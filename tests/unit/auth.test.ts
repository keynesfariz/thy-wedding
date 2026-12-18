import { expect, it } from 'vitest';
import { destination } from '@/lib/auth/redirect';
import { GET } from '@/app/auth/callback/route';
import { POST } from '@/app/api/auth/magic-link/route';

it.each([
  '//evil.org',
  'https://evil.org',
  '/\\evil.org',
  '/bad%',
  '/%2fevil.org',
  '/..//evil.org',
])('rejects %s', (next) => {
  expect(destination(new URLSearchParams({ next }), false)).toBe('/dashboard');
});
it('keeps handoffs from protected routes but gives invitations priority', () => {
  const params = new URLSearchParams({
    next: '/dashboard?features=music',
    remix: 'garden',
  });
  expect(destination(params, true)).toBe(
    '/onboarding?features=music&remix=garden',
  );
  params.set('next', '/invites/abc');
  expect(destination(params, true)).toBe('/invites/abc?remix=garden');
});

it('rejects cross-origin requests and invalid emails before issuing a Magic Link', async () => {
  const send = (origin: string) =>
    POST(
      new Request('https://example.com/api/auth/magic-link', {
        method: 'POST',
        headers: { origin, host: 'example.com' },
        body: JSON.stringify({ email: 'invalid' }),
      }),
    );
  expect((await send('https://evil.com')).status).toBe(403);
  expect((await send('https://example.com')).status).toBe(400);
});

it('rejects non-login token types before attempting exchange', async () => {
  await expect(
    GET(
      new Request(
        'https://example.com/auth/callback?type=recovery&token_hash=x',
      ),
    ),
  ).rejects.toMatchObject({
    digest: expect.stringContaining('/login?error=expired'),
  });
});
