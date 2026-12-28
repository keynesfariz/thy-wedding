import { compareOccasions } from '@/lib/events/order';
import { labels } from '@/lib/events/schema';
import type { WeddingInvitationViewModel as Wedding } from '@/lib/invitation/model';
export function featured<
  T extends { start_at: string; sort_order?: number; id?: string },
>(visible: T[], now: number) {
  const ordered = visible.toSorted(compareOccasions);
  return {
    count: ordered.length,
    event:
      ordered.find((item) => Date.parse(item.start_at) >= now) ??
      ordered.at(-1),
  };
}
export type EventProps = {
  wedding: Wedding;
  event: Wedding['occasions'][number];
};
const en = {
  venue: 'Venue',
  rundown: 'Rundown',
  information: 'Information',
  dress_code: 'Dress Code',
  for_women: 'For Women',
  for_men: 'For Men',
  how_to_travel: 'How to Travel',
};
const id: typeof en = {
  venue: 'Lokasi',
  rundown: 'Susunan Acara',
  information: 'Informasi',
  dress_code: 'Busana',
  for_women: 'Untuk Wanita',
  for_men: 'Untuk Pria',
  how_to_travel: 'Cara Menuju Lokasi',
};
export function eventLabels(wedding: Wedding) {
  return {
    ...{ en, id }[wedding.locale],
    ...labels.safeParse(wedding.occasion_labels).data,
  };
}
export function schedule({ event, wedding }: EventProps) {
  const timeZone = event.timezone ?? wedding.default_timezone;
  const date = new Intl.DateTimeFormat(wedding.locale, {
    dateStyle: 'full',
    timeZone,
  });
  const time = new Intl.DateTimeFormat(wedding.locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  });
  const start = new Date(event.start_at);
  const end = event.end_at && new Date(event.end_at);
  const until = wedding.locale === 'id' ? 'selesai' : 'until finish';
  let finish = '';
  if (event.until_finish) finish = until;
  else if (end)
    finish =
      date.format(end) === date.format(start)
        ? time.format(end)
        : date.format(end) + ' ' + time.format(end);
  return {
    day: date.format(start),
    hours:
      [time.format(start), finish].filter(Boolean).join(' – ') +
      ' · ' +
      timeZone,
  };
}
