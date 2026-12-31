import { Suspense } from 'react';
import { Rsvp } from '@/components/invitation/rsvp';
import type { InvitationView } from '@/lib/invitation/model';
import { Invitation } from '../invitation';

async function PersonalizedRsvp({
  getView,
}: {
  getView: () => Promise<InvitationView>;
}) {
  const view = await getView();
  return <Rsvp wedding={view.wedding} guest={view.guest} />;
}

export default function PublicWeddingRsvpPage(
  props: PageProps<'/wedding/[slug]/rsvp'>,
) {
  return (
    <Invitation {...props} page="rsvp">
      {({ wedding, getView }) => (
        <Suspense fallback={<Rsvp wedding={wedding} guest={null} />}>
          <PersonalizedRsvp getView={getView} />
        </Suspense>
      )}
    </Invitation>
  );
}
export { generateMetadata, generateStaticParams } from '../metadata';
