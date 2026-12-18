import { z } from 'zod';
import {
  partners,
  entourage,
  quote,
  loveStory,
  homeOrder,
  featureMetadata,
} from './schema';
const featureFields = featureMetadata
  .pick({ display_title: true, subtitle: true })
  .extend({ feature: z.string() });
const pageFields = featureFields.extend({
  nav_label: featureMetadata.shape.nav_label,
});
const bannerFields = pageFields.extend(
  featureMetadata.pick({ banner_media_id: true, show_banner: true }).shape,
);
export const patch = z.union([
  z.strictObject({ order: homeOrder }),
  z.strictObject({
    feature: z.string().refine((key) => key !== 'opening_cover'),
    enabled: z.boolean(),
  }),
  z
    .strictObject({ feature: z.literal('opening_cover'), enabled: z.boolean() })
    .transform(({ enabled }) => ({ opening_cover_enabled: enabled })),
  featureFields,
  pageFields.extend({ feature: z.literal('hero') }),
  bannerFields.extend({
    feature: z.enum(['occasions', 'smart_rsvp', 'cash_fund_registry', 'faq']),
  }),
  z.strictObject({ partners }),
  z.strictObject({ entourage }),
  z.strictObject({ love_story_items: loveStory }),
  z.strictObject({
    quote,
    logo_adapt_monochrome: z.boolean(),
    hero_media_id: z.uuid().nullable(),
    og_image_media_id: z.uuid().nullable(),
  }),
]);

type Reference = [string, (string | null | undefined)[]];
export function mediaReferences(fields: z.infer<typeof patch>): Reference[] {
  if ('hero_media_id' in fields)
    return [
      ['hero', [fields.hero_media_id]],
      ['og_image', [fields.og_image_media_id]],
    ];
  if ('banner_media_id' in fields)
    return [['page_banner', [fields.banner_media_id]]];
  if ('partners' in fields)
    return [['partner', fields.partners.map((row) => row.photo_media_id)]];
  if ('entourage' in fields)
    return [['entourage', fields.entourage.map((row) => row.photo_media_id)]];
  if ('love_story_items' in fields)
    return [
      ['love_story', fields.love_story_items.map((row) => row.photo_media_id)],
    ];
  return [];
}
