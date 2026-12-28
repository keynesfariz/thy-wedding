import { expect, it } from 'vitest';
import { mediaReferences, patch } from '@/lib/content/patch';
import {
  homeOrder,
  partners,
  entourage,
  loveStory,
  quote,
  featureMetadata,
} from '@/lib/content/schema';
it('only accepts complete permutations between locked Home anchors', () => {
  const middle = [
    'countdown',
    'couple_intro',
    'entourage',
    'occasions',
    'love_story',
    'photo_gallery',
    'video_embed',
    'wishes',
  ];
  expect(homeOrder.parse(middle)).toEqual(middle);
  for (const invalid of ['hero', 'opening_cover', 'footer', 'faq', 'wishes'])
    expect(homeOrder.safeParse([invalid, ...middle.slice(1)]).success).toBe(
      false,
    );
  expect(homeOrder.safeParse(middle.slice(1)).success).toBe(false);
});
it('requires two named partners and validates optional portraits', () => {
  const person = { role_label: 'Partner', full_name: 'Rin', nickname: 'Rin' };
  expect(partners.safeParse([person, person]).success).toBe(true);
  expect(partners.safeParse([person]).success).toBe(false);
  expect(
    partners.safeParse([person, { ...person, photo_media_id: 'x' }]).success,
  ).toBe(false);
});
it('keeps distinct IDs and requires meaningful story, entourage and quote text', () => {
  const member = { id: crypto.randomUUID(), name: 'Al', role: 'Best man' };
  expect(entourage.parse([member])).toEqual([member]);
  expect(entourage.safeParse([member, member]).success).toBe(false);
  const milestone = {
    id: member.id,
    date_label: '2025',
    title: 'We met',
    story: 'A rainy morning',
  };
  expect(loveStory.parse([milestone])).toEqual([milestone]);
  expect(loveStory.safeParse([{ ...milestone, story: ' ' }]).success).toBe(
    false,
  );
  expect(quote.parse({ text: ' Yes ' })).toEqual({ text: 'Yes' });
  expect(quote.safeParse({ text: ' ' }).success).toBe(false);
});
it('limits presentation fields and rejects billing changes', () => {
  const metadata = {
    display_title: 'x'.repeat(120),
    subtitle: 'y'.repeat(280),
    nav_label: 'z'.repeat(40),
    sort_order: 1,
    show_banner: true,
    banner_media_id: null,
  };
  expect(featureMetadata.parse(metadata)).toEqual(metadata);
  for (const [field, value] of Object.entries(metadata).slice(0, 3))
    expect(
      featureMetadata.safeParse({ ...metadata, [field]: value + '!' }).success,
    ).toBe(false);
  expect(
    featureMetadata.safeParse({ ...metadata, billing_status: 'paid' }).success,
  ).toBe(false);
});
it('validates portraits and subpage banners in their respective media categories', () => {
  const id = crypto.randomUUID();
  expect(
    mediaReferences(
      patch.parse({
        entourage: [{ name: 'Sue', role: 'Friend', id, photo_media_id: id }],
      }),
    ),
  ).toEqual([['entourage', [id]]]);
  const metadata = {
    feature: 'faq',
    display_title: null,
    subtitle: null,
    show_banner: true,
    nav_label: null,
    banner_media_id: id,
  };
  expect(mediaReferences(patch.parse(metadata))).toEqual([
    ['page_banner', [id]],
  ]);
  expect(patch.safeParse({ ...metadata, feature: 'hero' }).success).toBe(false);
  expect(
    patch.safeParse({ ...metadata, enabled: true, billing_status: 'paid' })
      .success,
  ).toBe(false);
});

it('validates logo_media_id together with Cover & quote save', () => {
  const hero = crypto.randomUUID();
  const og = crypto.randomUUID();
  const logo = crypto.randomUUID();
  const parsed = patch.parse({
    quote: null,
    logo_adapt_monochrome: true,
    hero_media_id: hero,
    og_image_media_id: og,
    logo_media_id: logo,
  });
  expect(mediaReferences(parsed)).toEqual([
    ['hero', [hero]],
    ['og_image', [og]],
    ['logo', [logo]],
  ]);
  expect(
    mediaReferences(
      patch.parse({
        quote: null,
        logo_adapt_monochrome: false,
        hero_media_id: null,
        logo_media_id: null,
      }),
    ),
  ).toEqual([
    ['hero', [null]],
    ['og_image', [undefined]],
    ['logo', [null]],
  ]);
});
