import { it, expect } from 'vitest';
import { fontFamilies } from '@/components/invitation/fonts';
import {
  buildExternalPrompt,
  semanticHookManifest,
} from '@/lib/designs/prompt';
import { starterCss } from '@/lib/designs/starter';
import { sanitizeDesign } from '@/lib/designs/sanitize';
import { validateExternalOutput } from '@/lib/designs/manual';
import { defaultTokens } from '@/lib/designs/tokens';
import { resolveThemeConfig } from '@/lib/designs/theme-config';
it('starts with complete, scoped styles and no repairs or remote assets', () => {
  const result = sanitizeDesign({ cssOverrides: starterCss });
  expect(result).toMatchObject({ ok: true, warnings: [] });
  if (!result.ok) throw Error(result.message);
  expect(result.sanitizedCss).toContain('.tw-invitation-root #tw-hero{');
  expect(result.sanitizedCss).not.toMatch(/https?:|url\(/i);
});
it('copies only structural context, validated tokens and styles for external AI', () => {
  const context = {
    locale: 'id',
    sections: ['tw-hero', '#tw-story', 'Darren'],
    occasionCount: 2,
    hasHeroPhoto: true,
    hasVideoCover: false,
    galleryPhotoCount: 4,
    partners: ['Darren', 'Lila'],
    guests: [{ name: 'Elin' }],
    photo: 'https://example.org/photo',
  };
  const prompt = buildExternalPrompt(context, {
    tokens: { '--tw-ink': '#123456' },
    googleFonts: ['Fraunces', 'Lila'],
    themeConfig: { hero: 'editorial-arch', motif: 'Darren' },
    sanitizedCss:
      '.tw-Darren{color:#fff}#tw-hero[data-page="Lila"]{padding:1px}/* Elin */#tw-hero{padding:4px;content:"Darren"}#tw-story{background:url(https://example.org/photo)}',
  });
  expect(prompt).not.toMatch(/Darren|Lila|Elin|example.org/);
  for (const key of [
    '"occasionCount":2',
    '"locale":"id"',
    '#tw-hero{padding:4px}',
    '#123456',
    '@container tw-page',
    'var(--tw-hero-photo)',
    '.tw-portal-root',
    '#tw-cash-fund',
    'Return one JSON object',
    '"hero":"editorial-arch"',
    '"googleFonts":["Fraunces","Plus Jakarta Sans","Pinyon Script"]',
    '"cssOverrides"',
    '"themeConfig"',
    '"tokens"',
    'tw-base → tw-variants → scoped overrides',
    'centered-frame',
    'minimal-rule',
    'hairline',
    'floating-pill',
    'batik-border',
    'expressive',
    ...fontFamilies,
    '10',
    '600',
    '128',
  ])
    expect(prompt).toContain(key);
});
it('keeps private identifiers in CSS calculations out of the external prompt', () => {
  const current = sanitizeDesign({
    cssOverrides:
      starterCss + '#tw-hero{padding:8px;margin:calc(env(Darren,4px))}',
  });
  if (!current.ok) throw Error(current.message);
  const prompt = buildExternalPrompt(
    {
      locale: 'en',
      sections: [],
      occasionCount: 1,
      hasHeroPhoto: false,
      hasVideoCover: false,
      galleryPhotoCount: 0,
    },
    current,
  );
  expect(prompt).not.toContain('Darren');
  expect(prompt).toContain('#tw-hero{padding:8px}');
});
it('shares a complete invitation hook vocabulary with the generation prompt', () => {
  for (const hook of [
    '.tw-invitation-root',
    '.tw-portal-root',
    '#tw-hero',
    '#tw-story',
    '#tw-countdown',
    '#tw-occasions',
    '#tw-gallery',
    '#tw-rsvp',
    '#tw-cash-fund',
    '#tw-wishes',
    '#tw-footer',
    '#tw-cover',
    '#tw-nav',
    '@container tw-page',
    'cqi',
    'clamp(minRem, ...cqi, maxRem)',
    'var(--tw-logo-url)',
  ])
    expect(semanticHookManifest).toContain(hook);
});

it('aligns responsive cqi typography prompt guidance with clamp() validator rules', () => {
  const prompt = buildExternalPrompt({
    locale: 'en',
    sections: ['tw-hero'],
    occasionCount: 1,
    hasHeroPhoto: false,
    hasVideoCover: false,
    galleryPhotoCount: 0,
  });
  expect(semanticHookManifest).toContain('clamp(minRem, ...cqi, maxRem)');
  expect(prompt).toContain('clamp(minRem, ...cqi, maxRem)');
});

it('keeps safe spacing under its original responsive conditions', () => {
  const prompt = buildExternalPrompt(
    {
      locale: 'en',
      sections: [],
      occasionCount: 1,
      hasHeroPhoto: false,
      hasVideoCover: false,
      galleryPhotoCount: 0,
    },
    {
      tokens: {},
      sanitizedCss:
        '#tw-hero{gap:10px}@media (max-width:640px){@container tw-page (width<500px){#tw-hero{padding:4px;gap:3px;content:"Darren"}}}.tw-story-card{margin:628125553333px;padding:9px}@media (width<628125553333px){#tw-hero{gap:3px}}@container Darren (width>100px){#tw-hero{padding:33px}}',
    },
  );
  expect(prompt).toContain(
    '#tw-hero{gap:10px}@media (max-width:640px){@container tw-page (width<500px){#tw-hero{padding:4px;gap:3px}}}',
  );
  expect(prompt).toContain('.tw-story-card{padding:9px}');
  expect(prompt).not.toMatch(/Darren|33px|628125553333/);
});

it('instructs external AI to keep attribute selector quotes valid in JSON', () => {
  const prompt = buildExternalPrompt({
    locale: 'en',
    sections: ['tw-hero'],
    occasionCount: 1,
    hasHeroPhoto: false,
    hasVideoCover: false,
    galleryPhotoCount: 0,
  });
  expect(prompt).toMatch(/single quotes|escape double quotes/i);
});

it('recovers unescaped CSS attribute selector quotes in pasted external AI JSON', () => {
  const current = {
    tokens: defaultTokens,
    themeConfig: resolveThemeConfig(undefined),
  };
  const cssWithAttr =
    starterCss +
    '.tw-invitation-root .tw-nav-link[aria-current="page"]{color:#111}' +
    '.tw-invitation-root .tw-toggle-btn[data-active="true"]{color:#222}';
  const raw =
    '{"themeConfig":{"hero":"editorial-arch"},"tokens":{"--tw-accent":"#4d5a42"},"googleFonts":["Cormorant Garamond","Plus Jakarta Sans","Pinyon Script"],"cssOverrides":"' +
    cssWithAttr.replace(/\n/g, ' ') +
    '"}';

  const result = validateExternalOutput(raw, current);
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(result.message);
  expect(result.sanitizedCss).toContain('[aria-current="page"]');
  expect(result.sanitizedCss).toContain('[data-active="true"]');

  expect(validateExternalOutput('{', current)).toMatchObject({
    ok: false,
    code: 'json',
  });
});
