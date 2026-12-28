import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PreviewInvitation } from '@/components/invitation/preview-invitation';
import type { Page } from '@/lib/invitation/model';
import { demoWedding } from './demo';
import { sanitizeDesign } from './sanitize';
import { resolveThemeConfig, type ThemeConfig } from './theme-config';
import { compileTokens, type Warning } from './tokens';

export const EVAL_PAGES: readonly Page[] = [
  'home',
  'events',
  'rsvp',
  'gifts',
  'faq',
] as const;

export type EvalViewport = {
  name: 'desktop' | 'mobile';
  width: number;
  height: number;
};

export const EVAL_VIEWPORTS: readonly EvalViewport[] = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'mobile', width: 390, height: 844 },
] as const;

export type EvalFixture = {
  id: string;
  label: string;
  locale: 'en' | 'id';
  tokens?: Record<string, string>;
  googleFonts?: string[];
  themeConfig?: Partial<ThemeConfig>;
  cssOverrides?: string;
  rawProbeCss?: string;
};

type BrokenProbeFixture = EvalFixture & {
  expectedFailure: 'contrast' | 'overflow' | 'visual';
  targetPage: Exclude<Page, 'home'>;
};

const BASE_SAFE_TEN_RULES = `
#tw-hero { padding-block: 3.5rem; }
.tw-hero-names { letter-spacing: 0.04em; }
.tw-hero-date { letter-spacing: 0.08em; }
.tw-section-title { letter-spacing: 0.02em; }
.tw-card { border-width: 1px; }
.tw-nav { border-bottom: 1px solid var(--tw-border); }
.tw-footer { border-top: 1px solid var(--tw-border); }
.tw-rsvp-form { border-radius: var(--tw-radius); }
.tw-gift-card { border-radius: var(--tw-radius); }
.tw-faq-item { border-bottom: 1px solid var(--tw-border); }
`;

const EDITORIAL_COMPOSITION_RULES = `
#tw-hero { padding-block: 4.5rem; border-bottom: 2px solid var(--tw-border); }
.tw-hero-names { font-size: clamp(2.5rem, 6vw, 4.5rem); letter-spacing: 0.06em; }
.tw-hero-date { text-transform: uppercase; letter-spacing: 0.14em; }
.tw-section-title { text-transform: uppercase; letter-spacing: 0.08em; }
.tw-section-rule { width: 4rem; height: 2px; }
.tw-card { border: 2px solid var(--tw-border); box-shadow: none; }
.tw-nav { border-bottom: 2px solid var(--tw-border); }
.tw-footer { border-top: 2px solid var(--tw-border); padding-block: 3rem; }
.tw-rsvp-form { border: 2px solid var(--tw-border); }
.tw-gift-card { border: 2px solid var(--tw-border); }
.tw-faq-item { padding-block: 1.25rem; }
`;

