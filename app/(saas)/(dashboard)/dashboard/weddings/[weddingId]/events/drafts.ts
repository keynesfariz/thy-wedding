import { Temporal } from '@js-temporal/polyfill';
import {
  coordinates,
  dress,
  googleMapsUrl,
  labels,
  type Dress,
} from '@/lib/events/schema';
import type { EventLabelsDraft } from '@/lib/events/labels';
import type { Occasion } from './types';

export type EndingMode = 'none' | 'until_finish' | 'same_day' | 'later_date';

export type DetailsDraft = {
  title: string;
  subtitle: string;
  visibility: 'public' | 'invite_only';
  timezone: string;
  startDate: string;
  startTime: string;
  ending: EndingMode;
  endDate: string;
  endTime: string;
  venue_name: string;
  venue_address: string;
  google_maps_url: string;
  coordinates: string;
};

export type DetailsErrors = Partial<Record<keyof DetailsDraft, string>>;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const FALLBACK_ZONES = [
  'Asia/Jakarta',
  'Asia/Makassar',
  'Asia/Jayapura',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
  'UTC',
];

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  try {
    return (
      Temporal.PlainDate.from(value, { overflow: 'reject' }).toString() ===
      value
    );
  } catch {
    return false;
  }
}

function isValidLocalTime(value: string): boolean {
  return LOCAL_TIME_RE.test(value);
}

function isValidTimeZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

function resolveZonedInstant(
  date: string,
  time: string,
  zone: string,
): Temporal.Instant | null {
  if (!isValidIsoDate(date) || !isValidLocalTime(time)) return null;
  try {
    return Temporal.PlainDateTime.from(`${date}T${time}`)
      .toZonedDateTime(zone, { disambiguation: 'reject' })
      .toInstant();
  } catch {
    return null;
  }
}

export function resolveTimeZoneOptions(
  defaultZone: string,
  currentZone?: string,
): string[] {
  const supported =
    typeof Intl.supportedValuesOf === 'function'
      ? Intl.supportedValuesOf('timeZone')
      : FALLBACK_ZONES;
  const set = new Set<string>(supported);
  if (defaultZone) set.add(defaultZone);
  if (currentZone) set.add(currentZone);
  return Array.from(set);
}

function toZonedParts(value: string | null | undefined, timeZone: string) {
  if (!value) return { date: '', time: '' };
  const zdt = Temporal.Instant.from(value).toZonedDateTimeISO(timeZone);
  return {
    date: zdt.toPlainDate().toString(),
    time: zdt.toPlainTime().toString({ smallestUnit: 'minute' }),
  };
}

export function blankDetails(): DetailsDraft {
  return {
    title: '',
    subtitle: '',
    visibility: 'public',
    timezone: '',
    startDate: '',
    startTime: '',
    ending: 'none',
    endDate: '',
    endTime: '',
    venue_name: '',
    venue_address: '',
    google_maps_url: '',
    coordinates: '',
  };
}

function resolveEnding(
  event: Occasion,
  startDate: string,
  zone: string,
): { ending: EndingMode; endDate: string; endTime: string } {
  if (event.until_finish) {
    return { ending: 'until_finish', endDate: '', endTime: '' };
  }
  if (!event.end_at) {
    return { ending: 'none', endDate: '', endTime: '' };
  }
  const end = toZonedParts(event.end_at, zone);
  if (end.date > startDate) {
    return { ending: 'later_date', endDate: end.date, endTime: end.time };
  }
  return { ending: 'same_day', endDate: '', endTime: end.time };
}

function formatCoordinates(lat: number | null, lng: number | null): string {
  return lat == null || lng == null ? '' : `${lat}, ${lng}`;
}

export function detailsFromOccasion(
  event: Occasion,
  defaultZone: string,
): DetailsDraft {
  const zone = event.timezone || defaultZone;
  const start = toZonedParts(event.start_at, zone);
  const end = resolveEnding(event, start.date, zone);

  return {
    title: event.title,
    subtitle: event.subtitle ?? '',
    visibility: event.visibility === 'invite_only' ? 'invite_only' : 'public',
    timezone: event.timezone ?? '',
    startDate: start.date,
    startTime: start.time,
    ...end,
    venue_name: event.venue_name,
    venue_address: event.venue_address,
    google_maps_url: event.google_maps_url ?? '',
    coordinates: formatCoordinates(event.venue_lat, event.venue_lng),
  };
}

export function isDetailsDirty(draft: DetailsDraft, saved: DetailsDraft) {
  return (Object.keys(draft) as (keyof DetailsDraft)[]).some(
    (key) => draft[key] !== saved[key],
  );
}

export function detailsToPayload(draft: DetailsDraft) {
  const start_at =
    draft.startDate && draft.startTime
      ? `${draft.startDate}T${draft.startTime}`
      : '';
  const until_finish = draft.ending === 'until_finish';
  let end_at = '';
  if (draft.ending === 'same_day' && draft.startDate && draft.endTime) {
    end_at = `${draft.startDate}T${draft.endTime}`;
  } else if (draft.ending === 'later_date' && draft.endDate && draft.endTime) {
    end_at = `${draft.endDate}T${draft.endTime}`;
  }
  return {
    title: draft.title,
    subtitle: draft.subtitle,
    visibility: draft.visibility,
    timezone: draft.timezone,
    start_at,
    end_at,
    until_finish,
    venue_name: draft.venue_name,
    venue_address: draft.venue_address,
    google_maps_url: draft.google_maps_url,
    coordinates: draft.coordinates,
  };
}

