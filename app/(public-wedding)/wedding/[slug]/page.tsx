import { Suspense } from 'react';
import { connection } from 'next/server';
import type {
  GuestPersonalizationContext as Guest,
  WeddingInvitationViewModel as Wedding,
  Wish,
} from '@/lib/invitation/model';
import { FeaturedOccasion } from '@/components/invitation/venue';
import { Home } from '@/components/invitation/home';
import { WishesSection } from '@/components/invitation/wishes';
import { getApprovedWishes } from '@/lib/invitation/public';
import { Invitation } from './invitation';

async function requestTime() {
  await connection();
  return Date.now();
}
async function CurrentOccasion({
  wedding,
  getGuest,
}: {
  wedding: Wedding;
  getGuest: () => Promise<Guest | null>;
}) {
  const [guest, now] = await Promise.all([getGuest(), requestTime()]);
  return (
    <FeaturedOccasion wedding={wedding} query={guest?.query ?? ''} now={now} />
  );
}
async function PersonalizedWishes({
  wedding,
  getGuest,
  wishes,
  wishesNextCursor,
}: {
  wedding: Wedding;
  getGuest: () => Promise<Guest | null>;
  wishes: Wish[];
  wishesNextCursor: string | null;
}) {
  return (
    <WishesSection
      slug={wedding.slug}
      locale={wedding.locale}
      wishesTokenOnly={Boolean(wedding.wishes_token_only)}
      guest={await getGuest()}
      initialWishes={wishes}
      initialNextCursor={wishesNextCursor}
    />
  );
}
export default function PublicWeddingHomePage(
  props: PageProps<'/wedding/[slug]'>,
) {
  return (
    <Invitation {...props} page="home">
      {async ({ wedding, getGuest, guestNameNode }) => {
        const wishesPage = wedding.features.wishes
          ? await getApprovedWishes(wedding.id)
          : { items: [], nextCursor: null };
        const featured = wedding.occasions.length ? (
          <Suspense fallback={null}>
            <CurrentOccasion wedding={wedding} getGuest={getGuest} />
          </Suspense>
        ) : null;
        const wishesSection = (
          <Suspense
            fallback={
              <WishesSection
                slug={wedding.slug}
                locale={wedding.locale}
                wishesTokenOnly={Boolean(wedding.wishes_token_only)}
                guest={null}
                initialWishes={wishesPage.items}
                initialNextCursor={wishesPage.nextCursor}
              />
            }>
            <PersonalizedWishes
              wedding={wedding}
              getGuest={getGuest}
              wishes={wishesPage.items}
              wishesNextCursor={wishesPage.nextCursor}
            />
          </Suspense>
        );
        return (
          <Home
            featuredOccasion={featured}
            guestNameNode={guestNameNode}
            wishesSection={wishesSection}
            wedding={wedding}
            guest={null}
            wishes={wishesPage.items}
            wishesNextCursor={wishesPage.nextCursor}
          />
        );
      }}
    </Invitation>
  );
}
export { generateMetadata, generateStaticParams } from './metadata';
