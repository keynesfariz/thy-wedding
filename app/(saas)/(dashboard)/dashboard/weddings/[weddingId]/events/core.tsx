import dynamic from 'next/dynamic';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel, FieldGroup } from '@/components/ui/field';
import { Checkbox } from '@/components/ui/checkbox';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { coordinates } from '@/lib/events/schema';
import { Text } from './fields';
import type { DetailsDraft } from './drafts';

const VenueMap = dynamic(() => import('./map'), { ssr: false });

function Pin({
  address,
  value,
  onAddressChange,
  onCoordinatesChange,
}: {
  address: string;
  value: string;
  onAddressChange: (next: string) => void;
  onCoordinatesChange: (next: string) => void;
}) {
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
      onCoordinatesChange(pair);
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
        onChange={(e) => onAddressChange(e.target.value)}
      />
      <Button
        type="button"
        variant="outline"
        disabled={!address.trim() || message === 'Searching…'}
        onClick={find}>
        Find on Map
      </Button>
      <span role="status">{message}</span>
      <VenueMap value={value} onChange={onCoordinatesChange} />
      <Text
        label="Coordinates"
        name="coordinates"
        placeholder="Latitude, longitude"
        value={value}
        aria-invalid={!coordinates.safeParse(value).success}
        onChange={(e) => onCoordinatesChange(e.target.value)}
      />
      <Button
        type="button"
        variant="outline"
        onClick={() => onCoordinatesChange('')}>
        Clear pin
      </Button>
    </>
  );
}

export function Core({
  zone,
  locale,
  draft,
  onChange,
  onSave,
  dirty,
  isNew = false,
  submitLabel = 'Save event',
}: {
  zone: string;
  locale: string;
  draft: DetailsDraft;
  onChange: (next: DetailsDraft) => void;
  onSave: () => void;
  dirty: boolean;
  isNew?: boolean;
  submitLabel?: string;
}) {
  const visibilityId = useId();
  const untilId = useId();

  function patch(partial: Partial<DetailsDraft>) {
    onChange({ ...draft, ...partial });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}>
      <FieldGroup>
        <Text
          name="title"
          label="Title"
          required
          maxLength={120}
          value={draft.title}
          onChange={(e) => patch({ title: e.target.value })}
        />
        <Text
          name="subtitle"
          label="Subtitle"
          maxLength={240}
          value={draft.subtitle}
          onChange={(e) => patch({ subtitle: e.target.value })}
        />
        <Field>
          <FieldLabel htmlFor={visibilityId}>Visibility</FieldLabel>
          <NativeSelect
            id={visibilityId}
            name="visibility"
            value={draft.visibility}
            onChange={(e) =>
              patch({
                visibility:
                  e.target.value === 'invite_only' ? 'invite_only' : 'public',
              })
            }>
            <NativeSelectOption value="public">Public</NativeSelectOption>
            <NativeSelectOption value="invite_only">Private</NativeSelectOption>
          </NativeSelect>
        </Field>
        <Text
          label="Time zone"
          name="timezone"
          value={draft.timezone}
          placeholder={zone}
          onChange={(e) => patch({ timezone: e.target.value })}
        />
        <Text
          label="Start"
          name="start_at"
          required
          type="datetime-local"
          value={draft.start_at}
          onChange={(e) => patch({ start_at: e.target.value })}
        />
        <Text
          label="End"
          name="end_at"
          disabled={draft.until_finish}
          type="datetime-local"
          value={draft.until_finish ? '' : draft.end_at}
          onChange={(e) => patch({ end_at: e.target.value })}
        />
        <Field orientation="horizontal">
          <Checkbox
            id={untilId}
            checked={draft.until_finish}
            onCheckedChange={(checked) =>
              patch({
                until_finish: checked === true,
                end_at: checked === true ? '' : draft.end_at,
              })
            }
          />
          <FieldLabel htmlFor={untilId}>
            {locale === 'id' ? 'Selesai' : 'Until finish'}
          </FieldLabel>
        </Field>
        <Text
          name="venue_name"
          label="Venue name"
          value={draft.venue_name}
          onChange={(e) => patch({ venue_name: e.target.value })}
        />
        <Text
          name="google_maps_url"
          label="Google Maps link"
          type="url"
          value={draft.google_maps_url}
          onChange={(e) => patch({ google_maps_url: e.target.value })}
        />
        <Pin
          address={draft.venue_address}
          value={draft.coordinates}
          onAddressChange={(venue_address) => patch({ venue_address })}
          onCoordinatesChange={(coordinates) => patch({ coordinates })}
        />
        <div className="flex justify-end border-t pt-4">
          <Button type="submit" disabled={!isNew && !dirty}>
            {submitLabel}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
