import { checkRateLimit, hashClientIp } from '@/lib/rate-limit';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { visibleDetails, eventPhotos, mediaUrls } from './details';
import type {
  GuestPersonalizationContext,
  WeddingInvitationViewModel as Wedding,
} from './model';

export function sanitizeName(value: string) {
  return Array.from(value.replace(/[\p{Cc}\p{Cf}]/gu, '').trim())
    .slice(0, 80)
    .join('')
    .trim();
}

async function findGuest(id: string, invite: string) {
  if (!/^[A-Za-z0-9]{12}$/.test(invite)) return null;
  const db = createSupabaseAdminClient();
  const { data } = await db
    .from('guests')
    .select('id,display_name')
    .eq('wedding_id', id)
    .eq('rsvp_token', invite)
    .maybeSingle()
    .throwOnError();
  if (!data) return null;
  const { data: rsvps } = await db
    .from('guest_occasion_rsvps')
    .select('occasion_id,status,attending_pax,max_pax')
    .eq('wedding_id', id)
    .eq('guest_id', data.id)
    .throwOnError();
  return { name: data.display_name, rsvps };
}

function byOrder(a: { sort_order: number }, b: { sort_order: number }) {
  return a.sort_order - b.sort_order;
}

async function unlock(wedding: Wedding, ids: string[]) {
  if (!ids.length) return wedding;
  const { occasions, faqs } = await visibleDetails(
    wedding.id,
    !!wedding.features.faq,
    ids,
  );
  const photos = await mediaUrls(wedding.id, eventPhotos(occasions));
  const { data } = await createSupabaseAdminClient()
    .from('weddings')
    .select('primary_countdown_occasion_id')
    .eq('id', wedding.id)
    .eq('status', 'published')
    .in('primary_countdown_occasion_id', ids)
    .maybeSingle()
    .throwOnError();
  return {
    ...wedding,
    occasions: [...wedding.occasions, ...occasions].sort(byOrder),
    faqs: [...wedding.faqs, ...faqs].sort(byOrder),
    media: { ...wedding.media, ...photos },
    primary_countdown_occasion_id:
      data?.primary_countdown_occasion_id ??
      wedding.primary_countdown_occasion_id,
  };
}

async function failedInvite(slug: string, headers: Headers) {
  const ip = hashClientIp(headers);
  const limits = await Promise.all([
    checkRateLimit('invalidInvitePerIp', ip),
    checkRateLimit('invalidInvitePerSlug', ip + ':' + slug),
  ]);
  // Back off only after a miss so guests sharing an IP can still open valid links.
  if (limits.some((result) => !result.success))
    await new Promise((resolve) => setTimeout(resolve, 1000));
}

export async function personalize(
  wedding: Wedding,
  { invite, to }: Record<string, string | string[] | undefined>,
  headers: () => Promise<Headers>,
) {
  if (invite === undefined && to === undefined) return null;
  const name = typeof to === 'string' ? sanitizeName(to) : '';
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
  const match = await findGuest(
    wedding.id,
    typeof invite === 'string' ? invite : '',
  );
  if (!match) {
    await failedInvite(wedding.slug, await headers());
    return { guest: { ...guest, invalid: true }, wedding };
  }
  return {
    guest: { ...guest, ...match },
    wedding: await unlock(
      wedding,
      match.rsvps.map((row) => row.occasion_id),
    ),
  };
}
