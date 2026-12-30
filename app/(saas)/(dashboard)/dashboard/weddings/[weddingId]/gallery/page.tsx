import {
  PhotoGalleryPrototype,
  type PrototypeGalleryItem,
} from '@/components/content/gallery-prototype';
import { gallery } from '@/lib/content/schema';
import { loadFeatureContext } from '../content-loader';

export default async function PhotoGalleryPage({
  params,
}: {
  params: Promise<{ weddingId: string }>;
}) {
  const { weddingId } = await params;
  const { db, media } = await loadFeatureContext(weddingId, 'photo_gallery');
  const { data } = await db
    .from('weddings')
    .select('gallery_items')
    .eq('id', weddingId)
    .single()
    .throwOnError();

  const parsed = gallery.safeParse(data.gallery_items);
  const initialItems: PrototypeGalleryItem[] = parsed.success
    ? parsed.data
        .map((item) => ({
          id: item.id,
          mediaId: item.media_id,
          url: media.urls[item.media_id] ?? '',
          caption: item.caption ?? '',
        }))
        .filter((item) => item.url.length > 0)
    : [];

  return <PhotoGalleryPrototype initialItems={initialItems} media={media} />;
}
