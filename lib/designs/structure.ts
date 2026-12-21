import { createSupabaseServerClient } from '@/lib/supabase/server';

const hooks = new Map(
  Object.entries({
    opening_cover: 'cover',
    couple_intro: 'couple',
    love_story: 'story',
    photo_gallery: 'gallery',
    video_embed: 'video',
    smart_rsvp: 'rsvp',
    cash_fund_registry: 'cash-fund',
  }),
);
export async function loadDesignStructure(weddingId: string | null) {
  if (!weddingId)
    return {
      locale: 'en',
      sections: [
        'tw-hero',
        'tw-story',
        'tw-occasions',
        'tw-gallery',
        'tw-rsvp',
        'tw-footer',
      ],
      occasionCount: 2,
      hasHeroPhoto: true,
      hasVideoCover: false,
      galleryPhotoCount: 3,
    };
  const client = await createSupabaseServerClient();
  const [{ data: wedding }, { data: features }, { count }] = await Promise.all([
    client
      .from('weddings')
      .select('locale,hero_media_id,video_embed,gallery_items')
      .eq('id', weddingId)
      .single()
      .throwOnError(),
    client
      .from('wedding_features')
      .select('feature_key')
      .eq('wedding_id', weddingId)
      .eq('enabled', true)
      .order('sort_order')
      .throwOnError(),
    client
      .from('occasions')
      .select('id', { count: 'exact', head: true })
      .eq('wedding_id', weddingId)
      .throwOnError(),
  ]);
  return {
    locale: wedding.locale,
    sections: features.map(
      ({ feature_key: key }) => 'tw-' + (hooks.get(key) ?? key),
    ),
    occasionCount: count ?? 0,
    hasHeroPhoto: !!wedding.hero_media_id,
    hasVideoCover: !!wedding.video_embed,
    galleryPhotoCount: Array.isArray(wedding.gallery_items)
      ? wedding.gallery_items.length
      : 0,
  };
}
