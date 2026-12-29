import { Questions } from '@/components/invitation/questions';
import { Invitation } from '../invitation';

export default function PublicWeddingQuestionsPage(
  props: PageProps<'/wedding/[slug]/faq'>,
) {
  return (
    <Invitation {...props} page="faq">
      {({ wedding }) => <Questions wedding={wedding} />}
    </Invitation>
  );
}
export { generateMetadata, generateStaticParams } from '../metadata';
