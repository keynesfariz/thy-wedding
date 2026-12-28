import { FeatureDisplaySettings } from '@/components/content/feature-display-settings';
import { FeatureHeader } from '@/components/content/feature-header';
import { PhotoGallerySection } from '@/components/content/sections';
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
      <FeatureHeader
        weddingId={weddingId}
        title="Photo Gallery"
        description="Upload, caption, and reorder photos shown on your invitation."
        feature={feature}
        owner={owner}
      />
      <PhotoGallerySection galleryItems={data.gallery_items} media={media} />
      <FeatureDisplaySettings item={feature} media={media} />
    </section>
  );
}
