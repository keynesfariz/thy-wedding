import { Suspense } from 'react';
import { Events } from '@/components/invitation/events';
import type { InvitationView } from '@/lib/invitation/model';
import { Invitation } from '../invitation';

async function PersonalizedEvents({
  getView,
}: {
  getView: () => Promise<InvitationView>;
}) {
  const { wedding } = await getView();
  return <Events wedding={wedding} />;
}

export default function PublicWeddingEventsPage(
  props: PageProps<'/wedding/[slug]/events'>,
) {
  return (
    <Invitation {...props} page="events">
      {({ getView }) => (
        <Suspense fallback={null}>
          <PersonalizedEvents getView={getView} />
        </Suspense>
      )}
    </Invitation>
  );
}
export { generateMetadata, generateStaticParams } from '../metadata';
