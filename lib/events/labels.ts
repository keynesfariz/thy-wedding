import { labels } from '@/lib/events/schema';

export const DEFAULT_EVENT_LABELS = {
  en: {
    venue: 'Venue',
    rundown: 'Rundown',
    information: 'Information',
    dress_code: 'Dress Code',
    for_women: 'For Women',
    for_men: 'For Men',
    how_to_travel: 'How to Travel',
  },
  id: {
    venue: 'Lokasi',
    rundown: 'Susunan Acara',
    information: 'Informasi',
    dress_code: 'Busana',
    for_women: 'Untuk Wanita',
    for_men: 'Untuk Pria',
    how_to_travel: 'Cara Menuju Lokasi',
  },
} as const;

type EventLabelKey = keyof typeof DEFAULT_EVENT_LABELS.en;
type EventLabelMap = Record<EventLabelKey, string>;
export type EventLabelsDraft = Partial<Record<EventLabelKey, string>>;

export const EVENT_LABEL_KEYS = Object.keys(
  DEFAULT_EVENT_LABELS.en,
) as EventLabelKey[];

export function resolveEventLabels(
  locale: string,
  overrides: unknown,
): EventLabelMap {
  const base =
    locale === 'id' ? DEFAULT_EVENT_LABELS.id : DEFAULT_EVENT_LABELS.en;
  return {
    ...base,
    ...labels.safeParse(overrides).data,
  };
}
