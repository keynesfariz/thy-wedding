import { z } from 'zod';

export const HERO_VARIANTS = [
  'split',
  'full-bleed',
  'centered-frame',
  'editorial-arch',
] as const;
export const HEADER_VARIANTS = [
  'centered',
  'editorial-left',
  'minimal-rule',
] as const;
export const CARD_VARIANTS = [
  'elevated',
  'hairline',
  'tinted',
  'framed',
] as const;
export const NAV_VARIANTS = [
  'bar',
  'floating-pill',
  'minimal-transparent',
] as const;
export const MOTIF_VARIANTS = [
  'none',
  'double-rule',
  'arch-frame',
  'corner-ornament',
  'batik-border',
  'botanical-line',
] as const;
export const MOTION_VARIANTS = [
  'none',
  'subtle',
  'editorial',
  'expressive',
] as const;

const themeConfigSchema = z.strictObject({
  hero: z.enum(HERO_VARIANTS),
  header: z.enum(HEADER_VARIANTS),
  cards: z.enum(CARD_VARIANTS),
  nav: z.enum(NAV_VARIANTS),
  motif: z.enum(MOTIF_VARIANTS),
  motion: z.enum(MOTION_VARIANTS),
});

export const partialThemeConfigSchema = themeConfigSchema.partial();

export type ThemeConfig = z.infer<typeof themeConfigSchema>;

export const defaultThemeConfig: ThemeConfig = {
  hero: 'split',
  header: 'centered',
  cards: 'elevated',
  nav: 'bar',
  motif: 'none',
  motion: 'none',
};

function pickAxis<T extends readonly string[]>(
  allowed: T,
  value: unknown,
  fallback: T[number],
): T[number] {
  return typeof value === 'string' && allowed.includes(value)
    ? value
    : fallback;
}

export function resolveThemeConfig(input: unknown): ThemeConfig {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ...defaultThemeConfig };
  }
  const raw = input as Record<string, unknown>;
  return {
    hero: pickAxis(HERO_VARIANTS, raw.hero, defaultThemeConfig.hero),
    header: pickAxis(HEADER_VARIANTS, raw.header, defaultThemeConfig.header),
    cards: pickAxis(CARD_VARIANTS, raw.cards, defaultThemeConfig.cards),
    nav: pickAxis(NAV_VARIANTS, raw.nav, defaultThemeConfig.nav),
    motif: pickAxis(MOTIF_VARIANTS, raw.motif, defaultThemeConfig.motif),
    motion: pickAxis(MOTION_VARIANTS, raw.motion, defaultThemeConfig.motion),
  };
}

export function validateThemeConfig(
  input: unknown,
): { ok: true; value: ThemeConfig } | { ok: false; message: string } {
  const parsed = partialThemeConfigSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: 'Invalid structured theme settings.',
    };
  }
  return {
    ok: true,
    value: { ...defaultThemeConfig, ...parsed.data },
  };
}

type ThemeDataAttributes = {
  'data-tw-hero': ThemeConfig['hero'];
  'data-tw-header': ThemeConfig['header'];
  'data-tw-cards': ThemeConfig['cards'];
  'data-tw-nav': ThemeConfig['nav'];
  'data-tw-motif': ThemeConfig['motif'];
  'data-tw-motion': ThemeConfig['motion'];
};

export function themeDataAttributes(
  input?: Partial<ThemeConfig> | null,
): ThemeDataAttributes {
  const config = resolveThemeConfig(input);
  return {
    'data-tw-hero': config.hero,
    'data-tw-header': config.header,
    'data-tw-cards': config.cards,
    'data-tw-nav': config.nav,
    'data-tw-motif': config.motif,
    'data-tw-motion': config.motion,
  };
}

export function themeDataAttributeString(
  input?: Partial<ThemeConfig> | null,
): string {
  const attrs = themeDataAttributes(input);
  return Object.entries(attrs)
    .map(([key, value]) => `${key}="${value}"`)
    .join(' ');
}
