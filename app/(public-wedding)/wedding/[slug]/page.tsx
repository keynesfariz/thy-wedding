import { Home } from '@/components/invitation/home';
import { getApprovedWishes } from '@/lib/invitation/public';
import { Invitation } from './invitation';

export default function PublicWeddingHomePage(
  props: PageProps<'/wedding/[slug]'>,
) {
  return (
    <Invitation {...props} page="home">
      {async ({ wedding, guest }) => {
        const wishes = wedding.features.wishes
          ? await getApprovedWishes(wedding.id)
          : [];
        return <Home wedding={wedding} guest={guest} wishes={wishes} />;
      }}
    </Invitation>
  );
}
export { generateMetadata, generateStaticParams } from './metadata';
