import { starterCss } from '../lib/designs/starter';

export const generatedCss =
  starterCss +
  `
.tw-occasion-tab { font-weight:600 }
.tw-rsvp-occasion-card { border-radius:var(--tw-radius) }
.tw-bank-card { border-radius:var(--tw-radius) }
.tw-faq-question { font-weight:600; letter-spacing:1px }
.tw-input:focus-visible { outline:2px solid var(--tw-accent) }`;
