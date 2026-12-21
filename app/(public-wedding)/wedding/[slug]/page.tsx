import { Suspense } from 'react';
import { connection } from 'next/server';
import type { WeddingInvitationViewModel as Wedding } from '@/lib/invitation/model';
import { FeaturedOccasion } from '@/components/invitation/venue';
import { Home } from '@/components/invitation/home';
import { getApprovedWishes } from '@/lib/invitation/public';
import { Invitation } from './invitation';

async function requestTime() {
  await connection();
  return Date.now();
}
async function CurrentOccasion({
  wedding,
  query = '',
}: {
  wedding: Wedding;
  query?: string;
}) {
  return (
    <FeaturedOccasion
      wedding={wedding}
      query={query}
      now={await requestTime()}
    />
  );
}
export default function PublicWeddingHomePage(
  props: PageProps<'/wedding/[slug]'>,
) {
  return (
    <Invitation {...props} page="home">
      {async ({ wedding, guest }) => {
        const wishesPage = wedding.features.wishes
          ? await getApprovedWishes(wedding.id)
          : { items: [], nextCursor: null };
        const featured = wedding.occasions.length ? (
          <Suspense fallback={null}>
            <CurrentOccasion wedding={wedding} query={guest?.query} />
          </Suspense>
        ) : null;
        return (
          <Home
            featuredOccasion={featured}
            wedding={wedding}
            guest={guest}
            wishes={wishesPage.items}
            wishesNextCursor={wishesPage.nextCursor}
          />
        );
      }}
    </Invitation>
  );
}
export { generateMetadata, generateStaticParams } from './metadata';
