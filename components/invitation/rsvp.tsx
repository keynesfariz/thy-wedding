import { Mail } from 'lucide-react';
import type {
  GuestPersonalizationContext as Guest,
  WeddingInvitationViewModel as Wedding,
} from '@/lib/invitation/model';
import { copy } from './copy';
import { guestName } from './chrome';
const en = {
  notice:
    'Please open your personal invitation link to see your celebrations. If you need a hand, just reach out to us.',
  deadline: 'Please reply by',
  max: 'Seats reserved',
  pending: 'Awaiting your reply',
  attending: 'Attending',
  declined: 'Unable to join us',
};
const id: typeof en = {
  notice:
    'Silakan buka tautan undangan pribadi Anda untuk melihat rangkaian acara. Jika perlu bantuan, silakan hubungi kami.',
  deadline: 'Mohon konfirmasi sebelum',
  max: 'Kursi tersedia',
  pending: 'Menunggu konfirmasi',
  attending: 'Hadir',
  declined: 'Tidak dapat hadir',
};
type Props = { wedding: Wedding; guest: Guest | null };
export function Rsvp({ wedding, guest }: Props) {
  const text = { en, id }[wedding.locale];
  return (
    <div className="tw-rsvp-form-col">
      {guest?.rsvps ? (
        <Summary wedding={wedding} guest={guest} responses={guest.rsvps} />
      ) : (
        <div className="tw-rsvp-token-notice">
          <span className="tw-notice-icon">
            <Mail aria-hidden />
          </span>
          <h2 className="tw-notice-title">{copy[wedding.locale].guest}</h2>
          <p className="tw-notice-copy">{text.notice}</p>
        </div>
      )}
    </div>
  );
}
function Summary({
  wedding,
  guest,
  responses,
}: Props & { responses: NonNullable<Guest['rsvps']> }) {
  const { locale, occasions, default_timezone, rsvp_deadline } = wedding;
  const text = { en, id }[locale];
  const invited = new Map(responses.map((r) => [r.occasion_id, r]));
  return (
    <div className="tw-rsvp-form">
      <p className="tw-rsvp-salutation">
        {copy[locale].dear} <strong>{guestName(wedding, guest)}</strong>
      </p>
      {rsvp_deadline && (
        <p>
          {text.deadline}{' '}
          <time dateTime={rsvp_deadline}>
            {new Intl.DateTimeFormat(locale, {
              dateStyle: 'long',
              timeStyle: 'long',
              timeZone: default_timezone,
            }).format(new Date(rsvp_deadline))}
          </time>
        </p>
      )}
      <div className="tw-rsvp-occasions">
        {occasions.map(({ id, title }) => {
          const response = invited.get(id);
          if (!response) return null;
          const { status, attending_pax, max_pax } = response;
          return (
            <div key={id} className="tw-rsvp-occasion-row">
              <div className="tw-rsvp-occ-info">
                <strong className="tw-rsvp-occ-title">{title}</strong>
                <span className="tw-rsvp-occ-sub">
                  {text.max}: {max_pax}
                </span>
              </div>
              <span>
                {status === 'attending'
                  ? text.attending + ' · ' + attending_pax
                  : status === 'declined'
                    ? text.declined
                    : text.pending}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
