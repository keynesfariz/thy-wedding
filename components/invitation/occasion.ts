import { compareOccasions } from '@/lib/events/order';
import { resolveEventLabels } from '@/lib/events/labels';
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
export function eventLabels(wedding: Wedding) {
  return resolveEventLabels(wedding.locale, wedding.occasion_labels);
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
