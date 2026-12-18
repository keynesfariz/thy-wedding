import { checkRateLimit } from '@/lib/rate-limit';
export async function allowSlugCheck(userId: string, now?: () => number) {
  return (await checkRateLimit('slugCheckPerUser', userId, { now })).success;
}
