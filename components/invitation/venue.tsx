import { CopyButton } from './copy-button';
import { Calendar, MapPin } from 'lucide-react';
import { https } from '@/lib/https';
import { eventLabels, schedule, type EventProps } from './occasion';
import { VenueMap } from './venue-controls';
import Link from 'next/link';
import { featured } from './occasion';
export function Venue({
  event,
  wedding,
  home = false,
}: EventProps & { home?: boolean }) {
  const { day, hours } = schedule({ event, wedding });
  const id = wedding.locale === 'id';
  const Heading = home ? 'h3' : 'h2';
  const query = encodeURIComponent(
    [event.venue_name, event.venue_address].filter(Boolean).join(', '),
  );
  const maps =
    https.safeParse(event.google_maps_url).data ||
    'https://www.google.com/maps/search/?api=1&query=' + query;
  return (
    <div className="tw-occasion-venue-grid">
      <div className="tw-occasion-venue-info">
        <div className="tw-occasion-top">
          <time className="tw-occasion-date" dateTime={event.start_at}>
            {day}
          </time>
        </div>
        <Heading className="tw-occasion-name">{event.title}</Heading>
        {event.subtitle && (
          <p className="tw-occasion-subtitle">{event.subtitle}</p>
        )}
        <div className="tw-occasion-details">
          <div className="tw-occasion-detail-row">
            <Calendar aria-hidden className="tw-icon-md" />
            <div>
              <span className="tw-detail-label">
                {id ? 'Waktu' : 'Schedule'}
              </span>
              <p className="tw-detail-value">{hours}</p>
            </div>
          </div>
          <div className="tw-occasion-detail-row">
            <MapPin aria-hidden className="tw-icon-md" />
            <div>
              <span className="tw-detail-label">
                {eventLabels(wedding).venue}
              </span>
              <p className="tw-detail-value">{event.venue_name}</p>
              <p className="tw-detail-note">{event.venue_address}</p>
              {event.venue_address && (
                <CopyButton
                  kind="address"
                  value={event.venue_address}
                  locale={wedding.locale}
                  context={event.title}
                />
              )}
            </div>
          </div>
        </div>
        <div className="tw-occasion-actions">
          <a
            className="tw-btn-primary"
            rel="noreferrer"
            target="_blank"
            aria-label={
              id
                ? `Google Maps untuk ${event.title}`
                : `Google Maps for ${event.title}`
            }
            href={maps}>
            Google Maps
          </a>
        </div>
      </div>
      {event.venue_lat != null && event.venue_lng != null && (
        <VenueMap
          lat={event.venue_lat}
          lng={event.venue_lng}
          name={event.venue_name}
          address={event.venue_address}
        />
      )}
    </div>
  );
}
export function FeaturedOccasion({
  wedding,
  query,
  href,
  now,
}: {
  wedding: EventProps['wedding'];
  query: string;
  href?: string;
  now: number;
}) {
  const { event, count } = featured(wedding.occasions, now);
  if (!event) return null;
  const id = wedding.locale === 'id';
  const label = id ? 'Acara' : count === 1 ? 'Event' : 'Events';
  return (
    <>
      <p className="tw-home-events-count">
        {count} {label}
      </p>
      <article className="tw-home-event-card">
        <Venue event={event} wedding={wedding} home />
        <div className="tw-home-event-footer">
          <Link
            className="tw-btn-primary tw-home-events-cta"
            href={
              href ??
              '/wedding/' + encodeURIComponent(wedding.slug) + '/events' + query
            }>
            {id ? 'Lihat rincian acara' : 'View event details'}
          </Link>
        </div>
      </article>
    </>
  );
}
