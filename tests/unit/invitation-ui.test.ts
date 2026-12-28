import { expect, it } from 'vitest';
import { fontFamilies, fontStylesheet } from '@/components/invitation/fonts';
import { copy } from '@/components/invitation/copy';
import { orderedSections } from '@/components/invitation/sections';
import { sanitizeDesign } from '@/lib/designs/sanitize';
import { starterCss } from '@/lib/designs/starter';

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

it('curates 30 to 40 Google Fonts across editorial serif, sans, script, and mono families', () => {
  expect(fontFamilies.length).toBeGreaterThanOrEqual(30);
  expect(fontFamilies.length).toBeLessThanOrEqual(40);
  for (const family of [
    'Cormorant Garamond',
    'Fraunces',
    'Instrument Serif',
    'Plus Jakarta Sans',
    'Manrope',
    'Pinyon Script',
    'Great Vibes',
    'IBM Plex Mono',
  ]) {
    expect(fontFamilies).toContain(family);
  }
  for (const family of fontFamilies) {
    const url = fontStylesheet([family]);
    expect(url).toMatch(
      /^https:\/\/fonts\.googleapis\.com\/css2\?family=[A-Za-z0-9+]+(?::[a-z,]+@[0-9,;]+)?&display=swap$/,
    );
  }
  const sanitized = sanitizeDesign({
    tokens: {
      '--tw-font-display': 'Fraunces',
      '--tw-font-body': 'Manrope',
      '--tw-font-script': 'Great Vibes',
    },
    cssOverrides: starterCss,
  });
  expect(sanitized.ok).toBe(true);
  if (!sanitized.ok) throw new Error(sanitized.message);
  expect(sanitized.googleFonts).toEqual(['Fraunces', 'Manrope', 'Great Vibes']);
  expect(sanitized.warnings).toHaveLength(0);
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
