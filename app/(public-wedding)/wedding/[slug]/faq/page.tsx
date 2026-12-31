import { Suspense } from 'react';
import { Questions } from '@/components/invitation/questions';
import type { InvitationView } from '@/lib/invitation/model';
import { Invitation } from '../invitation';

async function PersonalizedQuestions({
  getView,
}: {
  getView: () => Promise<InvitationView>;
}) {
  const { wedding } = await getView();
  return <Questions wedding={wedding} />;
}

export default function PublicWeddingQuestionsPage(
  props: PageProps<'/wedding/[slug]/faq'>,
) {
  return (
    <Invitation {...props} page="faq">
      {({ wedding, getView }) => (
        <Suspense fallback={<Questions wedding={wedding} />}>
          <PersonalizedQuestions getView={getView} />
        </Suspense>
      )}
    </Invitation>
  );
}
export { generateMetadata, generateStaticParams } from '../metadata';
