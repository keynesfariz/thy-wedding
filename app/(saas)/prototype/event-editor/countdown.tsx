import { useState, useSyncExternalStore } from 'react';
import { Countdown } from '@/components/invitation/countdown';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Control } from './controls';
import { day, hours, invitations, type chronological } from './sample';

export type ScheduledEvents = ReturnType<typeof chronological>;

function subscribe(refresh: () => void) {
  const timer = window.setInterval(refresh, 1000);
  window.addEventListener('focus', refresh);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener('focus', refresh);
  };
}

export function useCountdown(rows: ScheduledEvents) {
  const [enabled, toggle] = useState(true);
  const [choice, pin] = useState('event-2');
  // Only refresh the editor when an event crosses its start time.
  const lastStart = useSyncExternalStore(
    subscribe,
    () => {
      const now = Date.now();
      return rows.findLast((row) => row.at <= now)?.at ?? -Infinity;
    },
    () => -Infinity,
  );
  const upcoming = rows.filter((row) => row.at > lastStart);
  const pinned = upcoming.find((row) => row.id === choice)?.id;
  return { enabled, toggle, pin, pinned, upcoming, lastStart };
}

export type CountdownState = ReturnType<typeof useCountdown>;

const publicView = 'Public visitor';

function GuestPreview({ upcoming, pinned }: CountdownState) {
  const [viewer, choose] = useState(publicView);
  const guest = invitations.find((g) => g.name === viewer);
  const visible = upcoming.filter(
    (row) =>
      row.details.visibility === 'Public' ||
      guest?.attending.includes(row.id) ||
      guest?.pending.includes(row.id),
  );
  const target = visible.find((row) => row.id === pinned) ?? visible[0];
  return (
    <div className="grid gap-5 border-t pt-5 md:grid-cols-2">
      <Control
        label="Preview as"
        value={viewer}
        change={choose}
        options={[publicView, ...invitations.map((g) => g.name)]}
      />
      {target ? (
        <div className="grid gap-3">
          <div>
            <h3 className="font-heading text-xl font-semibold">
              {target.details.title}
            </h3>
            <p className="text-muted-foreground text-sm">
              {day(target.details.date)} · {hours(target.details)}
            </p>
          </div>
          <div className="[&_.tw-countdown-label]:text-muted-foreground [&_.tw-countdown-grid]:grid [&_.tw-countdown-grid]:grid-cols-4 [&_.tw-countdown-label]:text-xs [&_.tw-countdown-unit]:grid [&_.tw-countdown-value]:text-2xl [&_.tw-countdown-value]:font-semibold [&_.tw-countdown-value]:tabular-nums">
            <Countdown locale="en" starts={[target.at / 1000]}>
              {null}
            </Countdown>
          </div>
        </div>
      ) : (
        <p className="text-muted-foreground self-center text-sm">
          No upcoming events are visible to this guest.
        </p>
      )}
    </div>
  );
}

export function CountdownSettings({
  countdown,
  change,
}: {
  countdown: CountdownState;
  change: (enabled: boolean) => void;
}) {
  return (
    <div className="grid gap-5">
      <div className="grid gap-1.5">
        <Label className="min-h-9 w-full justify-between">
          Show countdown
          <Switch checked={countdown.enabled} onCheckedChange={change} />
        </Label>
        <p className="text-muted-foreground text-sm">
          {countdown.enabled
            ? 'Guests see the pinned event or the next event visible to them. When an event starts, the countdown moves to the next one or disappears if none remain.'
            : 'The countdown is hidden for everyone. Your pin stays in place until the event starts.'}
        </p>
      </div>
      {countdown.enabled && <GuestPreview {...countdown} />}
    </div>
  );
}
