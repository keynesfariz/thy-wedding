import { starterCss } from '../lib/designs/starter';

export const generatedCss =
  starterCss +
  `
.tw-occasion-tab { font-weight:600; letter-spacing:0.04em }
.tw-rsvp-occasion-card { border-radius:var(--tw-radius); padding:1.35rem }
.tw-bank-card { border-radius:var(--tw-radius); padding:1.6rem }
.tw-faq-question { font-weight:600; letter-spacing:1px }
.tw-input:focus-visible { outline:2px solid var(--tw-accent) }`;

export const artDirection = {
  changes: [] as string[],
  polarity: 'light',
  tokens: {
    '--tw-bg': '#ffffff',
    '--tw-surface': '#ffffff',
    '--tw-ink': '#fefefe',
    '--tw-ink-muted': '#404040',
    '--tw-accent': '#862344',
    '--tw-accent-ink': '#ffffff',
    '--tw-border': '#333333',
    '--tw-radius': '12px',
  },
  googleFonts: ['Lora', 'Plus Jakarta Sans', 'Pinyon Script'],
  themeConfig: {
    hero: 'split',
    header: 'centered',
    cards: 'elevated',
    nav: 'bar',
    motif: 'batik-border',
    motion: 'none',
  },
  pages: {
    home: 'ornate',
    events: 'delicate margins',
    rsvp: 'bold borders',
    gifts: 'slim headings',
    faq: 'wide tracking',
  },
};

export function reply(output: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(output) }],
    finishReason: { unified: 'stop' as const, raw: 'STOP' },
    usage: {
      inputTokens: { total: 100, noCache: 100, cacheRead: 0, cacheWrite: 0 },
      outputTokens: { total: 500, text: 500, reasoning: 0 },
    },
    warnings: [],
  };
}
