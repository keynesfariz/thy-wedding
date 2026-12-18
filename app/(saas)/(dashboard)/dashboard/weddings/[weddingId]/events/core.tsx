import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Temporal } from '@js-temporal/polyfill';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel, FieldGroup } from '@/components/ui/field';
import { Checkbox } from '@/components/ui/checkbox';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { coordinates } from '@/lib/events/schema';
import { Text } from './fields';
import type { Occasion, Save } from './types';
const VenueMap = dynamic(() => import('./map'), { ssr: false });

const blank = {
  title: '',
  subtitle: '',
  visibility: 'public',
  timezone: '',
  start_at: '',
  end_at: '',
  venue_name: '',
  venue_address: '',
  google_maps_url: '',
  venue_lat: null,
  venue_lng: null,
  until_finish: false,
  id: undefined,
};
function Pin({ event }: { event: Occasion | typeof blank }) {
  const [value, set] = useState(
    event.venue_lat == null ? '' : event.venue_lat + ', ' + event.venue_lng,
  );
  const [address, edit] = useState(event.venue_address);
  const [message, show] = useState('');
  async function find() {
    show('Searching…');
    try {
      const response = await fetch(
        'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=' +
          encodeURIComponent(address),
      );
      const [result] = await response.json();
      const pair = result.lat + ', ' + result.lon;
      coordinates.parse(pair);
      set(pair);
      show('');
    } catch {
      show('Location unavailable. Enter coordinates or click the map.');
    }
  }
  return (
    <>
      <Text
        name="venue_address"
        label="Venue address"
        value={address}
        onChange={(e) => edit(e.target.value)}
      />
      <Button
        type="button"
        variant="outline"
        disabled={!address.trim() || message === 'Searching…'}
        onClick={find}>
        Find on Map
      </Button>
      <span role="status">{message}</span>
      <VenueMap value={value} onChange={set} />
      <Text
        label="Coordinates"
        name="coordinates"
        placeholder="Latitude, longitude"
        value={value}
        aria-invalid={!coordinates.safeParse(value).success}
        onChange={(e) => set(e.target.value)}
      />
      <Button type="button" variant="outline" onClick={() => set('')}>
        Clear pin
      </Button>
    </>
  );
}

export function Core({
  zone,
  event = blank,
  save,
  locale,
}: {
  zone: string;
  event?: Occasion | typeof blank;
  save: Save;
  locale: string;
}) {
  const [until, set] = useState(event.until_finish);
  function local(value?: string | null) {
    if (!value) return '';
    return Temporal.Instant.from(value)
      .toZonedDateTimeISO(event.timezone || zone)
      .toPlainDateTime()
      .toString({ smallestUnit: 'minute' });
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fields = Object.fromEntries(new FormData(e.currentTarget));
        save({
          kind: event.id ? 'core' : 'create',
          event: event.id,
          value: {
            ...fields,
            until_finish: until,
            end_at: until ? '' : fields.end_at,
          },
        });
      }}>
      <FieldGroup>
        <Text
          name="title"
          label="Title"
          required
          maxLength={120}
          defaultValue={event.title}
        />
        <Text
          name="subtitle"
          label="Subtitle"
          maxLength={240}
          defaultValue={event.subtitle!}
        />
        <Field>
          <FieldLabel htmlFor="visibility">Visibility</FieldLabel>
          <NativeSelect
            id="visibility"
            name="visibility"
            defaultValue={event.visibility}>
            <NativeSelectOption value="public">Public</NativeSelectOption>
            <NativeSelectOption value="invite_only">
              Invite only
            </NativeSelectOption>
          </NativeSelect>
        </Field>
        <Text
          label="Time zone"
          name="timezone"
          defaultValue={event.timezone!}
          placeholder={zone}
        />
        <Text
          label="Start"
          name="start_at"
          required
          type="datetime-local"
          defaultValue={local(event.start_at)}
        />
        <Text
          label="End"
          name="end_at"
          disabled={until}
          type="datetime-local"
          defaultValue={local(event.end_at)}
        />
        <Field orientation="horizontal">
          <Checkbox
            id="until"
            checked={until}
            onCheckedChange={(checked) => set(checked === true)}
          />
          <FieldLabel htmlFor="until">
            {locale === 'id' ? 'Selesai' : 'Until finish'}
          </FieldLabel>
        </Field>
        <Text
          name="venue_name"
          label="Venue name"
          defaultValue={event.venue_name}
        />
        <Text
          name="google_maps_url"
          label="Google Maps link"
          type="url"
          defaultValue={event.google_maps_url!}
        />
        <Pin event={event} />
        <Button type="submit">Save event</Button>
      </FieldGroup>
    </form>
  );
}
