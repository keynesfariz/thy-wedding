'use client';
import { useState } from 'react';
import { Address } from '@/components/wedding/wedding-details';
import {
  Photo,
  Save,
  Toggle,
  saveImages,
  type Media,
} from '@/components/content/fields';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldDescription,
} from '@/components/ui/field';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { Input } from '@/components/ui/input';
import { saveSettings } from './save-settings';

type Defaults = {
  slug: string;
  locale: string;
  default_timezone: string;
  default_max_pax: number;
  opening_cover_enabled: boolean;
  og_image_media_id: string | null;
  rsvp_deadline: string;
};
export function Preferences({
  media,
  initial,
  locked,
  zones,
}: {
  media: Media;
  initial: Defaults;
  locked: boolean;
  zones: string[];
}) {
  const [slug, setSlug] = useState(initial.slug);
  const [locale, setLocale] = useState(initial.locale);
  const [zone, setZone] = useState(initial.default_timezone);
  const [pax, setPax] = useState(String(initial.default_max_pax));
  const [deadline, setDeadline] = useState(initial.rsvp_deadline);
  const [cover, setCover] = useState(initial.opening_cover_enabled);
  const [image, setImage] = useState(initial.og_image_media_id);
  function save() {
    return saveSettings(media.weddingId, {
      initial: initial.slug,
      ...(!locked && slug !== initial.slug ? { slug } : {}),
      locale,
      default_timezone: zone,
      default_max_pax: Number(pax),
      rsvp_deadline: deadline,
      opening_cover_enabled: cover,
      og_image_media_id: image,
    });
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Wedding settings</CardTitle>
        <CardDescription>
          Set the invitation language, sharing details and RSVP defaults.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <Address
            key={initial.slug}
            initial={initial.slug}
            locked={locked}
            onChange={setSlug}
          />
          <FieldGroup className="grid gap-5 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="language">Invitation language</FieldLabel>
              <NativeSelect
                id="language"
                value={locale}
                onChange={(e) => setLocale(e.target.value)}>
                <NativeSelectOption value="id">
                  Bahasa Indonesia
                </NativeSelectOption>
                <NativeSelectOption value="en">English</NativeSelectOption>
              </NativeSelect>
            </Field>
            <Field className="min-w-0">
              <FieldLabel htmlFor="zone">Time zone</FieldLabel>
              <NativeSelect
                className="max-w-full"
                id="zone"
                value={zone}
                onChange={(e) => setZone(e.target.value)}>
                {zones.map((name) => (
                  <NativeSelectOption key={name}>{name}</NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor="pax">
                Maximum guests per invitation
              </FieldLabel>
              <Input
                id="pax"
                type="number"
                min={1}
                max={20}
                value={pax}
                onChange={(e) => setPax(e.target.value)}
              />
            </Field>
            <Field className="min-w-0">
              <FieldLabel htmlFor="deadline">RSVP deadline</FieldLabel>
              <Input
                id="deadline"
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
              <FieldDescription>
                Optional. Uses the selected time zone.
              </FieldDescription>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!deadline}
                onClick={() => setDeadline('')}>
                Clear deadline
              </Button>
            </Field>
          </FieldGroup>
          <Toggle
            label="Show opening cover"
            checked={cover}
            onChange={setCover}
          />
          <Field>
            <FieldDescription>
              The sharing image appears in link previews. Deleting it takes
              effect immediately.
            </FieldDescription>
            <Photo
              media={media}
              id={image}
              category="og_image"
              label="sharing image"
              onChange={setImage}
            />
          </Field>
          <Save
            label="settings"
            submit={() =>
              saveImages(
                save,
                media.weddingId,
                image ? [initial.og_image_media_id] : [],
                [image],
              )
            }
          />
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
