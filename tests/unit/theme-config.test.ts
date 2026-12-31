import { describe, expect, it } from 'vitest';
import {
  CARD_VARIANTS,
  HEADER_VARIANTS,
  HERO_VARIANTS,
  MOTIF_VARIANTS,
  MOTION_VARIANTS,
  NAV_VARIANTS,
  defaultThemeConfig,
  partialThemeConfigSchema,
  resolveThemeConfig,
  themeDataAttributeString,
  themeDataAttributes,
} from '@/lib/designs/theme-config';

describe('theme-config', () => {
  it('exposes the six ADR 0004 enum axes and canonical defaults', () => {
    expect(HERO_VARIANTS).toEqual([
      'split',
      'full-bleed',
      'centered-frame',
      'editorial-arch',
    ]);
    expect(HEADER_VARIANTS).toEqual([
      'centered',
      'editorial-left',
      'minimal-rule',
    ]);
    expect(CARD_VARIANTS).toEqual(['elevated', 'hairline', 'tinted', 'framed']);
    expect(NAV_VARIANTS).toEqual([
      'bar',
      'floating-pill',
      'minimal-transparent',
    ]);
    expect(MOTIF_VARIANTS).toEqual([
      'none',
      'double-rule',
      'arch-frame',
      'corner-ornament',
      'batik-border',
      'botanical-line',
    ]);
    expect(MOTION_VARIANTS).toEqual([
      'none',
      'subtle',
      'editorial',
      'expressive',
      'dramatic',
    ]);
    expect(defaultThemeConfig).toEqual({
      hero: 'split',
      header: 'centered',
      cards: 'elevated',
      nav: 'bar',
      motif: 'none',
      motion: 'none',
    });
  });

  it('resolves empty, null, undefined, and partial theme configs to canonical defaults', () => {
    expect(resolveThemeConfig({})).toEqual(defaultThemeConfig);
    expect(resolveThemeConfig(null)).toEqual(defaultThemeConfig);
    expect(resolveThemeConfig(undefined)).toEqual(defaultThemeConfig);
    expect(
      resolveThemeConfig({
        hero: 'editorial-arch',
        motif: 'batik-border',
      }),
    ).toEqual({
      hero: 'editorial-arch',
      header: 'centered',
      cards: 'elevated',
      nav: 'bar',
      motif: 'batik-border',
      motion: 'none',
    });
  });

  it('falls back safely per-axis on invalid persisted values during read resolution', () => {
    expect(
      resolveThemeConfig({
        hero: 'editorial-arch',
        header: 'not-a-header',
        cards: 42,
        unknown: 'ignored',
      }),
    ).toEqual({
      ...defaultThemeConfig,
      hero: 'editorial-arch',
    });
  });

  it('strictly validates write payloads and rejects invalid enum values or unknown keys', () => {
    expect(partialThemeConfigSchema.safeParse({})).toEqual({
      success: true,
      data: {},
    });
    expect(
      partialThemeConfigSchema.safeParse({
        hero: 'full-bleed',
        header: 'editorial-left',
        cards: 'framed',
        nav: 'floating-pill',
        motif: 'botanical-line',
        motion: 'editorial',
      }),
    ).toEqual({
      success: true,
      data: {
        hero: 'full-bleed',
        header: 'editorial-left',
        cards: 'framed',
        nav: 'floating-pill',
        motif: 'botanical-line',
        motion: 'editorial',
      },
    });
    expect(
      partialThemeConfigSchema.safeParse({ hero: 'invalid-hero' }).success,
    ).toBe(false);
    expect(partialThemeConfigSchema.safeParse({ extra: 'split' }).success).toBe(
      false,
    );
    expect(partialThemeConfigSchema.safeParse('not-an-object').success).toBe(
      false,
    );
  });

  it('serializes all six data-tw-* attributes for React and raw HTML roots', () => {
    const config = {
      hero: 'centered-frame' as const,
      header: 'minimal-rule' as const,
      cards: 'tinted' as const,
      nav: 'minimal-transparent' as const,
      motif: 'corner-ornament' as const,
      motion: 'expressive' as const,
    };
    expect(themeDataAttributes(config)).toEqual({
      'data-tw-hero': 'centered-frame',
      'data-tw-header': 'minimal-rule',
      'data-tw-cards': 'tinted',
      'data-tw-nav': 'minimal-transparent',
      'data-tw-motif': 'corner-ornament',
      'data-tw-motion': 'expressive',
    });
    expect(themeDataAttributes(undefined)).toEqual({
      'data-tw-hero': 'split',
      'data-tw-header': 'centered',
      'data-tw-cards': 'elevated',
      'data-tw-nav': 'bar',
      'data-tw-motif': 'none',
      'data-tw-motion': 'none',
    });
    expect(themeDataAttributeString(config)).toBe(
      'data-tw-hero="centered-frame" data-tw-header="minimal-rule" data-tw-cards="tinted" data-tw-nav="minimal-transparent" data-tw-motif="corner-ornament" data-tw-motion="expressive"',
    );
  });
});
