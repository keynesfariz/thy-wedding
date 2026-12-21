import { cacheTags, invalidateSWR } from '@/lib/cache/tags';
import { logGuestAbuse } from '@/lib/invitation/abuse-log';
import { resolveWeddingGuest } from '@/lib/invitation/token';
import {
  checkRateLimit,
  claimDedupeKey,
  createRateLimitResponse,
  hashClientIp,
} from '@/lib/rate-limit';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import {
  WISH_AUTHOR_MAX_LENGTH,
  WISH_DEDUPE_TTL_SECONDS,
  WISH_MESSAGE_MAX_LENGTH,
  WISH_PAGE_SIZE,
  buildWishDedupeKey,
  capWishAuthorName,
  containsBlockedLink,
  countWishCodePoints,
  decodeWishCursor,
  encodeWishCursor,
  isValidDwellTime,
  postWishSchema,
  sanitizeWishAuthorName,
  sanitizeWishMessage,
} from '@/lib/wishes/guest';
import {
  wishErrorMessage,
  wishFeedbackMessage,
  type WishErrorCode,
  type WishLocale,
} from '@/lib/wishes/messages';
import type { z } from 'zod';

const ROUTE_PATH = '/api/guest/wishes';

const PRIVACY_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
};

interface ActiveWishesWedding {
  id: string;
  slug: string;
  locale: WishLocale;
  wishesTokenOnly: boolean;
  wishesRequireApproval: boolean;
}

type PostWishInput = z.infer<typeof postWishSchema>;

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: PRIVACY_HEADERS,
  });
}

function errorResponse(
  code: WishErrorCode,
  locale: WishLocale,
  status: number,
): Response {
  return jsonResponse(
    { error: { code, message: wishErrorMessage(code, locale) } },
    status,
  );
}

function requestLocale(
  bodyLocale: WishLocale | undefined,
  headers: Headers,
): WishLocale {
  if (bodyLocale === 'en' || bodyLocale === 'id') return bodyLocale;
  const accept = headers.get('accept-language')?.toLowerCase() ?? '';
  return accept.startsWith('en') ? 'en' : 'id';
}

function isWishesFeatureActive(
  features: Array<{
    feature_key: string;
    enabled: boolean;
    is_paid_feature: boolean;
    billing_status: string;
  }>,
): boolean {
  const feature = features.find((f) => f.feature_key === 'wishes');
  if (!feature?.enabled) return false;
  return !feature.is_paid_feature || feature.billing_status === 'paid';
}

async function findActiveWishesWedding(
  slug: string,
): Promise<ActiveWishesWedding | null> {
  const { data, error } = await createSupabaseAdminClient()
    .from('weddings')
    .select(
      'id, slug, locale, status, is_paid, wishes_token_only, wishes_require_approval, wedding_features(feature_key, enabled, is_paid_feature, billing_status)',
    )
    .eq('slug', slug)
    .eq('status', 'published')
    .eq('is_paid', true)
    .maybeSingle();

  if (error || !data || !isWishesFeatureActive(data.wedding_features)) {
    return null;
  }

  return {
    id: data.id,
    slug: data.slug,
    locale: data.locale === 'en' ? 'en' : 'id',
    wishesTokenOnly: Boolean(data.wishes_token_only),
    wishesRequireApproval: Boolean(data.wishes_require_approval),
  };
}

function checkBotDefenses(
  wedding: ActiveWishesWedding,
  input: PostWishInput,
  ipHash: string,
): Response | null {
  if (input.website && input.website.trim().length > 0) {
    logGuestAbuse({
      event: 'wish_honeypot_triggered',
      bucket: 'honeypot',
      ipHash,
      weddingId: wedding.id,
      path: ROUTE_PATH,
    });
    const fakeStatus = wedding.wishesRequireApproval ? 'pending' : 'approved';
    return jsonResponse(
      {
        ok: true,
        status: fakeStatus,
        message: wishFeedbackMessage(fakeStatus, wedding.locale),
      },
      201,
    );
  }

  if (!isValidDwellTime(input.clientMountedAtMs, Date.now())) {
    logGuestAbuse({
      event: 'wish_dwell_rejected',
      bucket: 'dwell',
      ipHash,
      weddingId: wedding.id,
      path: ROUTE_PATH,
    });
    return errorResponse('dwell_too_fast', wedding.locale, 422);
  }

  return null;
}

