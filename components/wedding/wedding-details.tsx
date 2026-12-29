'use client';

import { useId, useState, type ComponentProps } from 'react';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import {
  derivePartnerLabels,
  ROLE_SUGGESTIONS,
} from '@/lib/content/partner-labels';
import { suggestWeddingSlug } from '@/lib/wedding/suggest-slug';
import { Address, SuggestedWeddingUrl } from './wedding-url';

export { Address };

export type WizardPartner = {
  role_label: string;
  full_name: string;
  nickname: string;
};

type WizardSlugControl = {
  customMode: boolean;
  customSlug: string;
  onCustomize: (suggested: string | null) => void;
  onReset: () => void;
  onCustomSlugChange: (value: string) => void;
};

function Entry({
  label,
  required = true,
  error,
  inputRef,
  ...props
}: ComponentProps<typeof Input> & {
  label: string;
  error?: string;
  inputRef?: (node: HTMLInputElement | null) => void;
}) {
  const id = useId();
  const errorId = useId();
  return (
    <Field className="min-w-0" data-invalid={Boolean(error) || undefined}>
      <FieldLabel
        htmlFor={id}
        data-required={required || undefined}
        className="data-required:after:text-destructive gap-1 data-required:after:content-['*']">
        {label}
      </FieldLabel>
      <Input
        ref={inputRef}
        required={required}
        aria-required={required || undefined}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? errorId : undefined}
        id={id}
        {...props}
      />
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </Field>
  );
}

function Partner({
  number,
  listId,
  group,
  roleLabel,
  fullNameLabel,
  nicknameLabel,
  partner,
  fullNameError,
  registerFullName,
  onUpdate,
}: {
  number: number;
  listId: string;
  group: string;
  roleLabel: string;
  fullNameLabel: string;
  nicknameLabel: string;
  partner: WizardPartner;
  fullNameError?: string;
  registerFullName?: (node: HTMLInputElement | null) => void;
  onUpdate: (fields: Partial<WizardPartner>) => void;
}) {
  return (
    <FieldSet className="min-w-0 gap-4 rounded-2xl border p-4">
      <FieldLegend className="wrap-anywhere">{group}</FieldLegend>
      <Entry
        label={roleLabel}
        name={'role' + number}
        list={listId}
        required={false}
        value={partner.role_label}
        onValueChange={(role_label) => onUpdate({ role_label })}
        onChange={(event) => onUpdate({ role_label: event.target.value })}
      />
      <Entry
        label={fullNameLabel}
        name={'name' + number}
        value={partner.full_name}
        error={fullNameError}
        inputRef={registerFullName}
        onValueChange={(full_name) => onUpdate({ full_name })}
        onChange={(event) => onUpdate({ full_name: event.target.value })}
      />
      <Entry
        label={nicknameLabel}
        name={'nickname' + number}
        required={false}
        value={partner.nickname}
        onValueChange={(nickname) => onUpdate({ nickname })}
        onChange={(event) => onUpdate({ nickname: event.target.value })}
      />
    </FieldSet>
  );
}

