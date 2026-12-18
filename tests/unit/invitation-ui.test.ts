import { expect, it } from 'vitest';
import { fontStylesheet } from '@/components/invitation/fonts';
import { copy } from '@/components/invitation/copy';
import { orderedSections } from '@/components/invitation/sections';

it('loads only known families and weights in stable order', () => {
  expect(
    fontStylesheet([
      'Pinyon Script',
      'Lato',
      'Lato',
      'Lora&text=guest',
      'Lato:wght@999',
    ]),
  ).toBe(
    'https://fonts.googleapis.com/css2?family=Lato:ital,wght@0,300;0,400;0,700;1,400&family=Pinyon+Script&display=swap',
  );
  expect(fontStylesheet(['constructor', 'Unknown'])).toBeNull();
});
it('provides complete Indonesian and English invitation copy', () => {
  expect(Object.keys(copy.id).sort()).toEqual(Object.keys(copy.en).sort());
  expect(copy.id.open).toBe('Buka Undangan');
  expect(copy.en.open).toBe('Open Invitation');
  for (const dictionary of Object.values(copy))
    expect(
      Object.values(dictionary).every((value) => value.trim().length),
    ).toBe(true);
});
it('follows couple order, skipping missing features and dedicated pages', () => {
  expect(
    orderedSections({
      wishes: { sort_order: 3 },
      faq: { sort_order: 1 },
      photo_gallery: { sort_order: 2 },
      video_embed: undefined,
    }),
  ).toEqual(['photo_gallery', 'wishes']);
});
