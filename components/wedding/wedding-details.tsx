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
import {
  derivePartnerLabels,
  ROLE_SUGGESTIONS,
} from '@/lib/content/partner-labels';
import { checkSlug } from '@/lib/wedding/actions';

function Entry({
  label,
  required = true,
  ...props
}: ComponentProps<typeof Input> & { label: string }) {
  const id = useId();
  return (
    <Field className="min-w-0">
      <FieldLabel
        htmlFor={id}
        data-required={required || undefined}
        className="data-required:after:text-destructive gap-1 data-required:after:content-['*']">
        {label}
      </FieldLabel>
      <Input
        required={required}
        aria-required={required || undefined}
        pattern=".*\S.*"
        id={id}
        {...props}
      />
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
  function updateSlug(value: string) {
    const next = value.toLowerCase().replace(/\s+/g, '-');
    if (next === slug) return;
    setStatus(next ? 'Checking…' : '');
    setSlug(next);
    onChange?.(next);
  }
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
        onValueChange={updateSlug}
        onChange={(event) => updateSlug(event.target.value)}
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

function Partner({
  number,
  listId,
  group,
  roleLabel,
  fullNameLabel,
  role,
  fullName,
  onRoleChange,
  onFullNameChange,
}: {
  number: number;
  listId: string;
  group: string;
  roleLabel: string;
  fullNameLabel: string;
  role: string;
  fullName: string;
  onRoleChange: (value: string) => void;
  onFullNameChange: (value: string) => void;
}) {
  return (
    <FieldSet className="min-w-0">
      <FieldLegend className="wrap-anywhere">{group}</FieldLegend>
      <Entry
        label={roleLabel}
        name={'role' + number}
        list={listId}
        required={false}
        value={role}
        onValueChange={onRoleChange}
        onChange={(event) => onRoleChange(event.target.value)}
      />
      <Entry
        label={fullNameLabel}
        name={'name' + number}
        value={fullName}
        onValueChange={onFullNameChange}
        onChange={(event) => onFullNameChange(event.target.value)}
      />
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
  const listId = useId();
  const [customize, setCustomize] = useState(false);
  const [partners, setPartners] = useState([
    { role_label: 'Bride', full_name: '', nickname: '' },
    { role_label: 'Groom', full_name: '', nickname: '' },
  ]);
  const labels = derivePartnerLabels(partners);

  function updatePartner(
    index: number,
    fields: Partial<(typeof partners)[number]>,
  ) {
    setPartners((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...fields } : row)),
    );
  }

  return (
    <>
      <datalist id={listId}>
        {ROLE_SUGGESTIONS.map((role) => (
          <option key={role} value={role} />
        ))}
      </datalist>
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
        {partners.map((partner, index) => (
          <Partner
            key={index}
            number={index + 1}
            listId={listId}
            group={labels[index].group}
            roleLabel={labels[index].role}
            fullNameLabel={labels[index].fullName}
            role={partner.role_label}
            fullName={partner.full_name}
            onRoleChange={(role_label) => updatePartner(index, { role_label })}
            onFullNameChange={(full_name) =>
              updatePartner(index, { full_name })
            }
          />
        ))}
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
            <FieldGroup className="grid gap-3 sm:grid-cols-2">
              {partners.map((partner, index) => (
                <Entry
                  key={index}
                  label={labels[index].nickname}
                  required={false}
                  name={'nickname' + (index + 1)}
                  value={partner.nickname}
                  onValueChange={(nickname) =>
                    updatePartner(index, { nickname })
                  }
                  onChange={(event) =>
                    updatePartner(index, { nickname: event.target.value })
                  }
                />
              ))}
            </FieldGroup>
            <Address />
          </FieldGroup>
        </CollapsibleContent>
      </Collapsible>
    </>
  );
}
