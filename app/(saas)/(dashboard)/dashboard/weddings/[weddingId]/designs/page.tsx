import Link from 'next/link';
import { getWedding } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/saas-page-header';
import {
  Empty,
  EmptyHeader,
  EmptyDescription,
  EmptyTitle,
} from '@/components/ui/empty';
import { DesignCard, NewDesign } from './design-card';

function formatWorkingLabel(
  versions: { id: string; version_number: number }[],
  currentVersionId: string | null,
) {
  const version = versions.find((v) => v.id === currentVersionId);
  return version ? `Working v${version.version_number}` : 'No working version';
}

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
      'id,name,tier,exclusive_billing_status,showcase_in_gallery,remix_count,current_version_id,weddings!designs_wedding_id_fkey(status,published_design_version_id),versions:design_versions!design_versions_design_id_fkey(id,version_number)',
    )
    .eq('wedding_id', weddingId)
    .eq('kind', 'community')
    .order('created_at', { ascending: false })
    .throwOnError();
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
          designs.length >= 10
            ? 'Delete a draft to make room for another Design.'
            : 'Start with a free Design and customize it in the AI Design Canvas.'
        }
        actions={
          <>
            <NewDesign weddingId={weddingId} full={designs.length >= 10} />
            <Button variant="outline" render={<Link href="/gallery" />}>
              Browse Shared Gallery
            </Button>
          </>
        }
      />
      {!designs.length && (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>No Designs yet</EmptyTitle>
            <EmptyDescription>
              Creating a Design adds a starter version for 0 AI Credits. Only
              the version you publish is visible to Guests.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      <div className="grid gap-3 xl:grid-cols-2">
        {designs.map((design) => {
          const publishedVersion = design.versions.find(
            (v) => v.id === wedding.published_design_version_id,
          )?.version_number;
          return (
            <DesignCard
              key={design.id}
              weddingId={weddingId}
              id={design.id}
              name={design.name}
              working={formatWorkingLabel(
                design.versions,
                design.current_version_id,
              )}
              published={publishedVersion}
              isLivePublished={
                wedding.status === 'published' && Boolean(publishedVersion)
              }
              isOwner={isOwner}
              tier={design.tier === 'exclusive' ? 'exclusive' : 'open'}
              exclusiveBillingStatus={design.exclusive_billing_status}
              showcaseInGallery={design.showcase_in_gallery}
              remixCount={design.remix_count}
            />
          );
        })}
      </div>
    </section>
  );
}