async function checkWishPostLimits(
  wedding: ActiveWishesWedding,
  ipHash: string,
): Promise<Response | null> {
  const [weddingLimit, ipLimit] = await Promise.all([
    checkRateLimit('wishPostPerWedding', `${ipHash}:${wedding.id}`),
    checkRateLimit('wishPostPerIp', ipHash),
  ]);

  if (weddingLimit.success && ipLimit.success) return null;

  const bucket = !weddingLimit.success ? 'wishPostPerWedding' : 'wishPostPerIp';
  const retryAfterSec = !weddingLimit.success
    ? weddingLimit.retryAfterSec
    : ipLimit.retryAfterSec;

  logGuestAbuse({
    event: 'wish_rate_limited',
    bucket,
    ipHash,
    weddingId: wedding.id,
    path: ROUTE_PATH,
  });

  const response = createRateLimitResponse({
    retryAfterSec,
    locale: wedding.locale,
  });
  response.headers.set('Referrer-Policy', 'no-referrer');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
}

type ResolvedAuthor =
  | { ok: true; guestId: string | null; authorName: string }
  | { ok: false; response: Response };

async function resolveAuthor(
  wedding: ActiveWishesWedding,
  rsvpToken: string | undefined,
  rawAuthorName: string | undefined,
  headers: Headers,
): Promise<ResolvedAuthor> {
  if (rsvpToken) {
    const resolved = await resolveWeddingGuest({
      weddingId: wedding.id,
      slug: wedding.slug,
      token: rsvpToken,
      headers,
      path: ROUTE_PATH,
    });
    if (resolved.ok) {
      return {
        ok: true,
        guestId: resolved.value.id,
        authorName: capWishAuthorName(resolved.value.displayName),
      };
    }
  }

  if (wedding.wishesTokenOnly) {
    return {
      ok: false,
      response: errorResponse('token_required', wedding.locale, 403),
    };
  }

  return {
    ok: true,
    guestId: null,
    authorName: sanitizeWishAuthorName(rawAuthorName ?? ''),
  };
}

function validateWishText(
  authorName: string,
  message: string,
  locale: WishLocale,
): Response | null {
  const authorLen = countWishCodePoints(authorName);
  if (authorLen < 1 || authorLen > WISH_AUTHOR_MAX_LENGTH) {
    return errorResponse('invalid_author_name', locale, 422);
  }

  const messageLen = countWishCodePoints(message);
  if (messageLen < 1 || messageLen > WISH_MESSAGE_MAX_LENGTH) {
    return errorResponse('invalid_message', locale, 422);
  }

  if (containsBlockedLink(authorName) || containsBlockedLink(message)) {
    return errorResponse('links_not_allowed', locale, 422);
  }

  return null;
}

async function resolveModerationStatus(
  wedding: ActiveWishesWedding,
  guestId: string | null,
  ipHash: string,
): Promise<'approved' | 'pending'> {
  if (wedding.wishesRequireApproval) return 'pending';
  if (guestId !== null) return 'approved';

  const burst = await checkRateLimit('wishTokenlessBurst', wedding.id);
  if (!burst.success) {
    logGuestAbuse({
      event: 'wish_burst_quarantined',
      bucket: 'wishTokenlessBurst',
      ipHash,
      weddingId: wedding.id,
      path: ROUTE_PATH,
    });
    return 'pending';
  }

  return 'approved';
}

async function isGuestAttending(
  weddingId: string,
  guestId: string | null,
): Promise<boolean> {
  if (!guestId) return false;
  const { data } = await createSupabaseAdminClient()
    .from('guest_occasion_rsvps')
    .select('id')
    .eq('wedding_id', weddingId)
    .eq('guest_id', guestId)
    .eq('status', 'attending')
    .limit(1)
    .maybeSingle();
  return Boolean(data);
}

async function insertAndRespond(input: {
  wedding: ActiveWishesWedding;
  guestId: string | null;
  authorName: string;
  message: string;
  moderationStatus: 'approved' | 'pending';
}): Promise<Response> {
  const { wedding, guestId, authorName, message, moderationStatus } = input;
  const { data, error } = await createSupabaseAdminClient()
    .from('wishes')
    .insert({
      wedding_id: wedding.id,
      guest_id: guestId,
      author_name: authorName,
      message,
      moderation_status: moderationStatus,
    })
    .select(
      'id, author_name, message, couple_reply, couple_replied_at, created_at',
    )
    .single();

  if (error || !data) {
    return errorResponse('server_error', wedding.locale, 500);
  }

  if (moderationStatus === 'pending') {
    return jsonResponse(
      {
        ok: true,
        status: 'pending',
        message: wishFeedbackMessage('pending', wedding.locale),
      },
      201,
    );
  }

  invalidateSWR(cacheTags.weddingWishes(wedding.id));
  const isAttending = await isGuestAttending(wedding.id, guestId);
  return jsonResponse(
    {
      ok: true,
      status: 'approved',
      message: wishFeedbackMessage('approved', wedding.locale),
      wish: {
        id: data.id,
        author_name: data.author_name,
        message: data.message,
        couple_reply: data.couple_reply,
        couple_replied_at: data.couple_replied_at,
        created_at: data.created_at,
        is_attending: isAttending,
      },
    },
    201,
  );
}

