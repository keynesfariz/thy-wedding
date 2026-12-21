import { cacheTags, invalidateSWR } from '@/lib/cache/tags';
import { logGuestAbuse } from '@/lib/invitation/abuse-log';
import {
  recordInvalidInvitationAttempt,
  resolveWeddingGuest,
} from '@/lib/invitation/token';
import {
  checkRateLimit,
  createRateLimitResponse,
  hashRateLimitIdentifier,
} from '@/lib/rate-limit';
import {
  isValidationErrorCode,
  rsvpErrorMessage,
  type RsvpErrorCode,
  type RsvpLocale,
} from '@/lib/rsvp/messages';
import {
  rsvpEnvelopeSchema,
  rsvpResponsesSchema,
  toRpcResponsesPayload,
} from '@/lib/rsvp/schema';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

const ROUTE_PATH = '/api/guest/rsvp';

const PRIVACY_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
};

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: PRIVACY_HEADERS,
  });
}

function errorResponse(
  code: RsvpErrorCode,
  locale: RsvpLocale,
  status: number,
): Response {
  return jsonResponse(
    { error: { code, message: rsvpErrorMessage(code, locale) } },
    status,
  );
}

function requestLocale(
  bodyLocale: RsvpLocale | undefined,
  headers: Headers,
): RsvpLocale {
  if (bodyLocale === 'en' || bodyLocale === 'id') return bodyLocale;
  const accept = headers.get('accept-language')?.toLowerCase() ?? '';
  return accept.startsWith('en') ? 'en' : 'id';
}

interface ActiveRsvpWedding {
  id: string;
  slug: string;
  locale: RsvpLocale;
}

async function findActiveRsvpWedding(
  slug: string,
): Promise<ActiveRsvpWedding | null> {
  const { data, error } = await createSupabaseAdminClient()
    .from('weddings')
    .select(
      'id, slug, locale, status, is_paid, wedding_features(feature_key, enabled, billing_status)',
    )
    .eq('slug', slug)
    .eq('status', 'published')
    .eq('is_paid', true)
    .maybeSingle();

  if (error || !data || data.status !== 'published' || data.is_paid !== true) {
    return null;
  }

  const smartRsvp = data.wedding_features.find(
    (f) => f.feature_key === 'smart_rsvp',
  );
  if (!smartRsvp?.enabled || smartRsvp.billing_status !== 'paid') return null;

  return {
    id: data.id,
    slug: data.slug,
    locale: data.locale === 'en' ? 'en' : 'id',
  };
}

async function checkValidSubmissionLimits(
  wedding: ActiveRsvpWedding,
  rsvpToken: string,
  ipHash: string,
): Promise<Response | null> {
  const tokenKey = hashRateLimitIdentifier(`${wedding.id}:${rsvpToken}`);
  const [tokenLimit, ipLimit] = await Promise.all([
    checkRateLimit('rsvpSubmitPerToken', tokenKey),
    checkRateLimit('rsvpSubmitPerIp', ipHash),
  ]);

  if (tokenLimit.success && ipLimit.success) return null;

  const bucket = !tokenLimit.success ? 'rsvpSubmitPerToken' : 'rsvpSubmitPerIp';
  const retryAfterSec = !tokenLimit.success
    ? tokenLimit.retryAfterSec
    : ipLimit.retryAfterSec;

  logGuestAbuse({
    event: 'rsvp_rate_limited',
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

function mapRpcError(
  message: string,
  weddingLocale: RsvpLocale,
  reqLocale: RsvpLocale,
): Response {
  if (message === 'invalid_invitation') {
    return errorResponse('invalid_invitation', reqLocale, 400);
  }
  if (isValidationErrorCode(message)) {
    return errorResponse(message, weddingLocale, 422);
  }
  return errorResponse('server_error', weddingLocale, 500);
}

async function persistGuestRsvp(
  wedding: ActiveRsvpWedding,
  rsvpToken: string,
  rawResponses: unknown,
  reqLocale: RsvpLocale,
): Promise<Response> {
  const parsed = rsvpResponsesSchema.safeParse(rawResponses);
  if (!parsed.success) {
    return errorResponse('invalid_responses', wedding.locale, 422);
  }

  const { data, error } = await createSupabaseAdminClient().rpc(
    'submit_guest_rsvp',
    {
      p_wedding_id: wedding.id,
      p_token: rsvpToken,
      p_responses: toRpcResponsesPayload(parsed.data),
    },
  );
  if (error) return mapRpcError(error.message, wedding.locale, reqLocale);

  invalidateSWR(cacheTags.weddingWishes(wedding.id));
  return jsonResponse({ ok: true, rsvps: data }, 200);
}

export async function POST(request: Request): Promise<Response> {
  const rawBody = await request.json().catch(() => null);
  const envelope = rsvpEnvelopeSchema.safeParse(rawBody);
  const reqLocale = requestLocale(
    envelope.success ? envelope.data.locale : undefined,
    request.headers,
  );
  if (!envelope.success) {
    return errorResponse('invalid_invitation', reqLocale, 400);
  }

  const { slug, rsvpToken } = envelope.data;
  const wedding = await findActiveRsvpWedding(slug);
  if (!wedding) {
    await recordInvalidInvitationAttempt({
      slug,
      headers: request.headers,
      path: ROUTE_PATH,
      weddingId: null,
    });
    return errorResponse('invalid_invitation', reqLocale, 400);
  }

  const resolved = await resolveWeddingGuest({
    weddingId: wedding.id,
    slug: wedding.slug,
    token: rsvpToken,
    headers: request.headers,
    path: ROUTE_PATH,
  });
  if (!resolved.ok) {
    return errorResponse('invalid_invitation', reqLocale, 400);
  }

  const rateLimited = await checkValidSubmissionLimits(
    wedding,
    rsvpToken,
    resolved.ipHash,
  );
  if (rateLimited) return rateLimited;

  return persistGuestRsvp(
    wedding,
    rsvpToken,
    (rawBody as Record<string, unknown>).responses,
    reqLocale,
  );
}