function validateLaterDate(draft: DetailsDraft): DetailsErrors | null {
  if (!isValidIsoDate(draft.endDate)) {
    return { endDate: 'Choose an end date or enter YYYY-MM-DD.' };
  }
  if (isValidIsoDate(draft.startDate) && draft.endDate <= draft.startDate) {
    return { endDate: 'Choose a date after the start date.' };
  }
  return null;
}

function validateEndTime(
  endDate: string,
  endTime: string,
  zone: string,
  startInstant: Temporal.Instant | null,
): DetailsErrors {
  if (!isValidLocalTime(endTime)) {
    return { endTime: 'Enter a valid end time.' };
  }
  const endInstant = resolveZonedInstant(endDate, endTime, zone);
  if (!endInstant) {
    return { endTime: 'Choose a valid, unambiguous end time.' };
  }
  if (startInstant && Temporal.Instant.compare(endInstant, startInstant) < 0) {
    return {
      endTime:
        'Choose a later time or select Later date for an overnight event.',
    };
  }
  return {};
}

function validateEndFields(
  draft: DetailsDraft,
  zone: string,
  startInstant: Temporal.Instant | null,
): DetailsErrors {
  if (draft.ending === 'none' || draft.ending === 'until_finish') return {};
  const isLater = draft.ending === 'later_date';
  if (isLater) {
    const dateError = validateLaterDate(draft);
    if (dateError) return dateError;
  }
  return validateEndTime(
    isLater ? draft.endDate : draft.startDate,
    draft.endTime,
    zone,
    startInstant,
  );
}

function validateStartFields(
  draft: DetailsDraft,
  zone: string,
  zoneValid: boolean,
): { errors: DetailsErrors; instant: Temporal.Instant | null } {
  const errors: DetailsErrors = {};
  const startDateValid = isValidIsoDate(draft.startDate);
  if (!startDateValid) {
    errors.startDate = 'Choose a start date or enter YYYY-MM-DD.';
  }
  if (!isValidLocalTime(draft.startTime)) {
    errors.startTime = 'Enter a valid start time.';
    return { errors, instant: null };
  }
  if (!startDateValid || !zoneValid) return { errors, instant: null };
  const instant = resolveZonedInstant(draft.startDate, draft.startTime, zone);
  if (!instant) {
    errors.startTime =
      'Choose a valid time that occurs once in this time zone.';
  }
  return { errors, instant };
}

function validateVenueFields(draft: DetailsDraft): DetailsErrors {
  const errors: DetailsErrors = {};
  if (!coordinates.safeParse(draft.coordinates).success) {
    errors.coordinates = 'Enter latitude, longitude.';
  }
  if (
    draft.google_maps_url &&
    !googleMapsUrl.safeParse(draft.google_maps_url).success
  ) {
    errors.google_maps_url = 'Enter a Google Maps link starting with https://.';
  }
  return errors;
}

export function validateDetails(
  draft: DetailsDraft,
  defaultZone: string,
): DetailsErrors {
  const errors: DetailsErrors = {};
  if (!draft.title.trim()) errors.title = 'Enter an event title.';

  const zone = draft.timezone.trim() || defaultZone;
  const zoneValid = isValidTimeZone(zone);
  if (!zoneValid) errors.timezone = 'Choose a valid IANA time zone.';

  const start = validateStartFields(draft, zone, zoneValid);
  const venue = validateVenueFields(draft);
  const end = zoneValid ? validateEndFields(draft, zone, start.instant) : {};

  return { ...errors, ...start.errors, ...venue, ...end };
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

function formatEndLabel(
  event: Occasion,
  startDate: string,
  dateFmt: Intl.DateTimeFormat,
  timeFmt: Intl.DateTimeFormat,
  locale: string,
): string {
  if (event.until_finish) return locale === 'id' ? 'selesai' : 'until finish';
  if (!event.end_at) return '';
  const end = new Date(event.end_at);
  if (Number.isNaN(end.getTime())) return '';
  const endDate = dateFmt.format(end);
  return endDate === startDate
    ? timeFmt.format(end)
    : `${endDate} ${timeFmt.format(end)}`;
}

export function formatEventScheduleParts(
  event: Occasion,
  defaultZone: string,
  locale: string,
): { date: string; range: string; timeZone: string } {
  const timeZone = event.timezone || defaultZone;
  const start = new Date(event.start_at);
  if (Number.isNaN(start.getTime())) return { date: '', range: '', timeZone };
  const lang = locale === 'id' ? 'id' : 'en';
  const dateFmt = new Intl.DateTimeFormat(lang, {
    dateStyle: 'medium',
    timeZone,
  });
  const timeFmt = new Intl.DateTimeFormat(lang, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  });
  const date = dateFmt.format(start);
  const finish = formatEndLabel(event, date, dateFmt, timeFmt, locale);
  const range = [timeFmt.format(start), finish].filter(Boolean).join(' – ');
  return { date, range, timeZone };
}

export function formatEventSubtitle(
  event: Occasion,
  defaultZone: string,
  locale: string,
  isPinned: boolean,
) {
  const { date, range, timeZone } = formatEventScheduleParts(
    event,
    defaultZone,
    locale,
  );
  const parts = [date, range, timeZone].filter(Boolean);
  if (isPinned) parts.push('Countdown pinned');
  return parts.join(' · ');
}

export function confirmDiscard(pendingNames: string[]) {
  if (!pendingNames.length) return true;
  return window.confirm(
    `Discard unsaved changes to ${pendingNames.join(', ')}?`,
  );
}
