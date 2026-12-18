import { accessible } from './availability';
import { cacheLife, cacheTag } from 'next/cache';
import { cacheTags } from '@/lib/cache/tags';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { validSlug } from '@/lib/wedding/slug';
import { photoIds } from '@/lib/events/schema';
import * as content from '@/lib/content/schema';
import { video } from '@/lib/content/video';
import { visibleDetails, eventPhotos, mediaUrls } from './details';
import type { WeddingInvitationViewModel as Wedding } from './model';
import type { Tables } from '@/lib/supabase/database.types';

function home(
  row: Pick<
    Tables<'weddings'>,
    | 'partners'
    | 'entourage'
    | 'love_story_items'
    | 'gallery_items'
    | 'quote'
    | 'video_embed'
    | 'gifts_config'
  >,
  features: Wedding['features'],
) {
  return {
    partners: content.partners.catch([]).parse(row.partners),
    entourage: content.entourage
      .catch([])
      .parse(features.entourage && row.entourage),
    love_story_items: content.loveStory
      .catch([])
      .parse(features.love_story && row.love_story_items),
    gallery_items: content.gallery
      .catch([])
      .parse(features.photo_gallery && row.gallery_items),
    quote: content.quote.catch(null).parse(row.quote),
    video_embed: video
      .catch(null)
      .parse(features.video_embed && row.video_embed),
    gifts_config: content.gifts
      .catch({ accounts: [], wishlist_items: [] })
      .parse(features.cash_fund_registry && row.gifts_config),
  };
}

function referenced(w: Omit<Wedding, 'media'>) {
  return [
    w.hero_media_id,
    w.logo_media_id,
    w.og_image_media_id,
    w.gifts_config.qris_media_id,
    ...Object.values(w.features).map((f) =>
      f?.show_banner ? f.banner_media_id : null,
    ),
    ...w.gallery_items.map((i) => i.media_id),
    ...[
      ...(w.features.couple_intro ? w.partners : []),
      ...w.entourage,
      ...w.love_story_items,
      ...w.gifts_config.wishlist_items,
    ].map((i) => i.photo_media_id),
    ...photoIds(w.default_dress_code),
    ...eventPhotos(w.occasions),
  ];
}

export async function getPublishedWeddingBySlug(
  slug: string,
): Promise<Wedding | null> {
  'use cache: remote';
  if (!validSlug(slug)) return null;
  cacheTag(cacheTags.weddingSlug(slug));
  const { data } = await createSupabaseAdminClient()
    .from('weddings')
    .select(
      `
id,slug,locale,default_timezone,hero_media_id,logo_media_id,og_image_media_id,opening_cover_enabled,logo_adapt_monochrome,primary_countdown_occasion_id,default_dress_code,occasion_labels,rsvp_deadline,published_design_version_id,
partners,entourage,love_story_items,gallery_items,quote,video_embed,gifts_config,
design_versions!weddings_published_design_version_id_fkey(google_fonts_json),
wedding_features(feature_key,display_title,subtitle,nav_label,sort_order,show_banner,banner_media_id,is_paid_feature,billing_status)
`,
    )
    .eq('slug', slug)
    .eq('status', 'published')
    .eq('wedding_features.enabled', true)
    .maybeSingle()
    .throwOnError();
  if (!data?.published_design_version_id) {
    cacheLife('minutes');
    return null;
  }
  cacheTag(cacheTags.wedding(data.id));
  cacheLife('days');
  const { design_versions, wedding_features, ...row } = data;
  const fonts = design_versions?.google_fonts_json;
  const features: Wedding['features'] = {};
  for (const {
    is_paid_feature,
    billing_status,
    ...feature
  } of wedding_features) {
    if (accessible({ is_paid_feature, billing_status }))
      features[feature.feature_key] = feature;
  }
  const details = await visibleDetails(row.id, !!features.faq);
  const pin = row.primary_countdown_occasion_id;
  const wedding: Omit<Wedding, 'media'> = {
    ...row,
    ...home(row, features),
    ...details,
    features,
    primary_countdown_occasion_id: details.occasions.some((o) => o.id === pin)
      ? pin
      : null,
    published_design_version_id: data.published_design_version_id,
    locale: row.locale === 'en' ? 'en' : 'id',
    fonts: Array.isArray(fonts)
      ? fonts.filter((f): f is string => typeof f === 'string')
      : [],
  };
  return { ...wedding, media: await mediaUrls(row.id, referenced(wedding)) };
}

export async function getApprovedWishes(weddingId: string) {
  'use cache: remote';
  cacheTag(cacheTags.weddingWishes(weddingId));
  cacheLife('hours');
  const { data } = await createSupabaseAdminClient()
    .from('wishes')
    .select('id,author_name,message,couple_reply')
    .eq('wedding_id', weddingId)
    .eq('moderation_status', 'approved')
    .order('created_at', { ascending: false })
    .throwOnError();
  return data;
}
