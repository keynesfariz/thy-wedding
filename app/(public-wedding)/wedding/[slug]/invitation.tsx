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
  InvitationView,
  Page,
  WeddingInvitationViewModel,
} from '@/lib/invitation/model';

type InvitationContext = {
  wedding: WeddingInvitationViewModel;
  getView: () => Promise<InvitationView>;
  guestNameNode: ReactNode;
};

type Route = PageProps<'/wedding/[slug]'> & {
  page: Page;
  children: (context: InvitationContext) => ReactNode;
};

const resolveView = cache(
  async (
    wedding: WeddingInvitationViewModel,
    searchParams: Route['searchParams'],
  ): Promise<InvitationView> => {
    await io();
    const view = await personalize(wedding, await searchParams, headers);
    return view ?? { wedding, guest: null };
  },
);

async function InviteNotice({
  wedding,
  getView,
}: {
  wedding: WeddingInvitationViewModel;
  getView: () => Promise<InvitationView>;
}) {
  const { guest } = await getView();
  if (!guest?.invalid) return null;
  return <InvalidInviteNotice locale={wedding.locale} />;
}

async function PersonalizedGuestName({
  wedding,
  getView,
}: {
  wedding: WeddingInvitationViewModel;
  getView: () => Promise<InvitationView>;
}) {
  const { guest } = await getView();
  return guestName(wedding, guest);
}

export async function Invitation({
  params,
  searchParams,
  page,
  children,
}: Route) {
  const wedding = await requireWedding(params);
  if (page !== 'home' && !wedding.features[pageFeature[page]]) notFound();
  const getView = () => resolveView(wedding, searchParams);
  const guestNameNode = (
    <Suspense fallback={guestName(wedding, null)}>
      <PersonalizedGuestName wedding={wedding} getView={getView} />
    </Suspense>
  );
  const notice =
    page === 'rsvp' ? null : (
      <Suspense fallback={null}>
        <InviteNotice wedding={wedding} getView={getView} />
      </Suspense>
    );
  return (
    <InvitationPageBody
      wedding={wedding}
      guest={null}
      page={page}
      notice={notice}
      guestNameNode={guestNameNode}>
      {children({ wedding, getView, guestNameNode })}
    </InvitationPageBody>
  );
}
