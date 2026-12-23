import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { CalendarDays, Globe, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Field, FieldLabel, FieldGroup } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverTitle,
} from '@/components/ui/popover';
import { Control, InputLabel } from './controls';
import { validDate, type Details } from './sample';

type Value = { value: string; change: (v: string) => void; error?: string };
export function EventDate({
  label,
  value,
  change,
  error,
  from,
}: Value & { label: string; from?: string }) {
  const id = useId();
  const [open, show] = useState<'input' | 'calendar' | null>(null);
  const selected = validDate(value) ? value : null;
  const minimum = validDate(from) ? from : undefined;
  return (
    <Field className="min-w-0 gap-1.5" data-invalid={!!error}>
      <InputLabel id={id} label={label} required />
      <div className="relative">
        <Input
          id={id}
          required
          type="text"
          placeholder="YYYY-MM-DD"
          autoComplete="off"
          value={value}
          onChange={(e) => change(e.target.value)}
          onPointerDown={(event) => {
            if (event.pointerType === 'touch') event.preventDefault();
          }}
          onClick={() => show('input')}
          onKeyDown={(e) => {
            if (e.key === 'Enter') show(null);
            if (e.altKey && e.key === 'ArrowDown') show('calendar');
          }}
          aria-haspopup="dialog"
          className="pr-11"
          aria-invalid={!!error}
          aria-describedby={error ? id + '-error' : undefined}
        />
        <Popover
          open={!!open}
          onOpenChange={(next) => show(next ? 'calendar' : null)}>
          <PopoverTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                aria-label={'Choose ' + label.toLowerCase()}
                className="absolute inset-y-0 right-1"
              />
            }>
            <CalendarDays />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            initialFocus={open === 'input' ? 'none' : undefined}
            className="w-auto max-w-full gap-0 overflow-y-auto p-0">
            <PopoverTitle className="sr-only">{label}</PopoverTitle>
            <Calendar
              captionLayout="dropdown"
              min={minimum}
              value={selected}
              defaultMonth={(selected || minimum)?.slice(0, 7)}
              onValueChange={(date) => {
                if (typeof date === 'string') change(date);
                show(null);
              }}
            />
          </PopoverContent>
        </Popover>
      </div>
      {error && (
        <span
          id={id + '-error'}
          role="alert"
          className="text-destructive text-sm">
          {error}
        </span>
      )}
    </Field>
  );
}

const audience = [
  { title: 'Public', Icon: Globe },
  { title: 'Private', Icon: LockKeyhole },
];
export function Visibility({ value, change }: Value) {
  const id = useId();
  return (
    <Field className="gap-1.5">
      <span id={id} className="text-sm font-medium">
        Visibility
      </span>
      <RadioGroup
        aria-labelledby={id}
        value={value}
        onValueChange={(v) => v && change(v)}
        className="flex flex-wrap gap-2">
        {audience.map(({ title, Icon }) => (
          <FieldLabel
            key={title}
            className="has-aria-checked:border-primary/60 has-aria-checked:bg-primary/5 flex min-h-9 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border px-2 py-1.5 whitespace-nowrap">
            <RadioGroupItem value={title} aria-label={title} />
            <Icon aria-hidden className="size-4" />
            {title}
          </FieldLabel>
        ))}
      </RadioGroup>
    </Field>
  );
}

const MapView = dynamic(
  () =>
    import('@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/map'),
  { ssr: false },
);
export function Venue({ field }: { field: (key: keyof Details) => Value }) {
  const coordinates = field('coordinates');
  const latest = useRef(coordinates.change);
  useLayoutEffect(() => {
    latest.current = coordinates.change;
  });
  const move = useCallback((s: string) => latest.current(s), []);
  return (
    <FieldGroup className="grid items-start gap-5 md:grid-cols-2">
      <FieldGroup className="min-w-0 gap-4">
        <Control label="Venue name" {...field('venue')} />
        <Control label="Address" type="textarea" {...field('address')} />
        <Control
          label="Google Maps link"
          type="url"
          placeholder="https://maps.app.goo.gl/…"
          {...field('link')}
        />
      </FieldGroup>
      <FieldGroup className="min-w-0 gap-4">
        <div className="bg-muted overflow-clip rounded-xl border [&>div]:h-48">
          <MapView value={coordinates.value} onChange={move} />
        </div>
        <Control
          label="Coordinates"
          placeholder="-6.2575, 106.8025"
          {...coordinates}
        />
      </FieldGroup>
    </FieldGroup>
  );
}
