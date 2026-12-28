import { PageHeader } from '@/components/saas-page-header';
import { PhotoGallerySection } from '@/components/content/sections';
import { FeatureSettingsCard } from '@/components/content/features';
import { loadFeatureContext } from '../content-loader';

export default async function PhotoGalleryPage({
  params,
}: {
  params: Promise<{ weddingId: string }>;
}) {
  const { weddingId } = await params;
  const { db, owner, media, feature } = await loadFeatureContext(
    weddingId,
    'photo_gallery',
  );
  const { data } = await db
    .from('weddings')
    .select('gallery_items')
    .eq('id', weddingId)
    .single()
    .throwOnError();

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <PageHeader
        title="Photo Gallery"
        description="Upload, caption, and reorder photos shown on your invitation."
      />
      <PhotoGallerySection galleryItems={data.gallery_items} media={media} />
      <FeatureSettingsCard item={feature} media={media} owner={owner} />
    </section>
  );
}
