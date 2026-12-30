import { expect, it } from 'vitest';
import { sanitizeGeneratedDesign } from '@/lib/designs/quality';
import { generatedCss } from '../generated-style';

it('repairs dark input, muted text, accent and boundary contrast deterministically, retaining valid choices', () => {
  const tokens = {
    '--tw-bg': '#111111',
    '--tw-surface': '#222222',
    '--tw-ink': '#242424',
    '--tw-ink-muted': '#222222',
    '--tw-accent': '#aaaaaa',
    '--tw-accent-ink': '#bbbbbb',
    '--tw-border': '#333333',
  };
  const result = sanitizeGeneratedDesign({
    tokens,
    cssOverrides: generatedCss,
  });
  if (!result.ok) throw Error(result.message);
  expect(result.tokens).toMatchObject({
    '--tw-bg': '#111111',
    '--tw-surface': '#222222',
    '--tw-accent': '#aaaaaa',
  });
  expect(result.sanitizedCss).not.toMatch(
    /--tw-(ink:#242424|border:#333333|ink-muted:#222222|accent-ink:#bbbbbb)/,
  );
  expect(
    sanitizeGeneratedDesign({
      tokens: result.tokens,
      cssOverrides: generatedCss,
    }),
  ).toEqual(result);
});

it.each([
  '.tw-input{color:#fff}',
  '.tw-input{border:#000}',
  '.tw-input:focus-visible{outline:#000}',
  '.tw-cover-names{color:#161815}',
  '.tw-gallery-caption{color:#000}',
  '.tw-video-preview{color:#141414}',
  '.tw-video-frame{color:#141414}',
  '.tw-rsvp-radio-dot{background:var(--tw-surface)}',
  '[data-slot="radio-indicator"]{background:var(--tw-surface)}',
  '.tw-textarea{background:#111}',
  '.tw-toggle-btn{border:1px solid #fff}',
  '.tw-faq-answer{color:var(--tw-bg)}',
  '.tw-btn-primary{color:var(--tw-accent)}',
  '.tw-btn-primary:focus-visible{outline:none}',
  '.tw-nav-link{opacity:0}',
  '.tw-invitation-root{--tw-ai-dim:#ddd}.tw-input{color:var(--tw-ai-dim)}',
  '@media (min-width:200px){.tw-input{color:#fff}}',
  '#tw-hero{color:#fff;background:#fff}',
  '.tw-input{border-color:#ccc}',
  '.tw-faq-question{display:none}',
])('fails closed on unreadable or hidden final styling %s', (css) => {
  expect(
    sanitizeGeneratedDesign({ cssOverrides: generatedCss + css }),
  ).toMatchObject({ ok: false, code: 'invalid_contrast' });
});

it.each([
  '@import "https://example.com/x";',
  '@font-face{font-family:Brand;src:url(x)}',
  '.tw-input{display:flex;position:fixed}',
  '.tw-bank-card{& .tw-bank-account{font-size:2rem}}',
  'a{background:image-set("x" 2x)}',
  'a{--tw-ai-data:url(https://example.com/x)}',
  'a{color:var(--tw-ink,url(x))}',
  'a{--tw-ai-bad:expression(alert(1))}',
  'a{content:"<script>"}',
  '[data-slot="token"]{padding:1px}',
  '[data-slot^="accordion"]{padding:1px}',
  '[data-slot]{padding:1px}',
  'a{--tw-hero-photo:none}',
  'a{z-index:calc(5 + 99)}',
  'a{behavior:none}',
])(
  'does not accept a silent CSS drop or untrusted content alongside complete styles %s',
  (css) => {
    const result = sanitizeGeneratedDesign({
      cssOverrides: generatedCss + css,
    });
    expect(result).toMatchObject({ ok: false, code: 'unsafe_css' });
  },
);

it('strips benign unsupported declarations and clamps z-index when contrast and hook coverage still pass', () => {
  const clamped = sanitizeGeneratedDesign({
    cssOverrides: generatedCss + '.tw-story-card{z-index:80}',
  });
  expect(clamped).toMatchObject({
    ok: true,
    warnings: [{ code: 'z_index_clamped' }],
  });
  if (!clamped.ok) throw Error(clamped.message);
  expect(clamped.sanitizedCss).toContain('.tw-story-card{z-index:40}');

  const unsupported = sanitizeGeneratedDesign({
    cssOverrides:
      generatedCss +
      'a{made-up-property:value}.tw-story-card{-webkit-font-smoothing:antialiased;padding:1rem}',
  });
  expect(unsupported).toMatchObject({
    ok: true,
    warnings: [
      { code: 'unsupported_declaration' },
      { code: 'unsupported_declaration' },
    ],
  });
  if (!unsupported.ok) throw Error(unsupported.message);
  expect(unsupported.sanitizedCss).not.toContain('made-up-property');
  expect(unsupported.sanitizedCss).not.toContain('-webkit-font-smoothing');
  expect(unsupported.sanitizedCss).toContain('.tw-story-card{padding:1rem}');

  expect(
    sanitizeGeneratedDesign({
      cssOverrides: generatedCss + '.tw-story-card{z-index:-1}',
    }),
  ).toMatchObject({ ok: false, code: 'invalid_contrast' });

  expect(
    sanitizeGeneratedDesign({
      cssOverrides: generatedCss.replace(
        /\.tw-faq-question\s*\{[^}]*\}/,
        '.tw-faq-question{made-up-property:value}',
      ),
    }),
  ).toMatchObject({
    ok: false,
    code: 'missing_styles',
    message: expect.stringContaining('FAQ'),
  });

  expect(
    sanitizeGeneratedDesign({
      cssOverrides:
        generatedCss + 'a{made-up-property:value}.tw-input{color:#fff}',
    }),
  ).toMatchObject({ ok: false, code: 'invalid_contrast' });

  expect(
    sanitizeGeneratedDesign({
      cssOverrides:
        generatedCss + 'a{made-up-property:value}a{background:url(x)}',
    }),
  ).toMatchObject({ ok: false, code: 'unsafe_css' });
});

