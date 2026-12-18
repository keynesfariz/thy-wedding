import { Events } from '@/components/invitation/events';
import { Invitation } from '../invitation';
export default function PublicWeddingEventsPage(
  props: PageProps<'/wedding/[slug]/events'>,
) {
  return (
    <Invitation {...props} page="events">
      {({ wedding }) => <Events wedding={wedding} />}
    </Invitation>
  );
}
export { generateMetadata, generateStaticParams } from '../metadata';