export function Occasion({
  locale,
  timeZones,
  errors = {},
  registerInput,
  onClearError,
}: {
  locale: string;
  timeZones: string[];
  errors?: Record<string, string>;
  registerInput?: (key: string, node: HTMLInputElement | null) => void;
  onClearError?: (key: string) => void;
}) {
  const [titleEdited, setTitleEdited] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const defaultTitle =
    locale === 'id' ? 'Resepsi Pernikahan' : 'Wedding Reception';
  const titleValue = titleEdited ? customTitle : defaultTitle;

  function updateTitle(value: string) {
    setTitleEdited(true);
    setCustomTitle(value);
    onClearError?.('title');
  }

  return (
    <>
      <Entry
        label="Event title"
        name="title"
        value={titleValue}
        maxLength={120}
        error={errors.title}
        inputRef={(node) => registerInput?.('title', node)}
        onValueChange={updateTitle}
        onChange={(event) => updateTitle(event.target.value)}
      />
      <Entry
        label="Date and time"
        type="datetime-local"
        name="start"
        error={errors.start}
        inputRef={(node) => registerInput?.('start', node)}
        onValueChange={() => onClearError?.('start')}
        onChange={() => onClearError?.('start')}
      />
      <Field>
        <FieldLabel htmlFor="zone">Time zone</FieldLabel>
        <NativeSelect id="zone" name="zone" defaultValue="Asia/Jakarta">
          {timeZones.map((zone) => (
            <NativeSelectOption key={zone}>{zone}</NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <Entry
        label="Venue name"
        name="venue"
        error={errors.venue}
        inputRef={(node) => registerInput?.('venue', node)}
        onValueChange={() => onClearError?.('venue')}
        onChange={() => onClearError?.('venue')}
      />
    </>
  );
}

const DEFAULT_PARTNERS: WizardPartner[] = [
  { role_label: 'Bride', full_name: '', nickname: '' },
  { role_label: 'Groom', full_name: '', nickname: '' },
];

export function Couple({
  askName,
  locale,
  onLocaleChange,
  partners: controlledPartners,
  onPartnersChange,
  errors = {},
  registerInput,
  onClearError,
  slugControl,
}: {
  askName: boolean;
  locale: string;
  onLocaleChange: (locale: string) => void;
  partners?: WizardPartner[];
  onPartnersChange?: (partners: WizardPartner[]) => void;
  errors?: Record<string, string>;
  registerInput?: (key: string, node: HTMLInputElement | null) => void;
  onClearError?: (key: string) => void;
  slugControl?: WizardSlugControl;
}) {
  const listId = useId();
  const [localPartners, setLocalPartners] =
    useState<WizardPartner[]>(DEFAULT_PARTNERS);
  const [localCustomMode, setLocalCustomMode] = useState(false);
  const [localCustomSlug, setLocalCustomSlug] = useState('');

  const partners = controlledPartners ?? localPartners;
  const labels = derivePartnerLabels(partners);
  const suggested = suggestWeddingSlug(partners);

  function updatePartner(index: number, fields: Partial<WizardPartner>) {
    const next = partners.map((row, i) =>
      i === index ? { ...row, ...fields } : row,
    );
    if (onPartnersChange) {
      onPartnersChange(next);
    } else {
      setLocalPartners(next);
    }
    if ('full_name' in fields) onClearError?.(`name${index + 1}`);
  }

  const customMode = slugControl ? slugControl.customMode : localCustomMode;
  const customSlug = slugControl ? slugControl.customSlug : localCustomSlug;

  function handleCustomize() {
    if (slugControl) {
      slugControl.onCustomize(suggested);
    } else {
      setLocalCustomMode(true);
      setLocalCustomSlug(suggested ?? '');
    }
  }

  function handleReset() {
    if (slugControl) {
      slugControl.onReset();
    } else {
      setLocalCustomMode(false);
      setLocalCustomSlug('');
    }
  }

  function handleCustomSlugChange(value: string) {
    if (slugControl) {
      slugControl.onCustomSlugChange(value);
    } else {
      setLocalCustomSlug(value);
    }
  }

  return (
    <>
      <datalist id={listId}>
        {ROLE_SUGGESTIONS.map((role) => (
          <option key={role} value={role} />
        ))}
      </datalist>
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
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
        {askName && (
          <Entry
            label="Display name"
            name="display"
            required={false}
            maxLength={80}
          />
        )}
      </FieldGroup>
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        {partners.map((partner, index) => (
          <Partner
            key={index}
            number={index + 1}
            listId={listId}
            group={labels[index].group}
            roleLabel={labels[index].role}
            fullNameLabel={labels[index].fullName}
            nicknameLabel={labels[index].nickname}
            partner={partner}
            fullNameError={errors[`name${index + 1}`]}
            registerFullName={(node) =>
              registerInput?.(`name${index + 1}`, node)
            }
            onUpdate={(fields) => updatePartner(index, fields)}
          />
        ))}
      </FieldGroup>
      <SuggestedWeddingUrl
        suggested={suggested}
        customMode={customMode}
        customSlug={customSlug}
        error={errors.slug}
        inputRef={(node) => registerInput?.('slug', node)}
        onCustomize={handleCustomize}
        onReset={handleReset}
        onCustomSlugChange={handleCustomSlugChange}
      />
    </>
  );
}