it('validates 3:1 large headings and rejects the same color on smaller text, including responsive overrides', () => {
  const style = (size: number) => ({
    tokens: { '--tw-bg': '#fff' },
    cssOverrides:
      generatedCss +
      '.tw-faq-category-title{color:#888;font-size:' +
      size +
      'px}',
  });
  expect(sanitizeGeneratedDesign(style(24)).ok).toBe(true);
  expect(sanitizeGeneratedDesign(style(23)).ok).toBe(false);
  const reduced = style(24);
  reduced.cssOverrides +=
    '@media (max-width:600px){.tw-faq-category-title{font-size:14px}}';
  expect(sanitizeGeneratedDesign(reduced).ok).toBe(false);
});

it.each([
  '.tw-faq-question{padding:0px}',
  '.tw-faq-question{font-weight:600}',
  '.tw-faq-question{letter-spacing:1px}.tw-faq-question{letter-spacing:0em}',
  '.tw-faq-question{letter-spacing:0rem!important;letter-spacing:3px}',
  ':not(.tw-faq-question){font-weight:600}',
  '.tw-faq-question{--tw-ai-x:2px}',
  '.tw-faq-question{color:inherit}',
  '@media print{.tw-faq-question{font-weight:600}}',
])(
  'requires a visible unconditional FAQ declaration, excluding %s',
  (replacement) => {
    const cssOverrides = generatedCss.replace(
      /\.tw-faq-question\s*\{[^}]*\}/,
      replacement,
    );
    expect(sanitizeGeneratedDesign({ cssOverrides })).toMatchObject({
      ok: false,
      message: expect.stringContaining('FAQ'),
    });
  },
);

it('meets 4.5:1 for input placeholder text at base opacity and 3:1 for dark boundaries', () => {
  const result = sanitizeGeneratedDesign({
    tokens: {
      '--tw-bg': '#000',
      '--tw-surface': '#000',
      '--tw-ink-muted': '#333',
      '--tw-border': '#333',
    },
    cssOverrides: generatedCss,
  });
  if (!result.ok) throw Error(result.message);
  // On black the first passing gray is #757575 for text or #5a5a5a for borders.
  expect(
    Number.parseInt(result.tokens['--tw-ink-muted'].slice(1, 3), 16) * 0.85,
  ).toBeGreaterThanOrEqual(117);
  expect(
    Number.parseInt(result.tokens['--tw-border'].slice(1, 3), 16),
  ).toBeGreaterThanOrEqual(90);
});

it('does not apply the large text exception to a container or a heading with a competing small rule', () => {
  const color = '#888';
  for (const css of [
    `#tw-hero{font-size:28px;color:${color}}`,
    `.tw-faq-category-title{font-size:28px;color:${color}}.tw-faq-category-title,.tw-faq-question{font-size:14px}`,
  ]) {
    expect(
      sanitizeGeneratedDesign({
        tokens: { '--tw-bg': '#fff' },
        cssOverrides: generatedCss + css,
      }).ok,
    ).toBe(false);
  }
});
it('rejects conditional variables that can reveal unreadable fallbacks and motion overrides', () => {
  for (const css of [
    '@media print{:root{--tw-ai-ink:#111}}.tw-input{color:var(--tw-ai-ink,#fff)}',
    '@keyframes tw-hero-enter{to{font-size:1px}}',
  ]) {
    expect(
      sanitizeGeneratedDesign({ cssOverrides: generatedCss + css }).ok,
    ).toBe(false);
  }
});
it('accepts legible styling on an approved exact slot using a custom token', () => {
  const css =
    ':root{--tw-ai-ink:#123456}[data-slot="guest-greeting"]{color:var(--tw-ai-ink,#111)}';
  expect(sanitizeGeneratedDesign({ cssOverrides: generatedCss + css }).ok).toBe(
    true,
  );
});

