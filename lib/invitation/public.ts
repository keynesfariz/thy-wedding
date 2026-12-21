import { cacheLife, cacheTag } from 'next/cache';
import { cacheTags } from '@/lib/cache/tags';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { validSlug } from '@/lib/wedding/slug';
import { photoIds } from '@/lib/events/schema';
import * as content from '@/lib/content/schema';
import { video } from '@/lib/content/video';
import { WISH_PAGE_SIZE, encodeWishCursor } from '@/lib/wishes/guest';
import { visibleDetails, eventPhotos, mediaUrls } from './details';
import type { WeddingInvitationViewModel as Wedding, Wish } from './model';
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
): Promise<(Wedding & { published_design_version_id: string }) | null> {
  'use cache: remote';
  if (!validSlug(slug)) return null;
  cacheTag(cacheTags.weddingSlug(slug));
  const { data: record } = await createSupabaseAdminClient()
    .rpc('invitation_public', { p_slug: slug })
    .throwOnError();
  const data = record as
    | (Pick<
        Tables<'weddings'>,
        keyof Omit<
          Wedding,
          | 'features'
          | 'occasions'
          | 'faqs'
          | 'fonts'
          | 'media'
          | 'primary_countdown_occasion_id'
        >
      > & {
        google_fonts_json: unknown;
        wedding_features: NonNullable<Wedding['features'][string]>[];
      })
    | null;
  if (!data?.published_design_version_id) {
    cacheLife('minutes');
    return null;
  }
  cacheTag(cacheTags.wedding(data.id));
  cacheLife('days');
  const { google_fonts_json: fonts, wedding_features, ...row } = data;
  const features = Object.fromEntries(
    wedding_features.map((feature) => [feature.feature_key, feature]),
  );
  const details = await visibleDetails(row.id);
  if (!details) return null;
  const { occasions, faqs, primary_countdown_occasion_id } = details;
  const wedding = {
    ...row,
    ...home(row, features),
    features,
    occasions,
    faqs,
    primary_countdown_occasion_id,
    published_design_version_id: data.published_design_version_id,
    locale: row.locale === 'en' ? 'en' : 'id',
    fonts: Array.isArray(fonts)
      ? fonts.filter((f): f is string => typeof f === 'string')
      : [],
  } satisfies Omit<Wedding, 'media'>;
  return {
    ...wedding,
    media: await mediaUrls(row.id, referenced(wedding)),
  };
}

export async function getApprovedWishes(weddingId: string): Promise<{
  items: Wish[];
  nextCursor: string | null;
}> {
  'use cache: remote';
  cacheTag(cacheTags.weddingWishes(weddingId));
  cacheLife('hours');
  const { data } = await createSupabaseAdminClient()
    .rpc('invitation_wishes', {
      p_id: weddingId,
      p_limit: WISH_PAGE_SIZE + 1,
    })
    .throwOnError();
  const rows = data ?? [];
  const hasMore = rows.length > WISH_PAGE_SIZE;
  const items = hasMore ? rows.slice(0, WISH_PAGE_SIZE) : rows;
  const last = items[items.length - 1];
  return {
    items,
    nextCursor:
      hasMore && last ? encodeWishCursor(last.created_at, last.id) : null,
  };
}
