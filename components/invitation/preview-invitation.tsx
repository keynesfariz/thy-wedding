import type {
  Page,
  WeddingInvitationViewModel as Wedding,
} from '@/lib/invitation/model';
import { InvitationShell } from '@/components/invitation/shell';
import { Home } from '@/components/invitation/home';
import { FeaturedOccasion } from '@/components/invitation/venue';
import { Events } from '@/components/invitation/events';
import { Rsvp } from '@/components/invitation/rsvp';
import { Gifts } from '@/components/invitation/gifts';
import { Questions } from '@/components/invitation/questions';
import { visiblePages } from '@/lib/invitation/pages';
import { previewLink } from '@/lib/designs/preview-link';

type Props = {
  wedding: Wedding;
  page: Page;
  now: number;
  nonce?: string;
  versionId?: string;
  weddingId?: string | null;
  demo?: boolean;
  staticVideoPreview?: boolean;
  buildLink?: (page: Page) => string;
};
export function PreviewInvitation({
  wedding,
  page,
  now,
  nonce,
  versionId,
  weddingId = wedding.id,
  demo = false,
  staticVideoPreview = false,
  buildLink,
}: Props) {
  const link = (target: Page) => {
    if (buildLink) return buildLink(target);
    return versionId ? previewLink(weddingId, versionId, demo, target) : '#';
  };
  const guest = {
    name: '',
    query: '',
    invalid: false,
    rsvps: wedding.occasions.map(({ id }) => ({
      occasion_id: id,
      status: 'pending',
      max_pax: 2,
      attending_pax: 0,
    })),
  };
  const pages = {
    home: (
      <Home
        wedding={wedding}
        guest={guest}
        wishes={[]}
        staticVideoPreview={staticVideoPreview}
        featuredOccasion={
          <FeaturedOccasion
            query=""
            href={link('events')}
            wedding={wedding}
            now={now}
          />
        }
      />
    ),
    events: <Events wedding={wedding} />,
    rsvp: <Rsvp wedding={wedding} guest={guest} />,
    gifts: <Gifts wedding={wedding} />,
    faq: <Questions wedding={wedding} />,
  };
  const needsOccasion =
    (page === 'rsvp' || page === 'events') && !wedding.occasions.length;
  const available = visiblePages(wedding).includes(page) && !needsOccasion;
  return (
    <InvitationShell
      nonce={nonce}
      wedding={{ ...wedding, id: 'preview:' + versionId + ':' + demo }}
      guest={guest}
      page={page}
      previewLink={link}
      stylesheet={versionId ? '/api/designs/' + versionId + '/style.css' : ''}>
      {available ? (
        pages[page]
      ) : (
        <p className="tw-container tw-invite-notice">
          Enable {page.toUpperCase()} and add content to preview this page, or
          try Gallery Demo.
        </p>
      )}
    </InvitationShell>
  );
}
