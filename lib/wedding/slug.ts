import { checkRateLimit } from '@/lib/rate-limit';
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
