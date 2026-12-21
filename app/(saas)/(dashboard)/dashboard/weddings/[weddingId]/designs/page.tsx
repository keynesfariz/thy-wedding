import Link from 'next/link';
import { getWedding } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyHeader,
  EmptyDescription,
  EmptyTitle,
} from '@/components/ui/empty';
import { DesignCard, NewDesign } from './design-card';

export default async function Page({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/designs'>) {
  const { weddingId } = await params;
  await getWedding(weddingId);
  const db = await createSupabaseServerClient();
  const { data: designs } = await db
    .from('designs')
    .select(
      'id,name,current_version_id,weddings!designs_wedding_id_fkey(published_design_version_id),versions:design_versions!design_versions_design_id_fkey(id,version_number)',
    )
    .eq('wedding_id', weddingId)
    .eq('kind', 'community')
    .order('created_at', { ascending: false })
    .throwOnError();
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-3xl">Designs</h1>
          <Badge variant="secondary">{designs.length} / 10 Designs</Badge>
        </div>
        <p className="text-muted-foreground text-sm">
          {designs.length >= 10
            ? 'Delete a draft to make room for another Design.'
            : 'Start with a free Design and customize it in the AI Design Canvas.'}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <NewDesign weddingId={weddingId} full={designs.length >= 10} />
        <Button variant="outline" render={<Link href="/gallery" />}>
          Browse Shared Gallery
        </Button>
      </div>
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
      <div className="grid gap-4 xl:grid-cols-2">
        {designs.map((design) => {
          const version = design.versions.find(
            (v) => v.id === design.current_version_id,
          );
          return (
            <DesignCard
              key={design.id}
              weddingId={weddingId}
              id={design.id}
              name={design.name}
              working={
                version
                  ? 'Working v' + version.version_number
                  : 'No working version'
              }
              published={
                design.versions.find(
                  (v) => v.id === design.weddings?.published_design_version_id,
                )?.version_number
              }
            />
          );
        })}
      </div>
    </section>
  );
}
