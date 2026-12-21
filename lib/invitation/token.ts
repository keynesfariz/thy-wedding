import { RSVP_TOKEN_REGEX } from '@/lib/guests/token';
import { checkRateLimit, exhausted, hashClientIp } from '@/lib/rate-limit';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { logGuestAbuse } from './abuse-log';

function isValidRsvpTokenFormat(token: string): boolean {
  return RSVP_TOKEN_REGEX.test(token);
}

export async function isInvalidTokenBucketExhausted(
  ipHash: string,
  slug: string,
): Promise<boolean> {
  const [ipExhausted, slugExhausted] = await Promise.all([
    exhausted('invalidInvitePerIp', ipHash),
    exhausted('invalidInvitePerSlug', `${ipHash}:${slug}`),
  ]);
  return ipExhausted || slugExhausted;
}

export async function recordInvalidInvitationAttempt(input: {
  slug: string;
  headers: Headers;
  path: string;
  weddingId: string | null;
  wasBlocked?: boolean;
}): Promise<string> {
  const ipHash = hashClientIp(input.headers);
  const [ipRes, slugRes] = await Promise.all([
    checkRateLimit('invalidInvitePerIp', ipHash),
    checkRateLimit('invalidInvitePerSlug', `${ipHash}:${input.slug}`),
  ]);

  if (input.wasBlocked) {
    logGuestAbuse({
      event: 'invalid_token_throttled',
      bucket: !slugRes.success ? 'invalidInvitePerSlug' : 'invalidInvitePerIp',
      ipHash,
      weddingId: input.weddingId,
      path: input.path,
    });
  } else if (!slugRes.success || !ipRes.success) {
    logGuestAbuse({
      event: 'invalid_token_rate_limited',
      bucket: !slugRes.success ? 'invalidInvitePerSlug' : 'invalidInvitePerIp',
      ipHash,
      weddingId: input.weddingId,
      path: input.path,
    });
  }

  return ipHash;
}

type ScopedTokenResult<T> =
  | { ok: true; value: T; ipHash: string }
  | { ok: false; reason: 'invalid' | 'throttled'; ipHash: string };

export async function resolveScopedToken<T>(input: {
  weddingId: string;
  slug: string;
  token: string;
  headers: Headers;
  path: string;
  lookup: () => Promise<T | null>;
}): Promise<ScopedTokenResult<T>> {
  const ipHash = hashClientIp(input.headers);
  const wasBlocked = await isInvalidTokenBucketExhausted(ipHash, input.slug);

  if (!wasBlocked && isValidRsvpTokenFormat(input.token)) {
    const value = await input.lookup();
    if (value !== null) {
      return { ok: true, value, ipHash };
    }
  }

  await recordInvalidInvitationAttempt({
    slug: input.slug,
    headers: input.headers,
    path: input.path,
    weddingId: input.weddingId,
    wasBlocked,
  });

  return {
    ok: false,
    reason: wasBlocked ? 'throttled' : 'invalid',
    ipHash,
  };
}

interface ResolvedWeddingGuest {
  id: string;
  displayName: string;
}

export async function resolveWeddingGuest(input: {
  weddingId: string;
  slug: string;
  token: string;
  headers: Headers;
  path: string;
}): Promise<ScopedTokenResult<ResolvedWeddingGuest>> {
  return resolveScopedToken({
    ...input,
    lookup: async () => {
      const { data, error } = await createSupabaseAdminClient()
        .from('guests')
        .select('id, display_name')
        .eq('wedding_id', input.weddingId)
        .eq('rsvp_token', input.token)
        .maybeSingle();

      if (error || !data) return null;
      return { id: data.id, displayName: data.display_name };
    },
  });
}
