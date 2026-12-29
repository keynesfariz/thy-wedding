'use client';

import { useId, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import {
  resolveTimeZoneOptions,
  validateDetails,
  type DetailsDraft,
  type DetailsErrors,
  type EndingMode,
} from './drafts';
import {
  EventDate,
  FieldError,
  RequiredLabel,
  VenueFields,
  VisibilityField,
} from './event-fields';

function TimeInput({
  label,
  name,
  value,
  error,
  required,
  onChange,
}: {
  label: string;
  name: string;
  value: string;
  error?: string;
  required?: boolean;
  onChange: (next: string) => void;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <Field className="min-w-0 gap-1.5" data-invalid={!!error || undefined}>
      <RequiredLabel htmlFor={id} label={label} required={required} />
      <Input
        id={id}
        name={name}
        type="time"
        required={required}
        value={value}
        aria-invalid={!!error || undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      <FieldError id={errorId} message={error} />
    </Field>
  );
}

function DateTimeSection({
  zone,
  locale,
  draft,
  errors,
  onPatch,
}: {
  zone: string;
  locale: string;
  draft: DetailsDraft;
  errors: DetailsErrors;
  onPatch: (partial: Partial<DetailsDraft>) => void;
}) {
  const zoneId = useId();
  const endingId = useId();
  const timeZones = useMemo(
    () => resolveTimeZoneOptions(zone, draft.timezone),
    [zone, draft.timezone],
  );

  function handleEndingChange(next: EndingMode) {
    const clearEnd = next === 'none' || next === 'until_finish';
    onPatch({
      ending: next,
      ...(clearEnd ? { endDate: '', endTime: '' } : {}),
      ...(next === 'same_day' ? { endDate: '' } : {}),
    });
  }

  const showEndDate = draft.ending === 'later_date';
  const showEndTime =
    draft.ending === 'same_day' || draft.ending === 'later_date';
  const untilLabel =
    locale === 'id' ? 'Until finish (Selesai)' : 'Until finish';

  return (
    <>
      <h3 className="border-t pt-5 text-base font-semibold">Date and time</h3>
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <EventDate
          label="Start date"
          value={draft.startDate}
          error={errors.startDate}
          onChange={(startDate) => onPatch({ startDate })}
        />
        <TimeInput
          label="Start time"
          name="start_time"
          required
          value={draft.startTime}
          error={errors.startTime}
          onChange={(startTime) => onPatch({ startTime })}
        />

        <Field
          className="min-w-0 gap-1.5"
          data-invalid={!!errors.timezone || undefined}>
          <FieldLabel htmlFor={zoneId}>Time zone</FieldLabel>
          <NativeSelect
            id={zoneId}
            name="timezone"
            className="w-full"
            value={draft.timezone}
            aria-invalid={!!errors.timezone || undefined}
            aria-describedby={errors.timezone ? `${zoneId}-error` : undefined}
            onChange={(e) => onPatch({ timezone: e.target.value })}>
            <NativeSelectOption value="">
              {`Wedding · ${zone}`}
            </NativeSelectOption>
            {timeZones.map((tz) => (
              <NativeSelectOption key={tz} value={tz}>
                {tz}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldError id={`${zoneId}-error`} message={errors.timezone} />
        </Field>

        <Field className="min-w-0 gap-1.5">
          <FieldLabel htmlFor={endingId}>Ends</FieldLabel>
          <NativeSelect
            id={endingId}
            name="ending"
            className="w-full"
            value={draft.ending}
            onChange={(e) => handleEndingChange(e.target.value as EndingMode)}>
            <NativeSelectOption value="none">No end time</NativeSelectOption>
            <NativeSelectOption value="until_finish">
              {untilLabel}
            </NativeSelectOption>
            <NativeSelectOption value="same_day">Same day</NativeSelectOption>
            <NativeSelectOption value="later_date">
              Later date
            </NativeSelectOption>
          </NativeSelect>
        </Field>

        {showEndDate && (
          <EventDate
            label="End date"
            from={draft.startDate}
            value={draft.endDate}
            error={errors.endDate}
            onChange={(endDate) => onPatch({ endDate })}
          />
        )}
        {showEndTime && (
          <TimeInput
            label="End time"
            name="end_time"
            required
            value={draft.endTime}
            error={errors.endTime}
            onChange={(endTime) => onPatch({ endTime })}
          />
        )}
      </FieldGroup>
      <p className="text-muted-foreground text-sm">
        Changing the zone keeps the local time and may move this event in the
        list.
      </p>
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
  submitLabel,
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
  const [errors, setErrors] = useState<DetailsErrors>({});
  const titleId = useId();
  const subtitleId = useId();

  function patch(partial: Partial<DetailsDraft>) {
    onChange({ ...draft, ...partial });
    setErrors({});
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const nextErrors = validateDetails(draft, zone);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      e.currentTarget
        .querySelector<HTMLElement>('[aria-invalid="true"]')
        ?.focus();
      return;
    }
    onSave();
  }

  const actionLabel = submitLabel ?? (isNew ? 'Create event' : 'Save details');

  return (
    <form noValidate onSubmit={handleSubmit}>
      <FieldGroup className="gap-5">
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          <Field
            className="min-w-0 gap-1.5"
            data-invalid={!!errors.title || undefined}>
            <RequiredLabel htmlFor={titleId} label="Event title" required />
            <Input
              id={titleId}
              name="title"
              required
              maxLength={120}
              value={draft.title}
              aria-invalid={!!errors.title || undefined}
              aria-describedby={errors.title ? `${titleId}-error` : undefined}
              onChange={(e) => patch({ title: e.target.value })}
            />
            <FieldError id={`${titleId}-error`} message={errors.title} />
          </Field>

          <VisibilityField
            value={draft.visibility}
            onChange={(visibility) => patch({ visibility })}
          />
        </FieldGroup>

        {!isNew && (
          <Field className="min-w-0 gap-1.5">
            <FieldLabel htmlFor={subtitleId}>Subtitle</FieldLabel>
            <Input
              id={subtitleId}
              name="subtitle"
              maxLength={240}
              value={draft.subtitle}
              onChange={(e) => patch({ subtitle: e.target.value })}
            />
          </Field>
        )}

        <DateTimeSection
          zone={zone}
          locale={locale}
          draft={draft}
          errors={errors}
          onPatch={patch}
        />

        <h3 className="border-t pt-5 text-base font-semibold">Venue</h3>
        <VenueFields draft={draft} errors={errors} onPatch={patch} />

        <div className="flex justify-end border-t pt-4">
          <Button type="submit" disabled={!isNew && !dirty}>
            {actionLabel}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
