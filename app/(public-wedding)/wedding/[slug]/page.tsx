import { Suspense } from 'react';
import { connection } from 'next/server';
import type {
  InvitationView,
  WeddingInvitationViewModel as Wedding,
  Wish,
} from '@/lib/invitation/model';
import { FeaturedOccasion } from '@/components/invitation/venue';
import { Home, HomeCountdown } from '@/components/invitation/home';
import { WishesSection } from '@/components/invitation/wishes';
import { getApprovedWishes } from '@/lib/invitation/public';
import { Invitation } from './invitation';

async function requestTime() {
  await connection();
  return Date.now();
}
async function CurrentOccasion({
  getView,
}: {
  getView: () => Promise<InvitationView>;
}) {
  const [view, now] = await Promise.all([getView(), requestTime()]);
  return (
    <FeaturedOccasion
      wedding={view.wedding}
      query={view.guest?.query ?? ''}
      now={now}
    />
  );
}
async function PersonalizedCountdown({
  getView,
}: {
  getView: () => Promise<InvitationView>;
}) {
  const { wedding } = await getView();
  return <HomeCountdown wedding={wedding} />;
}
async function PersonalizedWishes({
  wedding,
  getView,
  wishes,
  wishesNextCursor,
}: {
  wedding: Wedding;
  getView: () => Promise<InvitationView>;
  wishes: Wish[];
  wishesNextCursor: string | null;
}) {
  const { guest } = await getView();
  return (
    <WishesSection
      slug={wedding.slug}
      locale={wedding.locale}
      wishesTokenOnly={Boolean(wedding.wishes_token_only)}
      guest={guest}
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
      {async ({ wedding, getView, guestNameNode }) => {
        const wishesPage = wedding.features.wishes
          ? await getApprovedWishes(wedding.id)
          : { items: [], nextCursor: null };
        const featured = wedding.occasions.length ? (
          <Suspense fallback={null}>
            <CurrentOccasion getView={getView} />
          </Suspense>
        ) : null;
        const countdownSection = (
          <Suspense fallback={<HomeCountdown wedding={wedding} />}>
            <PersonalizedCountdown getView={getView} />
          </Suspense>
        );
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
              getView={getView}
              wishes={wishesPage.items}
              wishesNextCursor={wishesPage.nextCursor}
            />
          </Suspense>
        );
        return (
          <Home
            featuredOccasion={featured}
            countdownSection={countdownSection}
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
