import { storage as weddingStorage } from '../storage';
import { getWedding } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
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
  const { assets } = await weddingStorage(weddingId);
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
      .select('id,question,answer,category,occasion_id,sort_order')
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
  const storage = db.storage.from('wedding-media');
  const media = {
    weddingId,
    urls: Object.fromEntries(
      assets
        .filter((asset) => asset.bucket_id === 'wedding-media')
        .map((asset) => [
          asset.id,
          storage.getPublicUrl(asset.storage_path).data.publicUrl,
        ]),
    ),
  };
  return (
    <section className="flex min-w-0 flex-col gap-6">
      <h1 className="font-heading text-3xl">Content &amp; Layout</h1>
      <p>
        Save each section after editing. Logo uploads and image deletions take
        effect immediately.
      </p>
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
      <Sections
        data={data}
        media={media}
        questions={questions}
        occasions={occasions}
      />
      <Features media={media} items={items} owner={role === 'owner'} />
    </section>
  );
}
