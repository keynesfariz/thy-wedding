import { Suspense, type ReactNode } from 'react';
import { InvitationLayoutShell } from '@/components/invitation/shell';
import { requireWedding } from './metadata';

async function WeddingLayoutContent({
  params,
  children,
}: {
  params: Promise<{ slug: string }>;
  children: ReactNode;
}) {
  const wedding = await requireWedding(params);
  return (
    <InvitationLayoutShell
      wedding={wedding}
      stylesheet={`/api/designs/${wedding.published_design_version_id}/style.css`}>
      {children}
    </InvitationLayoutShell>
  );
}

export default function PublicWeddingLayout({
  params,
  children,
}: LayoutProps<'/wedding/[slug]'>) {
  return (
    <Suspense fallback={<main aria-busy="true" />}>
      <WeddingLayoutContent params={params}>{children}</WeddingLayoutContent>
    </Suspense>
  );
}

export { generateStaticParams } from './metadata';
