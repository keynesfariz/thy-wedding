import type {
  GuestPersonalizationContext,
  WeddingInvitationViewModel as Wedding,
} from '@/lib/invitation/model';
import { copy } from './copy';
export function couple(wedding: Wedding) {
  return (
    wedding.partners.map((partner) => partner.nickname).join(' & ') ||
    copy[wedding.locale].celebration
  );
}
export function weddingDate(wedding: Wedding) {
  const first = wedding.occasions.toSorted(
    (a, b) => Date.parse(a.start_at) - Date.parse(b.start_at),
  )[0];
  if (!first) return '';
  return new Intl.DateTimeFormat(wedding.locale, {
    dateStyle: 'long',
    timeZone: first.timezone ?? wedding.default_timezone,
  }).format(new Date(first.start_at));
}

export function photo(wedding: Wedding, id?: string | null) {
  return id ? wedding.media[id] : undefined;
}
export function guestName(
  wedding: Wedding,
  guest: GuestPersonalizationContext | null,
) {
  return guest?.name || copy[wedding.locale].guest;
}
const logos = {
  nav: 'tw-logo tw-logo--nav',
  footer: 'tw-logo tw-logo--footer',
  hero: 'tw-logo tw-logo--hero',
  cover: 'tw-logo tw-logo--cover',
};
export function Logo({
  wedding,
  slot,
}: {
  wedding: Wedding;
  slot: 'cover' | 'footer' | 'hero' | 'nav';
}) {
  const src = photo(wedding, wedding.logo_media_id);
  const className = logos[slot];
  if (!src) {
    const initials = couple(wedding)
      .split(' & ')
      .map((p) => Array.from(p)[0])
      .join('&');
    return (
      <div className={className} data-logo-render="fallback">
        <span className="tw-monogram" aria-hidden>
          <span className="tw-monogram-inner">{initials}</span>
        </span>
      </div>
    );
  }
  if (wedding.logo_adapt_monochrome)
    return (
      <div className={className} data-logo-render="mask">
        <span className="tw-logo-mask" aria-hidden />
      </div>
    );
  return (
    <div className={className} data-logo-render="img">
      <picture>
        <img
          className="tw-logo-img"
          src={src}
          alt=""
          decoding="async"
          loading={slot === 'footer' ? 'lazy' : 'eager'}
        />
      </picture>
    </div>
  );
}
