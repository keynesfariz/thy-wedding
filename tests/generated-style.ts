import { starterCss } from '../lib/designs/starter';

export const generatedCss =
  starterCss +
  `
.tw-occasion-tab { font-weight:600 }
.tw-rsvp-occasion-card { border-radius:var(--tw-radius) }
.tw-bank-card { border-radius:var(--tw-radius) }
.tw-faq-question { font-weight:600; letter-spacing:1px }
.tw-input:focus-visible { outline:2px solid var(--tw-accent) }`;

export const artDirection = {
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
