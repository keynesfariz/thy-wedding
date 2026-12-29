'use client';

import { Button } from '@ui-sdk/react/button';
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/react/radio';
import { Textarea } from '@ui-sdk/react/textarea';
import { Minus, Plus } from 'lucide-react';
import { rsvpCopy, type RsvpUiLocale } from './rsvp-copy';
import {
  adjustMealQuantity,
  selectSingleMeal,
  setDraftPax,
  setDraftStatus,
  totalSelectedMeals,
  type OccasionDraft,
} from './rsvp-state';

interface Props {
  draft: OccasionDraft;
  locale: RsvpUiLocale;
  disabled: boolean;
  onChange: (next: OccasionDraft) => void;
}

function MealSelector({ draft, locale, disabled, onChange }: Props) {
  const text = rsvpCopy[locale];
  const selectedSum = totalSelectedMeals(draft.mealQuantities);
  const remaining = draft.attendingPax - selectedSum;

  if (draft.attendingPax === 1) {
    const selectedId =
      draft.mealOptions.find((opt) => (draft.mealQuantities[opt.id] ?? 0) === 1)
        ?.id ?? '';

    return (
      <fieldset className="tw-rsvp-meals" disabled={disabled}>
        <legend className="tw-field-label">{text.mealHeading}</legend>
        <p className="tw-rsvp-meal-hint">{text.mealSingleHint}</p>
        <RadioGroup
          className="tw-rsvp-meal-list"
          name={`meal-${draft.occasionId}`}
          value={selectedId}
          disabled={disabled}
          onValueChange={(value) => {
            if (value) onChange(selectSingleMeal(draft, value));
          }}>
          {draft.mealOptions.map((opt) => (
            <label key={opt.id} className="tw-rsvp-meal-radio">
              <Radio
                value={opt.id}
                className="tw-rsvp-radio-control"
                aria-label={opt.label}>
                <RadioIndicator className="tw-rsvp-radio-dot" />
              </Radio>
              <span className="tw-rsvp-meal-copy">
                <strong>{opt.label}</strong>
                {opt.description && <span>{opt.description}</span>}
              </span>
            </label>
          ))}
        </RadioGroup>
      </fieldset>
    );
  }

  return (
    <div className="tw-rsvp-meals">
      <div className="tw-rsvp-meal-head">
        <span className="tw-field-label">{text.mealHeading}</span>
        <span className="tw-rsvp-meal-status" aria-live="polite">
          {remaining === 0 ? text.mealComplete : text.mealRemaining(remaining)}
        </span>
      </div>
      <div className="tw-rsvp-meal-list">
        {draft.mealOptions.map((opt) => {
          const qty = draft.mealQuantities[opt.id] ?? 0;
          return (
            <div key={opt.id} className="tw-rsvp-meal-stepper-row">
              <div className="tw-rsvp-meal-copy">
                <strong>{opt.label}</strong>
                {opt.description && <span>{opt.description}</span>}
              </div>
              <div className="tw-stepper">
                <Button
                  type="button"
                  className="tw-stepper-btn"
                  aria-label={text.removeMeal(opt.label)}
                  disabled={disabled || qty <= 0}
                  onClick={() =>
                    onChange(adjustMealQuantity(draft, opt.id, -1))
                  }>
                  <Minus className="tw-icon-xs" aria-hidden />
                </Button>
                <span className="tw-stepper-value">{qty}</span>
                <Button
                  type="button"
                  className="tw-stepper-btn"
                  aria-label={text.addMeal(opt.label)}
                  disabled={disabled || remaining <= 0}
                  onClick={() =>
                    onChange(adjustMealQuantity(draft, opt.id, 1))
                  }>
                  <Plus className="tw-icon-xs" aria-hidden />
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function RsvpOccasionCard({ draft, locale, disabled, onChange }: Props) {
  const text = rsvpCopy[locale];
  const notesId = `rsvp-notes-${draft.occasionId}`;

  return (
    <section className="tw-rsvp-occasion-card" aria-label={draft.title}>
      <div className="tw-rsvp-occasion-row">
        <div className="tw-rsvp-occ-info">
          <strong className="tw-rsvp-occ-title">{draft.title}</strong>
          <span className="tw-rsvp-occ-sub">
            {text.max}: {draft.maxPax}
          </span>
        </div>
        <div
          className="tw-rsvp-toggle-group"
          role="group"
          aria-label={draft.title}>
          <Button
            type="button"
            className="tw-toggle-btn"
            aria-pressed={draft.status === 'attending'}
            data-active={draft.status === 'attending' ? 'true' : undefined}
            disabled={disabled}
            onClick={() => onChange(setDraftStatus(draft, 'attending'))}>
            {text.attending}
          </Button>
          <Button
            type="button"
            className="tw-toggle-btn"
            aria-pressed={draft.status === 'declined'}
            data-active={draft.status === 'declined' ? 'true' : undefined}
            disabled={disabled}
            onClick={() => onChange(setDraftStatus(draft, 'declined'))}>
            {text.declined}
          </Button>
        </div>
      </div>

      {draft.status === 'attending' && (
        <>
          <div className="tw-rsvp-attending-details">
            <div className="tw-rsvp-pax-row">
              <span className="tw-field-label">{text.guestsLabel}</span>
              <div className="tw-stepper">
                <Button
                  type="button"
                  className="tw-stepper-btn"
                  aria-label={text.decreaseGuests(draft.title)}
                  disabled={disabled || draft.attendingPax <= 1}
                  onClick={() =>
                    onChange(setDraftPax(draft, draft.attendingPax - 1))
                  }>
                  <Minus className="tw-icon-xs" aria-hidden />
                </Button>
                <span className="tw-stepper-value">{draft.attendingPax}</span>
                <Button
                  type="button"
                  className="tw-stepper-btn"
                  aria-label={text.increaseGuests(draft.title)}
                  disabled={disabled || draft.attendingPax >= draft.maxPax}
                  onClick={() =>
                    onChange(setDraftPax(draft, draft.attendingPax + 1))
                  }>
                  <Plus className="tw-icon-xs" aria-hidden />
                </Button>
              </div>
            </div>

            {draft.inactiveSelections.length > 0 && (
              <p className="tw-rsvp-readonly-meta">
                <strong>{text.savedUnavailableMealsLabel}:</strong>{' '}
                {draft.inactiveSelections
                  .map((m) => `${m.label} × ${m.quantity}`)
                  .join(', ')}
              </p>
            )}

            {draft.mealOptions.length > 0 && (
              <MealSelector
                draft={draft}
                locale={locale}
                disabled={disabled}
                onChange={onChange}
              />
            )}
          </div>
          <div className="tw-field tw-rsvp-notes-field">
            <div className="tw-rsvp-notes-head">
              <label htmlFor={notesId} className="tw-field-label">
                {text.dietaryLabel}
              </label>
              <span className="tw-rsvp-char-count">
                {draft.dietaryNotes.length}/500
              </span>
            </div>
            <Textarea
              id={notesId}
              className="tw-textarea"
              rows={2}
              maxLength={500}
              disabled={disabled}
              placeholder={text.dietaryPlaceholder}
              value={draft.dietaryNotes}
              onValueChange={(value) =>
                onChange({ ...draft, dietaryNotes: value })
              }
            />
          </div>
        </>
      )}
    </section>
  );
}
