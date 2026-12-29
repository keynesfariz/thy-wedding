import { checkRateLimit } from '@/lib/rate-limit';

export const INVALID_SLUG_MESSAGE =
  'Use 3–80 lowercase letters or numbers separated by single hyphens.';

export async function allowSlugCheck(userId: string, now?: () => number) {
  return (await checkRateLimit('slugCheckPerUser', userId, { now })).success;
}

export function validSlug(slug: string) {
  return (
    typeof slug === 'string' &&
    slug.length >= 3 &&
    slug.length <= 80 &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
  );
}
