import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/saas-page-header';
import { HeroBrandingSection } from '@/components/content/stories';
import { HeroPresentationCard } from '@/components/content/features';
import { loadFeaturesContext } from '../content-loader';

const HERO_KEYS = ['opening_cover', 'hero', 'countdown', 'footer'] as const;

export default async function HeroBrandingPage({
  params,
}: {
  params: Promise<{ weddingId: string }>;
}) {
  const { weddingId } = await params;
  const { db, owner, media, items } = await loadFeaturesContext(
    weddingId,
    HERO_KEYS,
  );
  const { data } = await db
    .from('weddings')
    .select(
      'quote,hero_media_id,og_image_media_id,logo_media_id,logo_adapt_monochrome',
    )
    .eq('id', weddingId)
    .single()
    .throwOnError();

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <PageHeader
        title="Hero & Branding"
        description="Manage hero and sharing images, wedding logo, quote, opening cover, countdown presentation, and footer."
      />
      <Tabs defaultValue="branding">
        <TabsList variant="line" aria-label="Hero & Branding">
          <TabsTrigger value="branding">Branding &amp; Quote</TabsTrigger>
          <TabsTrigger value="sections">Sections &amp; Copy</TabsTrigger>
        </TabsList>
        <TabsContent value="branding" keepMounted>
          <HeroBrandingSection data={data} media={media} />
        </TabsContent>
        <TabsContent value="sections">
          <HeroPresentationCard items={items} media={media} owner={owner} />
        </TabsContent>
      </Tabs>
    </section>
  );
}
