import { Questions } from '@/components/invitation/questions';
import { Invitation } from '../invitation';

export default function PublicWeddingQuestionsPage(
  props: PageProps<'/wedding/[slug]/faq'>,
) {
  return (
    <Invitation {...props} page="faq">
      {(view) => <Questions {...view} />}
    </Invitation>
  );
}
export { generateMetadata, generateStaticParams } from '../metadata';
