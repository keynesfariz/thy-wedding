import { visibleDetails, eventPhotos, mediaUrls } from './details';
import { resolveScopedToken } from './token';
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

async function findGuest(wedding: Wedding, token: string, headers: Headers) {
  const result = await resolveScopedToken({
    weddingId: wedding.id,
    slug: wedding.slug,
    token,
    headers,
    path: `/wedding/${wedding.slug}`,
    lookup: async () => {
      const details = await visibleDetails(wedding.id, token);
      if (!details || details.name === null) return null;
      return { ...details, name: details.name };
    },
  });
  return result.ok ? result.value : null;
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
