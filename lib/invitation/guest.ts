import { createHash } from 'node:crypto';
import { cacheLife, cacheTag } from 'next/cache';
import { cacheTags } from '@/lib/cache/tags';
import {
  checkRateLimit,
  hashClientIp,
  exhausted,
  hashRateLimitIdentifier,
} from '@/lib/rate-limit';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { visibleDetails, eventPhotos, mediaUrls } from './details';
import type {
  GuestPersonalizationContext,
  WeddingInvitationViewModel as Wedding,
} from './model';

function scalar(value: string | string[] | undefined) {
  return typeof value === 'string' ? value : '';
}
export function sanitizeName(value: string) {
  return Array.from(value.replace(/[\p{Cc}\p{Cf}]/gu, '').trim())
    .slice(0, 80)
    .join('')
    .trim();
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

async function findGuest(wedding: Wedding, token: string, headers: Headers) {
  const ip = hashClientIp(headers);
  const keys = [
    ['invalidInvitePerIp', ip],
    ['invalidInvitePerSlug', ip + ':' + wedding.slug],
  ] as const;
  if (/^[A-Za-z0-9]{12}$/.test(token)) {
    const blocked = (
      await Promise.all(keys.map(([policy, key]) => exhausted(policy, key)))
    ).some(Boolean);
    const salt = hashRateLimitIdentifier('invitation:' + wedding.id);
    if (
      !blocked ||
      (await fingerprints(wedding.id, salt)).has(
        createHash('sha256')
          .update(salt + token)
          .digest('hex'),
      )
    ) {
      const details = await visibleDetails(wedding.id, token);
      if (details && details.name !== null)
        return { ...details, name: details.name };
    }
  }
  await Promise.all(keys.map(([policy, key]) => checkRateLimit(policy, key)));
  return null;
}
function byOrder(a: { sort_order: number }, b: { sort_order: number }) {
  return a.sort_order - b.sort_order;
}

export async function personalize(
  wedding: Wedding,
  { invite, to }: Record<string, string | string[] | undefined>,
  headers: () => Promise<Headers>,
) {
  if (invite === undefined && to === undefined) return null;
  const name = sanitizeName(scalar(to));
  const params = new URLSearchParams();
  if (typeof invite === 'string') params.set('invite', invite);
  if (name) params.set('to', name);
  const guest: GuestPersonalizationContext = {
    name,
    invalid: false,
    rsvps: null,
    query: params.size ? '?' + params : '',
  };
  if (invite === undefined) return { guest, wedding };
  const match = await findGuest(wedding, scalar(invite), await headers());
  if (!match) return { guest: { ...guest, invalid: true }, wedding };
  const {
    name: displayName,
    rsvps,
    occasions,
    faqs,
    primary_countdown_occasion_id,
  } = match;
  const photos = await mediaUrls(wedding.id, eventPhotos(occasions));
  return {
    guest: { ...guest, name: displayName, rsvps },
    wedding: {
      ...wedding,
      occasions: [...wedding.occasions, ...occasions].sort(byOrder),
      faqs: [...wedding.faqs, ...faqs].sort(byOrder),
      media: { ...wedding.media, ...photos },
      primary_countdown_occasion_id:
        primary_countdown_occasion_id ?? wedding.primary_countdown_occasion_id,
    },
  };
}
