export type RateLimitLocale = 'en' | 'id';

const RATE_LIMIT_MESSAGES: Record<RateLimitLocale, string> = {
  en: 'Too many requests. Please wait a moment and try again.',
  id: 'Terlalu banyak permintaan. Silakan tunggu sebentar dan coba lagi.',
};

interface CreateRateLimitResponseOptions {
  retryAfterSec: number;
  locale?: RateLimitLocale;
}

export function createRateLimitResponse(
  options: CreateRateLimitResponseOptions,
): Response {
  const retryAfterSec = Math.max(1, Math.ceil(options.retryAfterSec));
  const locale: RateLimitLocale = options.locale ?? 'en';

  return new Response(
    JSON.stringify({
      error: {
        code: 'rate_limited',
        message: RATE_LIMIT_MESSAGES[locale],
        retryAfterSec,
      },
    }),
    {
      status: 429,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Retry-After': String(retryAfterSec),
        'Cache-Control': 'no-store',
      },
    },
  );
}
