import { storage as weddingStorage } from '../storage';
import { getWedding } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/saas-page-header';
import { Stories } from '@/components/content/stories';
import { Sections } from '@/components/content/sections';
import { Features } from '@/components/content/features';

export default async function Content({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/content'>) {
  const { weddingId } = await params;
  const { role } = await getWedding(weddingId);
  const db = await createSupabaseServerClient();
  const { data: items } = await db
    .from('wedding_features')
    .select('*')
    .eq('wedding_id', weddingId)
    .order('sort_order')
    .throwOnError();
  const { urls } = await weddingStorage(weddingId);
  const { data } = await db
    .from('weddings')
    .select(
      'gallery_items,video_embed,gifts_config,partners,entourage,quote,love_story_items,hero_media_id,og_image_media_id,logo_media_id,logo_adapt_monochrome',
    )
    .eq('id', weddingId)
    .single()
    .throwOnError();
  const [{ data: questions }, { data: occasions }] = await Promise.all([
    db
      .from('faqs')
      .select('id,question,answer,category,occasion_id,sort_order,updated_at')
      .eq('wedding_id', weddingId)
      .order('sort_order')
      .order('id')
      .throwOnError(),
    db
      .from('occasions')
      .select('id,title,visibility')
      .eq('wedding_id', weddingId)
      .order('sort_order')
      .throwOnError(),
  ]);
  const media = { weddingId, urls };
  return (
    <section className="flex min-w-0 flex-col gap-5">
      <PageHeader
        title="Content & Layout"
        description="Save each section after editing. Logo changes take effect immediately, and detached images remain in your Media Library."
      />
      <Tabs defaultValue="stories">
        <TabsList aria-label="Content areas">
          <TabsTrigger value="stories">Hero &amp; Story</TabsTrigger>
          <TabsTrigger value="sections">Sections &amp; FAQ</TabsTrigger>
          <TabsTrigger value="modules">Modules &amp; Order</TabsTrigger>
        </TabsList>
        <TabsContent value="stories">
          <Stories
            data={data}
            media={media}
            storyTitle={
              items.some(
                (item) =>
                  item.feature_key === 'love_story' &&
                  item.billing_status === 'paid',
              )
                ? 'Love Story'
                : 'Love Story · Unpaid draft'
            }
          />
        </TabsContent>
        <TabsContent value="sections">
          <Sections
            data={data}
            media={media}
            questions={questions}
            occasions={occasions}
          />
        </TabsContent>
        <TabsContent value="modules">
          <Features media={media} items={items} owner={role === 'owner'} />
        </TabsContent>
      </Tabs>
    </section>
  );
}
