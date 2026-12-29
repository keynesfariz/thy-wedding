import { PageHeader } from '@/components/saas-page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import { getWedding } from '@/lib/auth/session';
import { toDesignCardProps } from '@/lib/designs/card';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import Link from 'next/link';
import { DesignCard, NewDesign } from './design-card';

export default async function Page({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/designs'>) {
  const { weddingId } = await params;
  const { wedding, role } = await getWedding(weddingId);
  const isOwner = role === 'owner';
  const db = await createSupabaseServerClient();
  const { data: designs } = await db
    .from('designs')
    .select(
      'id,name,tier,exclusive_billing_status,showcase_in_gallery,remix_count,current_version_id,versions:design_versions!design_versions_design_id_fkey(id,version_number)',
    )
    .eq('wedding_id', weddingId)
    .eq('kind', 'community')
    .order('created_at', { ascending: false })
    .throwOnError();

  const isFull = designs.length >= 10;

  return (
    <section className="flex flex-col gap-5">
      <PageHeader
        title="Designs"
        badge={
          <Badge variant="secondary" className="tabular-nums">
            {designs.length} / 10 Designs
          </Badge>
        }
        description={
          isFull
            ? 'You reached the 10-Design limit. Delete an unused Design to make room.'
            : undefined
        }
        actions={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <NewDesign weddingId={weddingId} full={isFull} />
            <Button
              variant="outline"
              className="w-full sm:w-auto"
              render={<Link href="/gallery" />}>
              Shared Gallery
            </Button>
          </div>
        }
      />
      {!designs.length && (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>No Designs yet</EmptyTitle>
            <EmptyDescription>
              Create a Design to get a starter version for 0 AI Credits. Only
              the published version is visible to Guests.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {designs.map((design) => (
          <DesignCard
            key={design.id}
            {...toDesignCardProps(design, wedding, isOwner)}
          />
        ))}
      </div>
    </section>
  );
}
