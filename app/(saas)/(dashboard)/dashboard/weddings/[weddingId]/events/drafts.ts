import { Temporal } from '@js-temporal/polyfill';
import { dress, labels, type Dress } from '@/lib/events/schema';
import type { EventLabelsDraft } from '@/lib/events/labels';
import type { Occasion } from './types';

export type DetailsDraft = {
  title: string;
  subtitle: string;
  visibility: 'public' | 'invite_only';
  timezone: string;
  start_at: string;
  end_at: string;
  until_finish: boolean;
  venue_name: string;
  venue_address: string;
  google_maps_url: string;
  coordinates: string;
};

function toLocalDateTime(value: string | null | undefined, timeZone: string) {
  if (!value) return '';
  return Temporal.Instant.from(value)
    .toZonedDateTimeISO(timeZone)
    .toPlainDateTime()
    .toString({ smallestUnit: 'minute' });
}

export function blankDetails(): DetailsDraft {
  return {
    title: '',
    subtitle: '',
    visibility: 'public',
    timezone: '',
    start_at: '',
    end_at: '',
    until_finish: false,
    venue_name: '',
    venue_address: '',
    google_maps_url: '',
    coordinates: '',
  };
}

export function detailsFromOccasion(
  event: Occasion,
  defaultZone: string,
): DetailsDraft {
  const zone = event.timezone || defaultZone;
  return {
    title: event.title,
    subtitle: event.subtitle ?? '',
    visibility: event.visibility === 'invite_only' ? 'invite_only' : 'public',
    timezone: event.timezone ?? '',
    start_at: toLocalDateTime(event.start_at, zone),
    end_at: event.until_finish ? '' : toLocalDateTime(event.end_at, zone),
    until_finish: event.until_finish,
    venue_name: event.venue_name,
    venue_address: event.venue_address,
    google_maps_url: event.google_maps_url ?? '',
    coordinates:
      event.venue_lat == null || event.venue_lng == null
        ? ''
        : `${event.venue_lat}, ${event.venue_lng}`,
  };
}

export function isDetailsDirty(draft: DetailsDraft, saved: DetailsDraft) {
  return (Object.keys(draft) as (keyof DetailsDraft)[]).some(
    (key) => draft[key] !== saved[key],
  );
}

export function detailsToPayload(draft: DetailsDraft) {
  return {
    ...draft,
    end_at: draft.until_finish ? '' : draft.end_at,
  };
}

export function normalizeDress(initial: unknown): Dress | null {
  if (initial === null || initial === undefined) return null;
  const parsed = dress.safeParse(initial).data;
  if (!parsed) return null;
  return {
    title: parsed.title ?? '',
    summary: parsed.summary ?? '',
    color_palette: [...parsed.color_palette],
    ...(parsed.women
      ? {
          women: {
            description: parsed.women.description ?? '',
            photo_media_ids: [...parsed.women.photo_media_ids],
          },
        }
      : {}),
    ...(parsed.men
      ? {
          men: {
            description: parsed.men.description ?? '',
            photo_media_ids: [...parsed.men.photo_media_ids],
          },
        }
      : {}),
  };
}

export function isDressDirty(draft: Dress | null, saved: Dress | null) {
  return JSON.stringify(draft) !== JSON.stringify(saved);
}

export function normalizeLabels(initial: unknown): EventLabelsDraft {
  return labels.safeParse(initial).data ?? {};
}

export function isLabelsDirty(
  draft: EventLabelsDraft,
  saved: EventLabelsDraft,
) {
  const a = labels.safeParse(draft).data ?? {};
  const b = labels.safeParse(saved).data ?? {};
  return JSON.stringify(a) !== JSON.stringify(b);
}

export function visibilityLabel(visibility: string) {
  return visibility === 'public' ? 'Public' : 'Private';
}

export function formatEventSubtitle(
  event: Occasion,
  defaultZone: string,
  locale: string,
  isPinned: boolean,
) {
  const timeZone = event.timezone || defaultZone;
  const dateFmt = new Intl.DateTimeFormat(locale === 'id' ? 'id' : 'en', {
    dateStyle: 'medium',
    timeZone,
  });
  const timeFmt = new Intl.DateTimeFormat(locale === 'id' ? 'id' : 'en', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  });
  const start = new Date(event.start_at);
  const end = event.end_at ? new Date(event.end_at) : null;
  const until = locale === 'id' ? 'selesai' : 'until finish';

  let finish = '';
  if (event.until_finish) finish = until;
  else if (end) {
    finish =
      dateFmt.format(end) === dateFmt.format(start)
        ? timeFmt.format(end)
        : `${dateFmt.format(end)} ${timeFmt.format(end)}`;
  }

  const range = [timeFmt.format(start), finish].filter(Boolean).join(' – ');
  const parts = [dateFmt.format(start), range, timeZone];
  if (isPinned) parts.push('Countdown pinned');
  return parts.join(' · ');
}

export function confirmDiscard(pendingNames: string[]) {
  if (!pendingNames.length) return true;
  return window.confirm(
    `Discard unsaved changes to ${pendingNames.join(', ')}?`,
  );
}