async function publishGuestWish(
  wedding: ActiveWishesWedding,
  input: PostWishInput,
  headers: Headers,
  ipHash: string,
): Promise<Response> {
  const author = await resolveAuthor(
    wedding,
    input.rsvpToken,
    input.authorName,
    headers,
  );
  if (!author.ok) return author.response;

  const message = sanitizeWishMessage(input.message ?? '');
  const validationError = validateWishText(
    author.authorName,
    message,
    wedding.locale,
  );
  if (validationError) return validationError;

  const dedupeKey = buildWishDedupeKey(wedding.id, author.authorName, message);
  const dedupe = await claimDedupeKey(dedupeKey, WISH_DEDUPE_TTL_SECONDS);
  if (!dedupe.claimed) {
    return errorResponse('duplicate_wish', wedding.locale, 409);
  }

  const moderationStatus = await resolveModerationStatus(
    wedding,
    author.guestId,
    ipHash,
  );

  return insertAndRespond({
    wedding,
    guestId: author.guestId,
    authorName: author.authorName,
    message,
    moderationStatus,
  });
}

export async function POST(request: Request): Promise<Response> {
  const rawBody = await request.json().catch(() => null);
  const parsed = postWishSchema.safeParse(rawBody);
  const reqLocale = requestLocale(
    parsed.success ? parsed.data.locale : undefined,
    request.headers,
  );
  if (!parsed.success) {
    return errorResponse('invalid_request', reqLocale, 400);
  }

  const wedding = await findActiveWishesWedding(parsed.data.slug);
  if (!wedding) {
    return errorResponse('not_found', reqLocale, 404);
  }

  const ipHash = hashClientIp(request.headers);
  const botResponse = checkBotDefenses(wedding, parsed.data, ipHash);
  if (botResponse) return botResponse;

  const rateLimited = await checkWishPostLimits(wedding, ipHash);
  if (rateLimited) return rateLimited;

  return publishGuestWish(wedding, parsed.data, request.headers, ipHash);
}

function parseLimit(raw: string | null): number {
  if (!raw) return WISH_PAGE_SIZE;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return WISH_PAGE_SIZE;
  return Math.min(parsed, WISH_PAGE_SIZE);
}

function buildWishesPage<T extends { created_at: string; id: string }>(
  rows: T[],
  limit: number,
): { items: T[]; nextCursor: string | null } {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items[items.length - 1];
  const nextCursor =
    hasMore && last ? encodeWishCursor(last.created_at, last.id) : null;
  return { items, nextCursor };
}

async function fetchWishesPageResponse(
  wedding: ActiveWishesWedding,
  cursor: { createdAt: string; id: string } | null,
  limit: number,
): Promise<Response> {
  const { data, error } = await createSupabaseAdminClient().rpc(
    'invitation_wishes',
    {
      p_id: wedding.id,
      p_before_created_at: cursor?.createdAt,
      p_before_id: cursor?.id,
      p_limit: limit + 1,
    },
  );
  if (error) {
    return errorResponse('server_error', wedding.locale, 500);
  }
  return jsonResponse(buildWishesPage(data ?? [], limit), 200);
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const slug = url.searchParams.get('slug')?.trim() ?? '';
  const reqLocale = requestLocale(undefined, request.headers);
  const wedding = slug ? await findActiveWishesWedding(slug) : null;
  if (!wedding) {
    return errorResponse('not_found', reqLocale, 404);
  }

  const rawCursor = url.searchParams.get('cursor');
  const cursor = rawCursor ? decodeWishCursor(rawCursor) : null;
  if (rawCursor && !cursor) {
    return errorResponse('invalid_cursor', wedding.locale, 400);
  }

  return fetchWishesPageResponse(
    wedding,
    cursor,
    parseLimit(url.searchParams.get('limit')),
  );
}
