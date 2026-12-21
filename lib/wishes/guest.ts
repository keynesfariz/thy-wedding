import { createHash } from 'node:crypto';
import { z } from 'zod';

export const WISH_AUTHOR_MAX_LENGTH = 80;
export const WISH_MESSAGE_MAX_LENGTH = 500;
const WISH_MIN_DWELL_MS = 1500;
export const WISH_DEDUPE_TTL_SECONDS = 600;
export const WISH_PAGE_SIZE = 15;

const PROTOCOL_OR_WWW_PATTERN =
  /(?:https?:\/\/|ftp:\/\/|mailto:|www\.|(?:^|[\s([{"'`])(?:wa\.me|t\.me|bit\.ly|tinyurl\.com|s\.id|linktr\.ee)\/)/i;

const BARE_DOMAIN_PATTERN =
  /(?:^|[\s([{"'`])(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:co\.id|my\.id|web\.id|biz\.id|or\.id|ac\.id|go\.id|com|net|org|id|xyz|site|online|vip|top|club|bet|win|live|pro|info|biz|io|me|gg|cc|tv|to|ly|ee|app|dev|shop|store|fun|asia|link|click|icu|buzz|world|space|tech|casino|poker|slot)(?:$|[\s/)\]}"',!?;:])/i;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const postWishSchema = z.object({
  slug: z.string().trim().min(1).max(120),
  authorName: z.string().optional(),
  message: z.string().optional(),
  rsvpToken: z.string().trim().optional(),
  website: z.string().optional(),
  clientMountedAtMs: z.number().optional(),
  locale: z.enum(['en', 'id']).optional(),
});

export function countWishCodePoints(value: string): number {
  return Array.from(value).length;
}

export function sanitizeWishAuthorName(value: string): string {
  return value
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function capWishAuthorName(value: string): string {
  return Array.from(sanitizeWishAuthorName(value))
    .slice(0, WISH_AUTHOR_MAX_LENGTH)
    .join('')
    .trim();
}

export function sanitizeWishMessage(value: string): string {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(/(?!\n)[\p{Cc}\p{Cf}]/gu, '')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function containsBlockedLink(value: string): boolean {
  return PROTOCOL_OR_WWW_PATTERN.test(value) || BARE_DOMAIN_PATTERN.test(value);
}

export function isValidDwellTime(
  clientMountedAtMs: number | undefined,
  nowMs: number,
): boolean {
  if (
    typeof clientMountedAtMs !== 'number' ||
    !Number.isFinite(clientMountedAtMs)
  ) {
    return false;
  }
  return nowMs - clientMountedAtMs >= WISH_MIN_DWELL_MS;
}

function normalizeForDedupe(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

export function buildWishDedupeKey(
  weddingId: string,
  authorName: string,
  message: string,
): string {
  const payload = `${normalizeForDedupe(authorName)}|${normalizeForDedupe(message)}`;
  const digest = createHash('sha256').update(payload).digest('hex');
  return `wish:dedupe:${weddingId}:${digest}`;
}

export function encodeWishCursor(createdAt: string, id: string): string {
  return Buffer.from(JSON.stringify({ c: createdAt, i: id }), 'utf8').toString(
    'base64url',
  );
}

export function decodeWishCursor(
  cursor: string,
): { createdAt: string; id: string } | null {
  try {
    const raw = Buffer.from(cursor, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const { c, i } = parsed as { c?: unknown; i?: unknown };
    if (typeof c !== 'string' || typeof i !== 'string') return null;
    if (Number.isNaN(Date.parse(c)) || !UUID_PATTERN.test(i)) return null;
    return { createdAt: c, id: i };
  } catch {
    return null;
  }
}

export function buildWishesPage<T extends { created_at: string; id: string }>(
  rows: T[],
  limit = WISH_PAGE_SIZE,
): { items: T[]; nextCursor: string | null } {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items[items.length - 1];
  const nextCursor =
    hasMore && last ? encodeWishCursor(last.created_at, last.id) : null;
  return { items, nextCursor };
}
