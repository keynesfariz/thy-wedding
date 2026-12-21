import { createHash } from 'node:crypto';
import { cacheLife, cacheTag } from 'next/cache';
import { cacheTags } from '@/lib/cache/tags';
import {
  checkRateLimit,
  exhausted,
  hashClientIp,
  hashRateLimitIdentifier,
} from '@/lib/rate-limit';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { logGuestAbuse } from './abuse-log';

const RSVP_TOKEN_REGEX = /^[A-Za-z0-9]{12}$/;

function isValidRsvpTokenFormat(token: string): boolean {
  return RSVP_TOKEN_REGEX.test(token);
}

// Guest creation and token rotation must expire the wedding tag. Never
// authorize with this hint: revocations are checked by the live scoped RPC.
async function fingerprints(id: string, salt: string) {
  'use cache: remote';
  cacheLife('minutes');
  cacheTag(cacheTags.wedding(id));
  const { data } = await createSupabaseAdminClient()
    .rpc('invitation_fingerprints', { p_id: id, p_salt: salt })
    .throwOnError();
  return new Set(data);
}

async function matchesFingerprint(weddingId: string, token: string) {
  const salt = hashRateLimitIdentifier('invitation:' + weddingId);
  const digest = createHash('sha256')
    .update(salt + token)
    .digest('hex');
  return (await fingerprints(weddingId, salt)).has(digest);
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
  let wasBlocked = false;

  if (isValidRsvpTokenFormat(input.token)) {
    const [ipExhausted, slugExhausted] = await Promise.all([
      exhausted('invalidInvitePerIp', ipHash),
      exhausted('invalidInvitePerSlug', `${ipHash}:${input.slug}`),
    ]);
    wasBlocked = ipExhausted || slugExhausted;

    if (
      !wasBlocked ||
      (await matchesFingerprint(input.weddingId, input.token))
    ) {
      const value = await input.lookup();
      if (value !== null) {
        return { ok: true, value, ipHash };
      }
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
