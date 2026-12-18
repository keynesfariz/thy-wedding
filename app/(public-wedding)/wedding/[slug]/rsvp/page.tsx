import { Rsvp } from '@/components/invitation/rsvp';
import { Invitation } from '../invitation';

export default function PublicWeddingRsvpPage(
  props: PageProps<'/wedding/[slug]/rsvp'>,
) {
  return (
    <Invitation {...props} page="rsvp">
      {(view) => <Rsvp {...view} />}
    </Invitation>
  );
}
export { generateMetadata, generateStaticParams } from '../metadata';
