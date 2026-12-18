import { z } from 'zod';
const middle = z.enum([
  'couple_intro',
  'entourage',
  'countdown',
  'occasions',
  'love_story',
  'photo_gallery',
  'video_embed',
  'wishes',
]);
export const homeOrder = z
  .array(middle)
  .length(middle.options.length)
  .refine((keys) => new Set(keys).size === keys.length);
const required = z.string().trim().min(1);
const optional = z.string().trim().nullish();
const photo_media_id = z.uuid().nullish();
export const partners = z
  .array(
    z.strictObject({
      role_label: required,
      full_name: required,
      nickname: required,
      photo_media_id,
      social_handle: optional,
      parent_attribution: optional,
    }),
  )
  .length(2);
function distinct(rows: { id: string }[]) {
  return new Set(rows.map((row) => row.id)).size === rows.length;
}
const portrait = { id: z.uuid(), photo_media_id };
export const entourage = z
  .array(z.strictObject({ ...portrait, name: required, role: required }))
  .refine(distinct);
export const loveStory = z
  .array(
    z.strictObject({
      ...portrait,
      date_label: required,
      title: required,
      story: required,
    }),
  )
  .refine(distinct);
export const quote = z
  .strictObject({ text: required, attribution: optional })
  .nullable();
export const featureMetadata = z.strictObject({
  display_title: z.string().trim().max(120).nullable(),
  subtitle: z.string().trim().max(280).nullable(),
  nav_label: z.string().trim().max(40).nullable(),
  sort_order: z.int().min(0).max(32767),
  show_banner: z.boolean(),
  banner_media_id: z.uuid().nullable(),
});