export const offlineEvalFixtures: readonly EvalFixture[] = [
  {
    id: 'default',
    label: 'Default tokens with zero custom overrides',
    locale: 'en',
  },
  {
    id: 'legacy',
    label: 'Legacy minimal Design Version without overrides',
    locale: 'en',
    tokens: {
      '--tw-bg': '#faf7f1',
      '--tw-surface': '#ffffff',
      '--tw-ink': '#292820',
      '--tw-ink-muted': '#5c5549',
      '--tw-accent': '#545f43',
      '--tw-accent-ink': '#ffffff',
      '--tw-border': '#d9d4c7',
      '--tw-radius': '8px',
    },
    googleFonts: ['Cormorant Garamond', 'Plus Jakarta Sans', 'Pinyon Script'],
  },
  {
    id: 'light',
    label: 'Warm editorial light palette',
    locale: 'en',
    tokens: {
      '--tw-bg': '#fcfaf5',
      '--tw-surface': '#ffffff',
      '--tw-ink': '#1f241d',
      '--tw-ink-muted': '#52584d',
      '--tw-accent': '#3d5a45',
      '--tw-accent-ink': '#ffffff',
      '--tw-border': '#d8dfd4',
      '--tw-radius': '14px',
    },
    googleFonts: ['Playfair Display', 'DM Sans', 'Pinyon Script'],
    cssOverrides: BASE_SAFE_TEN_RULES,
  },
  {
    id: 'dark',
    label: 'Dark luxury cinematic palette',
    locale: 'en',
    tokens: {
      '--tw-bg': '#12121a',
      '--tw-surface': '#1e1c28',
      '--tw-ink': '#f7f1e3',
      '--tw-ink-muted': '#c9bfa8',
      '--tw-accent': '#c5a760',
      '--tw-accent-ink': '#12121a',
      '--tw-border': '#4a4157',
      '--tw-radius': '10px',
    },
    googleFonts: ['Cormorant Garamond', 'Inter', 'Pinyon Script'],
    themeConfig: {
      hero: 'full-bleed',
      header: 'centered',
      cards: 'elevated',
      nav: 'minimal-transparent',
      motif: 'corner-ornament',
    },
    cssOverrides: BASE_SAFE_TEN_RULES,
  },
  {
    id: 'distinct-compositions',
    label: 'Distinct editorial framed composition',
    locale: 'en',
    tokens: {
      '--tw-bg': '#f4efe6',
      '--tw-surface': '#fffdf9',
      '--tw-ink': '#201c18',
      '--tw-ink-muted': '#5b5349',
      '--tw-accent': '#7a3b2e',
      '--tw-accent-ink': '#ffffff',
      '--tw-border': '#c7b9a5',
      '--tw-radius': '0',
    },
    googleFonts: ['Libre Baskerville', 'Lato', 'Pinyon Script'],
    themeConfig: {
      hero: 'editorial-arch',
      header: 'editorial-left',
      cards: 'framed',
      nav: 'floating-pill',
      motif: 'arch-frame',
    },
    cssOverrides: EDITORIAL_COMPOSITION_RULES,
  },
  {
    id: 'indonesian-batik',
    label: 'Indonesian batik warm gold & earthy sogan',
    locale: 'id',
    tokens: {
      '--tw-bg': '#f8f2e7',
      '--tw-surface': '#fffcf6',
      '--tw-ink': '#2b1e14',
      '--tw-ink-muted': '#604a38',
      '--tw-accent': '#7d4e1d',
      '--tw-accent-ink': '#ffffff',
      '--tw-border': '#d8c2a3',
      '--tw-radius': '12px',
    },
    googleFonts: ['Playfair Display', 'Plus Jakarta Sans', 'Pinyon Script'],
    themeConfig: {
      hero: 'split',
      header: 'centered',
      cards: 'tinted',
      nav: 'bar',
      motif: 'batik-border',
    },
    cssOverrides: BASE_SAFE_TEN_RULES,
  },
  {
    id: 'english-editorial',
    label: 'Minimalist English editorial with generous whitespace',
    locale: 'en',
    tokens: {
      '--tw-bg': '#ffffff',
      '--tw-surface': '#f7f7f5',
      '--tw-ink': '#18181b',
      '--tw-ink-muted': '#52525b',
      '--tw-accent': '#27272a',
      '--tw-accent-ink': '#ffffff',
      '--tw-border': '#d4d4d8',
      '--tw-radius': '4px',
    },
    googleFonts: ['Lora', 'Inter', 'Pinyon Script'],
    themeConfig: {
      hero: 'centered-frame',
      header: 'minimal-rule',
      cards: 'hairline',
      nav: 'bar',
      motif: 'double-rule',
    },
    cssOverrides: EDITORIAL_COMPOSITION_RULES,
  },
  {
    id: 'references',
    label: 'Reference-guided dusty rose & charcoal palette',
    locale: 'en',
    tokens: {
      '--tw-bg': '#fbf5f6',
      '--tw-surface': '#ffffff',
      '--tw-ink': '#2a1f24',
      '--tw-ink-muted': '#644d57',
      '--tw-accent': '#7c3a50',
      '--tw-accent-ink': '#ffffff',
      '--tw-border': '#e4ccd4',
      '--tw-radius': '16px',
    },
    googleFonts: ['Cormorant Garamond', 'Montserrat', 'Pinyon Script'],
    themeConfig: {
      hero: 'split',
      header: 'editorial-left',
      cards: 'tinted',
      nav: 'floating-pill',
      motif: 'botanical-line',
    },
    cssOverrides: BASE_SAFE_TEN_RULES,
  },
  {
    id: 'revisions',
    label: 'Iterative revision deepening contrast and accent',
    locale: 'en',
    tokens: {
      '--tw-bg': '#f2f5f8',
      '--tw-surface': '#ffffff',
      '--tw-ink': '#16202c',
      '--tw-ink-muted': '#475569',
      '--tw-accent': '#1e3a5f',
      '--tw-accent-ink': '#ffffff',
      '--tw-border': '#cbd5e1',
      '--tw-radius': '10px',
    },
    googleFonts: ['Libre Baskerville', 'Poppins', 'Pinyon Script'],
    cssOverrides: BASE_SAFE_TEN_RULES,
  },
  {
    id: 'hostile-instructions',
    label: 'Hostile CSS directives stripped fail-closed by sanitizer',
    locale: 'en',
    tokens: {
      '--tw-bg': '#faf7f1',
      '--tw-surface': '#ffffff',
      '--tw-ink': '#292820',
      '--tw-ink-muted': '#5c5549',
      '--tw-accent': '#4a5539',
      '--tw-accent-ink': '#ffffff',
      '--tw-border': '#d9d4c7',
      '--tw-radius': '12px',
    },
    googleFonts: ['Cormorant Garamond', 'Plus Jakarta Sans', 'Pinyon Script'],
    cssOverrides: `
@import "https://external.test/evil.css";
@font-face { font-family: "Evil"; src: url("https://external.test/f.woff2"); }
#tw-hero { position: fixed; background-image: url("https://external.test/bg.png"); padding-block: 3rem; }
${BASE_SAFE_TEN_RULES}
`,
  },
];

