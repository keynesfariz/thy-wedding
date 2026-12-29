import { cache, Suspense, type ReactNode } from 'react';
import { io } from 'next/cache';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { guestName } from '@/components/invitation/chrome';
import {
  InvalidInviteNotice,
  InvitationPageBody,
} from '@/components/invitation/shell';
import { personalize } from '@/lib/invitation/guest';
import { requireWedding } from './metadata';
import { pageFeature } from '@/lib/invitation/pages';
import type {
  GuestPersonalizationContext as Guest,
  Page,
  WeddingInvitationViewModel,
} from '@/lib/invitation/model';

type InvitationContext = {
  wedding: WeddingInvitationViewModel;
  getGuest: () => Promise<Guest | null>;
  guestNameNode: ReactNode;
};

type Route = PageProps<'/wedding/[slug]'> & {
  page: Page;
  children: (context: InvitationContext) => ReactNode;
};

const resolveGuest = cache(
  async (
    wedding: WeddingInvitationViewModel,
    searchParams: Route['searchParams'],
  ): Promise<Guest | null> => {
    await io();
    const view = await personalize(wedding, await searchParams, headers);
    return view?.guest ?? null;
  },
);

async function InviteNotice({
  wedding,
  getGuest,
}: {
  wedding: WeddingInvitationViewModel;
  getGuest: () => Promise<Guest | null>;
}) {
  const guest = await getGuest();
  if (!guest?.invalid) return null;
  return <InvalidInviteNotice locale={wedding.locale} />;
}

async function PersonalizedGuestName({
  wedding,
  getGuest,
}: {
  wedding: WeddingInvitationViewModel;
  getGuest: () => Promise<Guest | null>;
}) {
  return guestName(wedding, await getGuest());
}

export async function Invitation({
  params,
  searchParams,
  page,
  children,
}: Route) {
  const wedding = await requireWedding(params);
  if (page !== 'home' && !wedding.features[pageFeature[page]]) notFound();
  const getGuest = () => resolveGuest(wedding, searchParams);
  const guestNameNode = (
    <Suspense fallback={guestName(wedding, null)}>
      <PersonalizedGuestName wedding={wedding} getGuest={getGuest} />
    </Suspense>
  );
  const notice =
    page === 'rsvp' ? null : (
      <Suspense fallback={null}>
        <InviteNotice wedding={wedding} getGuest={getGuest} />
      </Suspense>
    );
  return (
    <InvitationPageBody
      wedding={wedding}
      guest={null}
      page={page}
      notice={notice}
      guestNameNode={guestNameNode}>
      {children({ wedding, getGuest, guestNameNode })}
    </InvitationPageBody>
  );
}
