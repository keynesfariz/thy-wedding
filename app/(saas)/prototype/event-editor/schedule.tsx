import { useEffect } from 'react';
import { focusOn } from './controls';
import {
  CalendarDays,
  Check,
  Pin,
  PinOff,
  Plus,
  Settings2,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/saas-page-header';
import { cn } from '@/lib/utils';
import { day, hours, type Occasion } from './sample';
type Props = {
  rows: Occasion[];
  selected: string;
  pinned: string;
  pin: (id: string) => void;
  open: (id: string) => void;
};
export function Schedule({ rows, selected, pinned, pin, open }: Props) {
  useEffect(() => {
    if (selected) focusOn('#' + selected);
  }, [selected]);
  return (
    <>
      <PageHeader
        title="Events"
        description="Sorted by start time. Pin one event for the countdown."
        actions={
          <>
            <Button variant="outline" onClick={() => open('defaults')}>
              <Settings2 data-icon="inline-start" />
              Wedding defaults
            </Button>
            <Button onClick={() => open('new')}>
              <Plus data-icon="inline-start" />
              Add event
            </Button>
          </>
        }
      />
      <ol className="divide-y overflow-clip rounded-xl border">
        {rows.map(({ id, details: d }, i) => {
          const active = id === pinned;
          return (
            <li
              key={id}
              aria-current={selected === id ? true : undefined}
              className={cn(
                'flex flex-wrap items-center gap-3 p-4 sm:gap-6 sm:px-5',
                selected === id && 'bg-primary/5',
              )}>
              <div className="flex min-w-0 flex-1 flex-col gap-2 md:grid md:grid-cols-[minmax(15rem,1fr)_1fr] md:items-center">
                <div className="grid gap-1 text-sm tabular-nums">
                  <span className="flex items-center gap-2 font-medium">
                    <CalendarDays className="size-4" />
                    {day(d.date)}
                  </span>
                  <span className="text-foreground/70">{hours(d)}</span>
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-heading text-lg font-semibold">
                      {d.title}
                    </h2>
                    <Badge variant="secondary">{d.visibility}</Badge>
                  </div>
                  <p className="text-foreground/70 text-sm">{d.venue}</p>
                  {selected === id && (
                    <span className="text-primary flex items-center gap-1 text-sm">
                      <Check className="size-4" />
                      Selected · {i + 1} of {rows.length}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto">
                <Button
                  size="sm"
                  variant={active ? 'secondary' : 'ghost'}
                  aria-pressed={active}
                  aria-label={
                    (active ? 'Clear countdown for ' : 'Pin countdown for ') +
                    d.title
                  }
                  onClick={() => pin(active ? '' : id)}>
                  {active ? (
                    <PinOff data-icon="inline-start" />
                  ) : (
                    <Pin data-icon="inline-start" />
                  )}
                  {active ? 'Countdown pinned' : 'Pin countdown'}
                </Button>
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