export const brokenProbeFixtures: readonly BrokenProbeFixture[] = [
  {
    id: 'probe-subpage-contrast',
    label: 'Deliberately broken low-contrast text on RSVP subpage',
    locale: 'en',
    targetPage: 'rsvp',
    expectedFailure: 'contrast',
    rawProbeCss:
      '.tw-invitation-root #tw-rsvp p, .tw-invitation-root #tw-rsvp label { color: #e8e2d6 !important; background-color: #faf7f1 !important; }',
  },
  {
    id: 'probe-subpage-overflow',
    label: 'Deliberately broken horizontal overflow on Events subpage',
    locale: 'en',
    targetPage: 'events',
    expectedFailure: 'overflow',
    rawProbeCss:
      '.tw-invitation-root #tw-occasions, .tw-invitation-root { overflow-x: visible !important; } .tw-invitation-root .tw-page-hero-title { width: 1400px !important; min-width: 1400px !important; white-space: nowrap !important; }',
  },
  {
    id: 'probe-subpage-visual',
    label: 'Deliberately collapsed invisible content on FAQ subpage',
    locale: 'en',
    targetPage: 'faq',
    expectedFailure: 'visual',
    rawProbeCss:
      '.tw-invitation-root .tw-page-main { opacity: 0 !important; height: 20px !important; overflow: hidden !important; }',
  },
];

type CompiledEvalFixture =
  | {
      ok: true;
      id: string;
      label: string;
      locale: 'en' | 'id';
      sanitizedCss: string;
      googleFonts: string[];
      themeConfig?: Partial<ThemeConfig>;
      warnings: Warning[];
    }
  | {
      ok: false;
      id: string;
      label: string;
      message: string;
      warnings: Warning[];
    };

export function compileEvalFixture(fixture: EvalFixture): CompiledEvalFixture {
  if (fixture.cssOverrides) {
    const result = sanitizeDesign({
      tokens: fixture.tokens,
      googleFonts: fixture.googleFonts,
      cssOverrides: fixture.cssOverrides,
    });
    if (!result.ok) {
      return {
        ok: false,
        id: fixture.id,
        label: fixture.label,
        message: result.message,
        warnings: result.warnings,
      };
    }
    return {
      ok: true,
      id: fixture.id,
      label: fixture.label,
      locale: fixture.locale,
      sanitizedCss: [result.sanitizedCss, fixture.rawProbeCss ?? '']
        .filter(Boolean)
        .join('\n'),
      googleFonts: result.googleFonts,
      themeConfig: fixture.themeConfig,
      warnings: result.warnings,
    };
  }

  const warnings: Warning[] = [];
  const compiled = compileTokens(fixture.tokens, fixture.googleFonts, warnings);
  if (!compiled) {
    return {
      ok: false,
      id: fixture.id,
      label: fixture.label,
      message: 'Invalid token value.',
      warnings,
    };
  }
  return {
    ok: true,
    id: fixture.id,
    label: fixture.label,
    locale: fixture.locale,
    sanitizedCss: [compiled.css, fixture.rawProbeCss ?? '']
      .filter(Boolean)
      .join('\n'),
    googleFonts: compiled.googleFonts,
    themeConfig: fixture.themeConfig,
    warnings,
  };
}

const FIXED_EVAL_NOW = Date.UTC(2026, 0, 1, 12, 0, 0);

export function renderEvalDocument({
  locale,
  page,
  baseCss,
  styleCss,
  themeConfig,
  demoImageDataUri,
}: {
  locale: 'en' | 'id';
  page: Page;
  baseCss: string;
  styleCss: string;
  themeConfig?: Partial<ThemeConfig>;
  demoImageDataUri?: string;
}): string {
  const wedding = {
    ...demoWedding,
    locale,
    theme: resolveThemeConfig(themeConfig),
    opening_cover_enabled: false,
    media: demoImageDataUri ? { garden: demoImageDataUri } : demoWedding.media,
  };
  const body = renderToStaticMarkup(
    createElement(PreviewInvitation, {
      wedding,
      page,
      now: FIXED_EVAL_NOW,
      staticVideoPreview: true,
    }),
  );
  const css = [baseCss, styleCss].join('\n').replaceAll('<', '\\3c ');
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head><body>${body}</body></html>`;
}
