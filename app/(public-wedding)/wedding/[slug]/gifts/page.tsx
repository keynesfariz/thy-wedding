import { Gifts } from '@/components/invitation/gifts';
import { Invitation } from '../invitation';

export default function PublicWeddingGiftsPage(
  props: PageProps<'/wedding/[slug]/gifts'>,
) {
  return (
    <Invitation {...props} page="gifts">
      {({ wedding }) => <Gifts wedding={wedding} />}
    </Invitation>
  );
}
export { generateMetadata, generateStaticParams } from '../metadata';
