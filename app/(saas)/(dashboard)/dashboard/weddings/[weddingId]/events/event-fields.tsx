'use client';

import dynamic from 'next/dynamic';
import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';
import { CalendarDays, Globe, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { coordinates } from '@/lib/events/schema';
import {
  isValidIsoDate,
  type DetailsDraft,
  type DetailsErrors,
} from './drafts';

const VenueMap = dynamic(() => import('./map'), { ssr: false });

export function RequiredLabel({
  htmlFor,
  label,
  required,
}: {
  htmlFor: string;
  label: string;
  required?: boolean;
}) {
  return (
    <FieldLabel htmlFor={htmlFor} className="gap-1">
      {label}
      {required && (
        <span aria-hidden="true" className="text-destructive">
          *
        </span>
      )}
    </FieldLabel>
  );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <span id={id} role="alert" className="text-destructive text-sm">
      {message}
    </span>
  );
}

export function EventDate({
  label,
  value,
  onChange,
  error,
  from,
  required = true,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  error?: string;
  from?: string;
  required?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState<'input' | 'calendar' | null>(null);

  useLayoutEffect(() => () => setOpen(null), []);

  const selected = isValidIsoDate(value) ? value : null;
  const minimum = from && isValidIsoDate(from) ? from : undefined;
  const errorId = `${id}-error`;

  return (
    <Field className="min-w-0 gap-1.5" data-invalid={!!error || undefined}>
      <RequiredLabel htmlFor={id} label={label} required={required} />
      <div className="relative">
        <Input
          id={id}
          required={required}
          type="text"
          placeholder="YYYY-MM-DD"
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onPointerDown={(event) => {
            if (event.pointerType === 'touch') event.preventDefault();
          }}
          onClick={() => setOpen('input')}
          onKeyDown={(e) => {
            if (e.key === 'Enter') setOpen(null);
            if (e.altKey && e.key === 'ArrowDown') setOpen('calendar');
          }}
          aria-haspopup="dialog"
          className="pr-11"
          aria-invalid={!!error || undefined}
          aria-describedby={error ? errorId : undefined}
        />
        <Popover
          open={open !== null}
          onOpenChange={(next) => setOpen(next ? 'calendar' : null)}>
          <PopoverTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Choose ${label.toLowerCase()}`}
                className="absolute inset-y-0 right-1"
              />
            }>
            <CalendarDays />
          </PopoverTrigger>
          <PopoverContent
            side="bottom"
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
                if (typeof date === 'string') onChange(date);
                setOpen(null);
              }}
            />
          </PopoverContent>
        </Popover>
      </div>
      <FieldError id={errorId} message={error} />
    </Field>
  );
}

const AUDIENCE_OPTIONS = [
  { value: 'public', title: 'Public', Icon: Globe },
  { value: 'invite_only', title: 'Private', Icon: LockKeyhole },
] as const;

export function VisibilityField({
  value,
  onChange,
}: {
  value: 'public' | 'invite_only';
  onChange: (next: 'public' | 'invite_only') => void;
}) {
  const id = useId();
  return (
    <Field className="gap-1.5">
      <span id={id} className="text-sm font-medium">
        Visibility
      </span>
      <RadioGroup
        aria-labelledby={id}
        value={value}
        onValueChange={(next) => {
          if (next === 'public' || next === 'invite_only') onChange(next);
        }}
        className="flex flex-wrap gap-2">
        {AUDIENCE_OPTIONS.map(({ value: optionValue, title, Icon }) => (
          <FieldLabel
            key={optionValue}
            className="has-aria-checked:border-primary/60 has-aria-checked:bg-primary/5 flex min-h-9 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border px-3 py-1.5 whitespace-nowrap">
            <RadioGroupItem value={optionValue} aria-label={title} />
            <Icon aria-hidden="true" className="size-4" />
            {title}
          </FieldLabel>
        ))}
      </RadioGroup>
    </Field>
  );
}

export function VenueFields({
  draft,
  errors,
  onPatch,
}: {
  draft: DetailsDraft;
  errors: DetailsErrors;
  onPatch: (partial: Partial<DetailsDraft>) => void;
}) {
  const venueId = useId();
  const addressId = useId();
  const linkId = useId();
  const coordsId = useId();
  const [searchStatus, setSearchStatus] = useState('');

  const patchRef = useRef(onPatch);
  useLayoutEffect(() => {
    patchRef.current = onPatch;
  });
  const handleMapMove = useCallback(
    (next: string) => patchRef.current({ coordinates: next }),
    [],
  );

  async function findOnMap() {
    setSearchStatus('Searching…');
    try {
      const response = await fetch(
        'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=' +
          encodeURIComponent(draft.venue_address),
      );
      const [result] = await response.json();
      const pair = `${result.lat}, ${result.lon}`;
      coordinates.parse(pair);
      onPatch({ coordinates: pair });
      setSearchStatus('');
    } catch {
      setSearchStatus(
        'Location unavailable. Enter coordinates or click the map.',
      );
    }
  }

  return (
    <FieldGroup className="grid gap-x-5 gap-y-4 md:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-4">
        <Field className="min-w-0 gap-1.5">
          <FieldLabel htmlFor={venueId}>Venue name</FieldLabel>
          <Input
            id={venueId}
            name="venue_name"
            value={draft.venue_name}
            onChange={(e) => onPatch({ venue_name: e.target.value })}
          />
        </Field>

        <Field className="min-w-0 flex-1 gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <FieldLabel htmlFor={addressId}>Address</FieldLabel>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs"
              disabled={
                !draft.venue_address.trim() || searchStatus === 'Searching…'
              }
              onClick={() => void findOnMap()}>
              Find on Map
            </Button>
          </div>
          <Textarea
            id={addressId}
            name="venue_address"
            rows={3}
            className="flex-1"
            value={draft.venue_address}
            onChange={(e) => onPatch({ venue_address: e.target.value })}
          />
          {searchStatus && (
            <span role="status" className="text-muted-foreground text-xs">
              {searchStatus}
            </span>
          )}
        </Field>

        <Field
          className="min-w-0 gap-1.5"
          data-invalid={!!errors.google_maps_url || undefined}>
          <FieldLabel htmlFor={linkId}>Google Maps link</FieldLabel>
          <Input
            id={linkId}
            name="google_maps_url"
            type="url"
            placeholder="https://maps.app.goo.gl/…"
            value={draft.google_maps_url}
            aria-invalid={!!errors.google_maps_url || undefined}
            aria-describedby={
              errors.google_maps_url ? `${linkId}-error` : undefined
            }
            onChange={(e) => onPatch({ google_maps_url: e.target.value })}
          />
          <FieldError id={`${linkId}-error`} message={errors.google_maps_url} />
        </Field>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <div className="bg-muted min-h-48 flex-1 overflow-clip rounded-xl border">
          <VenueMap value={draft.coordinates} onChange={handleMapMove} />
        </div>

        <Field
          className="min-w-0 gap-1.5"
          data-invalid={!!errors.coordinates || undefined}>
          <div className="flex items-center justify-between gap-2">
            <FieldLabel htmlFor={coordsId}>Coordinates</FieldLabel>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs"
              disabled={!draft.coordinates.trim()}
              onClick={() => onPatch({ coordinates: '' })}>
              Clear pin
            </Button>
          </div>
          <Input
            id={coordsId}
            name="coordinates"
            placeholder="-6.2575, 106.8025"
            value={draft.coordinates}
            aria-invalid={!!errors.coordinates || undefined}
            aria-describedby={
              errors.coordinates ? `${coordsId}-error` : undefined
            }
            onChange={(e) => onPatch({ coordinates: e.target.value })}
          />
          <FieldError id={`${coordsId}-error`} message={errors.coordinates} />
        </Field>
      </div>
    </FieldGroup>
  );
}
