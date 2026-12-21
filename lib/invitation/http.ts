import {
  createRateLimitResponse,
  type RateLimitLocale,
} from '@/lib/rate-limit';

const GUEST_PRIVACY_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
};

export function guestJsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: GUEST_PRIVACY_HEADERS,
  });
}

export function negotiateGuestLocale(
  bodyLocale: RateLimitLocale | undefined,
  headers: Headers,
): RateLimitLocale {
  if (bodyLocale === 'en' || bodyLocale === 'id') return bodyLocale;
  const accept = headers.get('accept-language')?.toLowerCase() ?? '';
  return accept.startsWith('en') ? 'en' : 'id';
}

export function guestRateLimitResponse(
  retryAfterSec: number,
  locale: RateLimitLocale,
): Response {
  const response = createRateLimitResponse({ retryAfterSec, locale });
  response.headers.set('Referrer-Policy', 'no-referrer');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
}
