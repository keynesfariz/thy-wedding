import {
  checkRateLimit,
  hashClientIp,
  hashRateLimitIdentifier,
  createRateLimitResponse,
} from '@/lib/rate-limit';

export async function limitMagicLink(email: string, headers: Headers) {
  const ip = await checkRateLimit('authMagicLinkPerIp', hashClientIp(headers));
  if (!ip.success) return createRateLimitResponse(ip);
  const address = await checkRateLimit(
    'authMagicLinkPerEmail',
    hashRateLimitIdentifier(email.trim().toLowerCase()),
  );
  if (!address.success) return createRateLimitResponse(address);
}
