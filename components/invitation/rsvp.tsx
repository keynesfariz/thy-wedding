import './rsvp.css';
import { Mail } from 'lucide-react';
import type {
  GuestOccasionRsvp,
  InvitationView as Props,
} from '@/lib/invitation/model';
import { extractInviteToken } from '@/lib/invitation/query';
import { isRsvpDeadlinePassed } from '@/lib/rsvp/deadline';
import { guestName } from './chrome';
import { copy } from './copy';
import { rsvpCopy } from './rsvp-copy';
import { RsvpForm } from './rsvp-form';

function formatDeadline(
  iso: string | null,
  locale: 'en' | 'id',
  timeZone: string,
): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'long',
    timeStyle: 'long',
    timeZone,
  }).format(new Date(iso));
}

function ReadOnlySummary({
  wedding,
  guest,
  responses,
  deadlineLabel,
}: Props & {
  responses: GuestOccasionRsvp[];
  deadlineLabel: string | null;
}) {
  const { locale, occasions, rsvp_deadline } = wedding;
  const text = rsvpCopy[locale];
  const invited = new Map(responses.map((r) => [r.occasion_id, r]));

  return (
    <div className="tw-rsvp-form">
      <p className="tw-rsvp-salutation">
        {copy[locale].dear} <strong>{guestName(wedding, guest)}</strong>
      </p>
      {deadlineLabel && rsvp_deadline && (
        <p className="tw-rsvp-deadline">
          {text.deadline} <time dateTime={rsvp_deadline}>{deadlineLabel}</time>
        </p>
      )}
      <p className="tw-rsvp-feedback tw-rsvp-feedback--locked" role="status">
        {text.deadlinePassed}
      </p>
      <div className="tw-rsvp-occasions">
        {occasions.map(({ id, title }) => {
          const response = invited.get(id);
          if (!response) return null;
          const mealLabels = new Map(
            (response.meal_options ?? []).map((m) => [m.id, m.label]),
          );
          const meals = (response.meal_selections ?? []).map((sel) => ({
            id: sel.meal_option_id,
            label:
              sel.label ??
              mealLabels.get(sel.meal_option_id) ??
              sel.meal_option_id,
            quantity: sel.quantity,
          }));
          return (
            <div key={id} className="tw-rsvp-occasion-card">
              <div className="tw-rsvp-occasion-row">
                <div className="tw-rsvp-occ-info">
                  <strong className="tw-rsvp-occ-title">{title}</strong>
                  <span className="tw-rsvp-occ-sub">
                    {text.max}: {response.max_pax}
                  </span>
                </div>
                <span className="tw-rsvp-readonly-status">
                  {response.status === 'attending'
                    ? `${text.attending} · ${response.attending_pax}`
                    : response.status === 'declined'
                      ? text.declined
                      : text.pending}
                </span>
              </div>
              {meals.length > 0 && (
                <p className="tw-rsvp-readonly-meta">
                  <strong>{text.mealsLabel}:</strong>{' '}
                  {meals.map((m) => `${m.label} × ${m.quantity}`).join(', ')}
                </p>
              )}
              {response.dietary_notes && (
                <p className="tw-rsvp-readonly-meta">
                  <strong>{text.notesLabel}:</strong> {response.dietary_notes}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Rsvp({ wedding, guest }: Props) {
  const text = rsvpCopy[wedding.locale];

  if (!guest?.rsvps) {
    return (
      <div className="tw-rsvp-form-col">
        <div className="tw-rsvp-token-notice">
          <span className="tw-notice-icon">
            <Mail aria-hidden />
          </span>
          <h2 className="tw-notice-title">{copy[wedding.locale].guest}</h2>
          <p className="tw-notice-copy">{text.notice}</p>
        </div>
      </div>
    );
  }

  const deadlineLabel = formatDeadline(
    wedding.rsvp_deadline,
    wedding.locale,
    wedding.default_timezone,
  );
  const deadlinePassed = isRsvpDeadlinePassed(wedding.rsvp_deadline);

  return (
    <div className="tw-rsvp-form-col">
      {deadlinePassed ? (
        <ReadOnlySummary
          wedding={wedding}
          guest={guest}
          responses={guest.rsvps}
          deadlineLabel={deadlineLabel}
        />
      ) : (
        <RsvpForm
          slug={wedding.slug}
          locale={wedding.locale}
          guestName={guestName(wedding, guest)}
          rsvpToken={extractInviteToken(guest.query)}
          deadlineLabel={deadlineLabel}
          deadlineIso={wedding.rsvp_deadline}
          occasions={wedding.occasions.map(({ id, title }) => ({ id, title }))}
          responses={guest.rsvps}
        />
      )}
    </div>
  );
}
