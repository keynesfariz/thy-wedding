import { Button } from '@/components/ui/button';
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/components/ui/collapsible';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { FieldGroup } from '@/components/ui/field';
import { coordinates } from '@/lib/events/schema';
import { Control, Commit, focusOn } from './controls';
import { instant, zone, type Details } from './sample';

const MapView = dynamic(
  () =>
    import('@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/map'),
  { ssr: false },
);
const zones = [
  '',
  zone,
  'Asia/Makassar',
  'Asia/Jayapura',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
];
type Errors = Partial<Details>;
function validateEnd(d: Details, start: number): Errors {
  if (!['Same day', 'Later date'].includes(d.ending)) return {};
  const later = d.ending === 'Later date';
  if (later && d.later <= d.date)
    return { later: 'Choose a date after the start date.' };
  const end = instant(later ? d.later : d.date, d.end, d.timezone);
  if (!Number.isFinite(end))
    return { end: 'Choose a valid, unambiguous end time.' };
  if (end < start)
    return {
      end: 'Choose a later time or select Later date for an overnight event.',
    };
  return {};
}
function validate(d: Details) {
  const errors: Errors = {};
  const start = instant(d.date, d.start, d.timezone);
  if (!d.title.trim()) errors.title = 'Enter an event title.';
  if (!d.date) errors.date = 'Choose a start date.';
  if (!Number.isFinite(start))
    errors.start = 'Choose a valid time that occurs once in this time zone.';
  if (!coordinates.safeParse(d.coordinates).success)
    errors.coordinates = 'Enter latitude, longitude.';
  if (
    d.link &&
    !/^https:\/\/(maps\.app\.goo\.gl|maps\.google\.com|(?:www\.)?google\.com\/maps|goo\.gl\/maps)\//.test(
      d.link,
    )
  )
    errors.link = 'Enter a Google Maps link starting with https://.';
  return { ...errors, ...validateEnd(d, start) };
}
type Props = {
  value: Details;
  change: (d: Details) => void;
  save: () => void;
  scope: string;
  dirty: boolean;
};
export function DetailsForm({ value: d, change, save, scope, dirty }: Props) {
  const [errors, set] = useState<Errors>({});
  const [expanded, expand] = useState(false);
  function field(key: keyof Details) {
    return {
      value: d[key],
      error: errors[key],
      change: (s: string) => {
        change({ ...d, [key]: s });
        set({});
      },
    };
  }
  function submit() {
    const next = validate(d);
    set(next);
    if (!Object.keys(next).length) {
      save();
      return;
    }
    if (next.coordinates) expand(true);
    focusOn('main input[aria-invalid=true]');
  }
  return (
    <FieldGroup className="gap-5">
      <p className="text-foreground/70 text-sm">* Required</p>
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <Control label="Event title" required {...field('title')} />
        <Control
          label="Visibility"
          options={['Public', 'Invite only']}
          {...field('visibility')}
        />
      </FieldGroup>
      {scope && <Control label="Subtitle" {...field('subtitle')} />}
      <h3 className="border-t pt-5 font-semibold">Date and time</h3>
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <Control label="Start date" type="date" required {...field('date')} />
        <Control label="Start time" type="time" required {...field('start')} />
        <Control
          label="Time zone"
          placeholder={'Wedding · ' + zone}
          options={zones}
          {...field('timezone')}
        />
        <Control
          label="Ends"
          options={['No end time', 'Until finish', 'Same day', 'Later date']}
          {...field('ending')}
        />
        {d.ending === 'Later date' && (
          <Control label="End date" type="date" required {...field('later')} />
        )}
        {['Same day', 'Later date'].includes(d.ending) && (
          <Control label="End time" type="time" required {...field('end')} />
        )}
      </FieldGroup>
      <p className="text-foreground/70 text-sm">
        Changing the zone keeps the local time and may move this event in the
        list.
      </p>
      <h3 className="border-t pt-5 font-semibold">Venue</h3>
      <Control label="Venue name" {...field('venue')} />
      {scope && (
        <>
          <Control label="Address" {...field('address')} />
          <Control label="Google Maps link" type="url" {...field('link')} />
          <Collapsible open={expanded} onOpenChange={expand}>
            <CollapsibleTrigger render={<Button variant="outline" />}>
              Map and coordinates
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="mt-3 grid gap-3">
                <Control label="Coordinates" {...field('coordinates')} />
                <MapView
                  value={d.coordinates}
                  onChange={field('coordinates').change}
                />
              </div>
            </CollapsibleContent>
          </Collapsible>
        </>
      )}
      <Commit
        scope={scope ? scope + ' only' : 'Add to Events by start time'}
        disabled={!!scope && !dirty}
        save={submit}
        action={scope ? 'Save details' : 'Create event'}
      />
    </FieldGroup>
  );
}
