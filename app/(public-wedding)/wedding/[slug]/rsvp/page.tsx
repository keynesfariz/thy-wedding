import { Suspense } from 'react';
import { Rsvp } from '@/components/invitation/rsvp';
import type {
  GuestPersonalizationContext as Guest,
  WeddingInvitationViewModel as Wedding,
} from '@/lib/invitation/model';
import { Invitation } from '../invitation';

async function PersonalizedRsvp({
  wedding,
  getGuest,
}: {
  wedding: Wedding;
  getGuest: () => Promise<Guest | null>;
}) {
  return <Rsvp wedding={wedding} guest={await getGuest()} />;
}

export default function PublicWeddingRsvpPage(
  props: PageProps<'/wedding/[slug]/rsvp'>,
) {
  return (
    <Invitation {...props} page="rsvp">
      {({ wedding, getGuest }) => (
        <Suspense fallback={<Rsvp wedding={wedding} guest={null} />}>
          <PersonalizedRsvp wedding={wedding} getGuest={getGuest} />
        </Suspense>
      )}
    </Invitation>
  );
}
export { generateMetadata, generateStaticParams } from '../metadata';
