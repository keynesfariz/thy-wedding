import { io } from 'next/cache';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { InvitationShell } from '@/components/invitation/shell';
import { personalize } from '@/lib/invitation/guest';
import { requireWedding } from './metadata';
import { pageFeature } from '@/lib/invitation/pages';
import type {
  Page,
  InvitationView as View,
  WeddingInvitationViewModel,
} from '@/lib/invitation/model';

type Route = PageProps<'/wedding/[slug]'> & {
  page: Page;
  children: (view: View) => ReactNode;
};

async function Personalized({
  wedding,
  searchParams,
  render,
}: {
  wedding: WeddingInvitationViewModel;
  searchParams: Route['searchParams'];
  render: Route['children'];
}) {
  await io();
  const view = await personalize(wedding, await searchParams, headers);
  return render(view ?? { wedding, guest: null });
}

export async function Invitation({
  params,
  searchParams,
  page,
  children,
}: Route) {
  const wedding = await requireWedding(params);
  if (page !== 'home' && !wedding.features[pageFeature[page]]) notFound();
  const render = (view: View) => (
    <InvitationShell
      stylesheet={`/api/designs/${wedding.published_design_version_id}/style.css`}
      {...view}
      page={page}>
      {children(view)}
    </InvitationShell>
  );
  return (
    <Suspense fallback={render({ wedding, guest: null })}>
      <Personalized
        wedding={wedding}
        searchParams={searchParams}
        render={render}
      />
    </Suspense>
  );
}
