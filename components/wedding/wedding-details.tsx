import { useEffect, useId, useState, type ComponentProps } from 'react';
import { ChevronDownIcon } from 'lucide-react';
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldSet,
  FieldLegend,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { checkSlug } from '@/lib/wedding/actions';

function Entry({
  label,
  ...props
}: ComponentProps<typeof Input> & { label: string }) {
  const id = useId();
  return (
    <Field className="min-w-0">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input required pattern=".*\S.*" id={id} {...props} />
    </Field>
  );
}

export function Address({
  initial = '',
  locked = false,
  onChange,
}: {
  initial?: string;
  locked?: boolean;
  onChange?: (value: string) => void;
}) {
  const [slug, setSlug] = useState(initial);
  const [status, setStatus] = useState('');
  useEffect(() => {
    if (!slug || slug === initial || locked) return;
    let active = true;
    function report({ message }: Awaited<ReturnType<typeof checkSlug>>) {
      if (active) {
        setStatus(message);
      }
    }
    const timer = setTimeout(
      () =>
        checkSlug(slug).then(report, () =>
          report({ message: 'Check failed. Try again.', available: false }),
        ),
      400,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [slug, initial, locked]);
  return (
    <div>
      <Entry
        label="Wedding URL"
        name="slug"
        readOnly={locked}
        required={false}
        pattern="[a-z0-9]+(-[a-z0-9]+)*"
        minLength={3}
        value={slug}
        maxLength={80}
        placeholder="sam-and-alex"
        onChange={(event) => {
          const next = event.target.value.toLowerCase().replace(/\s+/g, '-');
          if (next === slug) return;
          setStatus(next ? 'Checking…' : '');
          setSlug(next);
          onChange?.(next);
        }}
      />
      <p className="text-muted-foreground mt-1 break-all">
        {slug
          ? '/wedding/' + slug
          : initial
            ? 'Enter a wedding URL.'
            : 'Leave blank to generate a URL from your names.'}
      </p>
      <p role="status">
        {locked ? (
          'Slug locked after first publication.'
        ) : (
          <span hidden={slug === initial}>{status}</span>
        )}
      </p>
    </div>
  );
}

function Partner({ number }: { number: number }) {
  return (
    <FieldSet>
      <FieldLegend>Partner {number}</FieldLegend>
      <Entry label="Full name" name={'name' + number} />
    </FieldSet>
  );
}

export function Occasion({
  locale,
  timeZones,
}: {
  locale: string;
  timeZones: string[];
}) {
  return (
    <>
      <Entry
        label="Event title"
        name="title"
        key={locale}
        defaultValue={
          locale === 'id' ? 'Resepsi Pernikahan' : 'Wedding Reception'
        }
        maxLength={120}
      />
      <Entry label="Date and time" type="datetime-local" name="start" />
      <Field>
        <FieldLabel htmlFor="zone">Time zone</FieldLabel>
        <NativeSelect id="zone" name="zone" defaultValue="Asia/Jakarta">
          {timeZones.map((zone) => (
            <NativeSelectOption key={zone}>{zone}</NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <Entry label="Venue name" name="venue" />
    </>
  );
}

export function Couple({
  askName,
  locale,
  onLocaleChange,
}: {
  askName: boolean;
  locale: string;
  onLocaleChange: (locale: string) => void;
}) {
  const [customize, setCustomize] = useState(false);
  return (
    <>
      <Field>
        <FieldLabel htmlFor="locale">Invitation language</FieldLabel>
        <NativeSelect
          id="locale"
          name="locale"
          value={locale}
          onChange={(e) => onLocaleChange(e.target.value)}>
          <NativeSelectOption value="id">Bahasa Indonesia</NativeSelectOption>
          <NativeSelectOption value="en">English</NativeSelectOption>
        </NativeSelect>
      </Field>
      <FieldGroup className="grid gap-3 sm:grid-cols-2">
        <Partner number={1} />
        <Partner number={2} />
      </FieldGroup>
      <Collapsible open={customize} onOpenChange={setCustomize}>
        <CollapsibleTrigger
          render={
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-10 w-full justify-between whitespace-normal"
            />
          }>
          Customize names and URL
          <ChevronDownIcon data-icon="inline-end" />
        </CollapsibleTrigger>
        <CollapsibleContent
          keepMounted
          onInvalidCapture={() => setCustomize(true)}>
          <FieldGroup className="gap-5 pt-6">
            {askName && (
              <Entry
                label="Display name"
                name="display"
                required={false}
                maxLength={80}
              />
            )}
            {[1, 2].map((number) => (
              <FieldGroup className="grid gap-3 sm:grid-cols-2" key={number}>
                <Entry
                  label={`Partner ${number} nickname`}
                  required={false}
                  name={'nickname' + number}
                />
                <Entry
                  label={`Partner ${number} role`}
                  required={false}
                  name={'role' + number}
                  defaultValue={number === 1 ? 'Bride' : 'Groom'}
                />
              </FieldGroup>
            ))}
            <Address />
          </FieldGroup>
        </CollapsibleContent>
      </Collapsible>
    </>
  );
}