it('repairs midtones with opposite-polarity input surfaces before compiling the token block', () => {
  const input = {
    tokens: { '--tw-bg': '#777777', '--tw-surface': '#000000' },
    cssOverrides: generatedCss,
  };
  const result = sanitizeGeneratedDesign(input);
  if (!result.ok) throw Error(result.message);
  expect(result.tokens['--tw-surface']).toEqual(result.tokens['--tw-bg']);
  expect(result.tokens['--tw-bg']).not.toBe('#777777');
  expect(sanitizeGeneratedDesign({ ...input, tokens: result.tokens })).toEqual(
    result,
  );
});

it('identifies the failing known control in repair feedback', () => {
  expect(
    sanitizeGeneratedDesign({
      cssOverrides: generatedCss + '.tw-textarea{background:#111}',
    }),
  ).toMatchObject({
    ok: false,
    message: expect.stringContaining('.tw-textarea'),
  });
});

it('protects text on a full-bleed photograph and rechecks tinted surfaces', () => {
  expect(
    sanitizeGeneratedDesign({
      themeConfig: { hero: 'full-bleed' },
      cssOverrides: generatedCss + '.tw-couple-names{color:#161815}',
    }),
  ).toMatchObject({ ok: false, code: 'invalid_contrast' });
  expect(
    sanitizeGeneratedDesign({
      themeConfig: { cards: 'tinted' },
      tokens: {
        '--tw-bg': '#fff',
        '--tw-surface': '#fff',
        '--tw-accent': '#000',
      },
      cssOverrides: generatedCss + '.tw-story-text{color:#767676}',
    }),
  ).toMatchObject({ ok: false, code: 'invalid_contrast' });
});

it('accepts bounded clamp() responsive cqi font sizes and rejects bare or unbounded cqi font sizes', () => {
  for (const size of [
    'clamp(1.25rem, 4cqi, 3rem)',
    'clamp(1rem, 1rem + 2cqi, 2.5rem)',
    'clamp(16px, 4cqi, 48px)',
  ]) {
    expect(
      sanitizeGeneratedDesign({
        cssOverrides: generatedCss + `.tw-couple-names{font-size:${size}}`,
      }),
    ).toMatchObject({ ok: true });
  }
  for (const size of [
    '4cqi',
    'clamp(0.5rem, 4cqi, 3rem)',
    'clamp(1rem, 4cqi, 12rem)',
    'clamp(3rem, 4cqi, 1rem)',
    'clamp(1rem, 4cqi, 8cqi)',
  ]) {
    expect(
      sanitizeGeneratedDesign({
        cssOverrides: generatedCss + `.tw-couple-names{font-size:${size}}`,
      }),
    ).toMatchObject({ ok: false, code: 'invalid_contrast' });
  }
});

it('lists every failing selector and offending property/value instead of stopping at the first failure', () => {
  const result = sanitizeGeneratedDesign({
    cssOverrides:
      generatedCss +
      '.tw-textarea{background:#111;color:#fff}' +
      '.tw-input{border:#000}' +
      '.tw-couple-names{font-size:4cqi}' +
      '@media print{:root{--tw-ai-ink:#111}}' +
      '@keyframes tw-hero-enter{to{opacity:1}}',
  });
  expect(result).toMatchObject({ ok: false, code: 'invalid_contrast' });
  if (result.ok) throw Error('expected failure');
  for (const part of [
    '.tw-textarea',
    'background: #111',
    'color: #fff',
    '.tw-input',
    'border: #000',
    '.tw-couple-names',
    'font-size: 4cqi',
    '--tw-ai-ink: #111',
    '@keyframes',
  ]) {
    expect(result.message).toContain(part);
  }
  expect('violations' in result && result.violations).toEqual(
    expect.arrayContaining([
      { selector: '.tw-textarea', property: 'background', value: '#111' },
      { selector: '.tw-textarea', property: 'color', value: '#fff' },
      { selector: '.tw-input', property: 'border', value: '#000' },
      { selector: '.tw-couple-names', property: 'font-size', value: '4cqi' },
      {
        selector: '.tw-invitation-root',
        property: '--tw-ai-ink',
        value: '#111',
        reason: 'conditional_variable',
      },
      { selector: '@keyframes', reason: 'motion' },
    ]),
  );
});
