'use client';
import { useState } from 'react';
import { Address } from '@/components/wedding/wedding-details';
import { Save } from '@/components/content/fields';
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
  rsvp_deadline: string;
};
export function Preferences({
  weddingId,
  initial,
  locked,
  zones,
}: {
  weddingId: string;
  initial: Defaults;
  locked: boolean;
  zones: string[];
}) {
  const [slug, setSlug] = useState(initial.slug);
  const [locale, setLocale] = useState(initial.locale);
  const [zone, setZone] = useState(initial.default_timezone);
  const [pax, setPax] = useState(String(initial.default_max_pax));
  const [deadline, setDeadline] = useState(initial.rsvp_deadline);
  function save() {
    return saveSettings(weddingId, {
      initial: initial.slug,
      ...(!locked && slug !== initial.slug ? { slug } : {}),
      locale,
      default_timezone: zone,
      default_max_pax: Number(pax),
      rsvp_deadline: deadline,
    });
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Wedding settings</CardTitle>
        <CardDescription>
          Set the invitation language, time zone and RSVP defaults.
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
          <Save label="settings" submit={save} />
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
