import { useEffect } from 'react';
import { focusOn } from './controls';
import {
  CalendarDays,
  Pin,
  PinOff,
  Plus,
  Settings2,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/saas-page-header';
import type { CountdownState, ScheduledEvents } from './countdown';
import { day, hours, invitations, type Occasion } from './sample';
type Props = {
  rows: ScheduledEvents;
  returnTo: string;
  countdown: CountdownState;
  pin: (id: string) => void;
  open: (id: string) => void;
};
function PinAction({
  started,
  id,
  title,
  countdown,
  pin,
}: Pick<Props, 'countdown' | 'pin'> & {
  started: boolean;
  id: string;
  title: string;
}) {
  if (!countdown.enabled) return null;
  if (started)
    return (
      <Button
        size="sm"
        className="md:w-40"
        variant="ghost"
        disabled
        aria-label={'Pin countdown for ' + title}>
        Already started
      </Button>
    );
  const active = id === countdown.pinned;
  return (
    <Button
      size="sm"
      className="md:w-40"
      variant={active ? 'secondary' : 'ghost'}
      aria-pressed={active}
      aria-label={
        (active ? 'Clear countdown for ' : 'Pin countdown for ') + title
      }
      onClick={() => pin(active ? '' : id)}>
      {active ? (
        <PinOff data-icon="inline-start" />
      ) : (
        <Pin data-icon="inline-start" />
      )}
      {active ? 'Countdown pinned' : 'Pin countdown'}
    </Button>
  );
}
export function Schedule({ rows, returnTo, countdown, pin, open }: Props) {
  useEffect(() => {
    if (returnTo) focusOn('#' + returnTo);
  }, [returnTo]);
  return (
    <>
      <PageHeader
        title="Events"
        description={
          countdown.enabled
            ? 'Pin an upcoming event or count down to the next event each guest can see.'
            : 'Countdown hidden. Turn it on in General Settings.'
        }
        actions={
          <>
            <Button
              variant="outline"
              id="defaults"
              onClick={() => open('defaults')}>
              <Settings2 data-icon="inline-start" />
              General Settings
            </Button>
            <Button id="new" onClick={() => open('new')}>
              <Plus data-icon="inline-start" />
              Add event
            </Button>
          </>
        }
      />
      <ol className="divide-y overflow-clip rounded-xl border">
        {rows.map(({ id, at, details: d }) => {
          return (
            <li
              key={id}
              className="grid items-center gap-3 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:gap-5 lg:grid-cols-[1fr_1fr_6rem_auto] lg:px-5">
              <div className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1 text-sm tabular-nums">
                <CalendarDays className="size-4" />
                <span className="font-medium">{day(d.date)}</span>
                <span className="text-foreground/70 col-start-2">
                  {hours(d)}
                </span>
              </div>
              <div className="grid min-w-0 grid-cols-[minmax(0,auto)_max-content] items-center justify-start gap-x-2 lg:contents">
                <div className="min-w-0">
                  <h2 className="font-heading text-lg font-semibold">
                    {d.title}
                  </h2>
                  <p className="text-foreground/70 text-sm">{d.venue}</p>
                </div>
                <Badge
                  variant="secondary"
                  className="mt-1 self-start lg:mt-0 lg:self-center">
                  {d.visibility}
                </Badge>
              </div>
              <div className="flex w-full flex-wrap items-center justify-between gap-2 md:w-auto">
                <PinAction
                  started={at <= countdown.lastStart}
                  id={id}
                  title={d.title}
                  countdown={countdown}
                  pin={pin}
                />
                <Button
                  id={id}
                  variant="outline"
                  onClick={() => open(id)}
                  aria-label={'Edit ' + d.title}>
                  Edit
                  <ChevronRight data-icon="inline-end" />
                </Button>
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}

export function GuestList({ row }: { row: Occasion }) {
  return (
    <>
      <header className="grid gap-1">
        <h1
          id="guest-heading"
          className="font-heading text-2xl font-semibold outline-none"
          tabIndex={-1}>
          Guest list
        </h1>
        <p className="text-muted-foreground text-sm">
          {row.details.title} · {day(row.details.date)}
        </p>
      </header>
      <SampleGuests occasionId={row.id} />
    </>
  );
}

export function SampleGuests({ occasionId }: { occasionId: string }) {
  const all = occasionId === 'all';
  const guests = invitations.filter(
    (g) =>
      all || g.attending.includes(occasionId) || g.pending.includes(occasionId),
  );
  if (!guests.length)
    return (
      <p className="text-muted-foreground text-sm">
        No guests have been invited to this event yet.
      </p>
    );
  return (
    <ul className="divide-y rounded-xl border">
      {guests.map((g) => (
        <li
          key={g.name}
          className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
          <span className="font-medium">{g.name}</span>
          <Badge variant="secondary">
            {(all ? g.attending.length : g.attending.includes(occasionId))
              ? 'Attending'
              : 'Awaiting RSVP'}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
