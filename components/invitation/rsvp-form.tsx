'use client';

import { Button } from '@ui-sdk/react/button';
import { useState, type FormEvent } from 'react';
import type { GuestOccasionRsvp } from '@/lib/invitation/model';
import { copy } from './copy';
import { rsvpCopy, type RsvpUiLocale } from './rsvp-copy';
import { RsvpOccasionCard } from './rsvp-occasion-card';
import {
  buildInitialDrafts,
  toSubmitResponses,
  validateDrafts,
  type OccasionDraft,
} from './rsvp-state';

interface Props {
  slug: string;
  locale: RsvpUiLocale;
  guestName: string;
  rsvpToken: string;
  deadlineLabel: string | null;
  deadlineIso: string | null;
  occasions: { id: string; title: string }[];
  responses: GuestOccasionRsvp[];
}

type SubmitState =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'saved' }
  | { kind: 'error'; message: string; locked: boolean };

async function sendRsvpRequest(payload: {
  slug: string;
  rsvpToken: string;
  locale: RsvpUiLocale;
  responses: ReturnType<typeof toSubmitResponses>;
}): Promise<SubmitState> {
  const text = rsvpCopy[payload.locale];
  try {
    const res = await fetch('/api/guest/rsvp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = (await res.json().catch(() => null)) as {
      error?: { code?: string; message?: string };
    } | null;

    if (!res.ok) {
      return {
        kind: 'error',
        message: body?.error?.message ?? text.networkError,
        locked: body?.error?.code === 'deadline_passed',
      };
    }
    return { kind: 'saved' };
  } catch {
    return { kind: 'error', message: text.networkError, locked: false };
  }
}

function validationMessage(
  drafts: OccasionDraft[],
  locale: RsvpUiLocale,
): string | null {
  const validity = validateDrafts(drafts);
  if (validity === 'ok') return null;
  const text = rsvpCopy[locale];
  return validity === 'incomplete_status'
    ? text.selectAttendanceHint
    : text.mealSumError;
}

function RsvpFormFooter({
  locale,
  state,
  hasPreviousReply,
}: {
  locale: RsvpUiLocale;
  state: SubmitState;
  hasPreviousReply: boolean;
}) {
  const text = rsvpCopy[locale];
  const locked = state.kind === 'error' && state.locked;
  const submitting = state.kind === 'submitting';
  const label = submitting
    ? text.savingButton
    : hasPreviousReply || state.kind === 'saved'
      ? text.updateButton
      : text.saveButton;

  return (
    <>
      {state.kind === 'error' && (
        <p className="tw-rsvp-feedback tw-rsvp-feedback--error" role="alert">
          {state.message}
        </p>
      )}
      {state.kind === 'saved' && (
        <p className="tw-rsvp-feedback tw-rsvp-feedback--success" role="status">
          {text.savedMessage}
        </p>
      )}
      {!locked && (
        <Button
          type="submit"
          className="tw-btn-primary tw-submit-btn"
          disabled={submitting}>
          {label}
        </Button>
      )}
    </>
  );
}

export function RsvpForm({
  slug,
  locale,
  guestName,
  rsvpToken,
  deadlineLabel,
  deadlineIso,
  occasions,
  responses,
}: Props) {
  const text = rsvpCopy[locale];
  const [drafts, setDrafts] = useState<OccasionDraft[]>(() =>
    buildInitialDrafts(occasions, responses),
  );
  const [state, setState] = useState<SubmitState>({ kind: 'idle' });
  const hasPreviousReply = responses.some((r) => r.status !== 'pending');
  const controlsDisabled =
    state.kind === 'submitting' || (state.kind === 'error' && state.locked);

  function updateDraft(index: number, next: OccasionDraft) {
    setState({ kind: 'idle' });
    setDrafts((prev) => prev.map((item, i) => (i === index ? next : item)));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = validationMessage(drafts, locale);
    if (invalid) {
      setState({ kind: 'error', message: invalid, locked: false });
      return;
    }

    setState({ kind: 'submitting' });
    const nextState = await sendRsvpRequest({
      slug,
      rsvpToken,
      locale,
      responses: toSubmitResponses(drafts),
    });
    setState(nextState);
  }

  return (
    <form className="tw-rsvp-form" onSubmit={handleSubmit} noValidate>
      <p className="tw-rsvp-salutation">
        {copy[locale].dear} <strong>{guestName}</strong>
      </p>
      {deadlineLabel && deadlineIso && (
        <p className="tw-rsvp-deadline">
          {text.deadline} <time dateTime={deadlineIso}>{deadlineLabel}</time>
        </p>
      )}

      <div className="tw-rsvp-occasions">
        {drafts.map((draft, index) => (
          <RsvpOccasionCard
            key={draft.occasionId}
            draft={draft}
            locale={locale}
            disabled={controlsDisabled}
            onChange={(next) => updateDraft(index, next)}
          />
        ))}
      </div>

      <RsvpFormFooter
        locale={locale}
        state={state}
        hasPreviousReply={hasPreviousReply}
      />
    </form>
  );
}
