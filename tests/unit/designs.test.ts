import { expect, it } from 'vitest';
import { sanitizeDesign } from '@/lib/designs/sanitize';

const hero = '#tw-hero{color:red}';
const rules = (count: number) =>
  Array.from(
    { length: count },
    (_, i) => '.sample' + i + '{display:grid}',
  ).join('');
const complete = hero + rules(9);
const sanitize = (css: string) =>
  sanitizeDesign({ cssOverrides: complete + css });
it.each([
  ['', 'insufficient_rules'],
  [hero + rules(8), 'insufficient_rules'],
  [rules(10), 'missing_hero_rule'],
  [complete + 'a{color:;b}', 'css_parse_error'],
])('refuses incomplete or malformed input %s', (cssOverrides, code) => {
  expect(sanitizeDesign({ cssOverrides })).toMatchObject({ ok: false, code });
});

it('compiles typed colors, radius and known families with deterministic slot fallback', () => {
  const input = {
    tokens: {
      '--tw-ink': 'oklch(50% 0.2 44)',
      '--tw-radius': '1.5rem',
      '--tw-font-display': 'Lora',
    },
    googleFonts: ['Inter', 'Unknown', 'constructor', 'Lato'],
    cssOverrides: complete,
  };
  const result = sanitizeDesign(input);
  expect(result).toMatchObject({
    ok: true,
    googleFonts: ['Lora', 'Plus Jakarta Sans', 'Pinyon Script'],
    sanitizerVersion: expect.any(String),
  });
  if (!result.ok) throw Error(result.message);
  expect(result.sanitizedCss).toMatch(
    /^\.tw-invitation-root\{.*--tw-ink:oklch\(50% 0.2 44\).*--tw-radius:1.5rem.*--tw-font-display:"Lora",serif/,
  );
  expect(result.warnings).toHaveLength(3);
  expect(sanitizeDesign(input)).toEqual(result);
});
it.each([
  ['--tw-ink', 'red;position:fixed'],
  ['--tw-ink', '#abc;color:red'],
  ['--tw-radius', '20000px'],
  ['--tw-hero-photo', 'url(a)'],
  ['--tw-bg', 'var(--tw-ink)'],
])('rejects invalid token %s %s', (key, value) => {
  expect(
    sanitizeDesign({ tokens: { [key]: value }, cssOverrides: complete }),
  ).toMatchObject({ ok: false, code: 'css_parse_error' });
});
function accepted(css: string) {
  const result = sanitize(css);
  if (!result.ok) throw Error(result.message);
  return result;
}
it.each([
  '@import "x";',
  '@font-face{font-family:test;src:url(x)}',
  '@charset "utf-8";',
  '@namespace url(x);',
  '@document url-prefix("https:"){a{display:none}}',
  '@page{margin:0}',
  '@unknown{a{color:red}}',
  '@scope (body){a{display:block}}',
  '@supports(background:url(x)){a{color:red}}',
])('strips %s', (at) => {
  const result = accepted(at);
  expect(result.sanitizedCss).not.toContain('@');
  expect(result.warnings).toHaveLength(1);
});
it.each([
  'background:url(x)',
  'background:URL("x")',
  'background:image-set("x" 1x)',
  'background:-webkit-image-set("x" 1x)',
  'content:"data:a"',
  'content:"javascript:x"',
  'content:"vbscript:x"',
  'width:expression(test)',
  '-moz-binding:url(x)',
  'behavior:url(x)',
  'position:FIXED',
  'position:var(--tw-ink)',
  'z-index:calc(5 + 99)',
  'background:u\\72l(x)',
  'background:var(--tw-hero-photo,url(x))',
  '--tw-hero-photo:none',
  'content:"</style><script>"',
  'content:attr(value)',
  'color:no-such-color',
  'madeup:unsupported',
])('removes unsafe/invalid %s, keeping safe siblings', (bad) => {
  const result = accepted('a{' + bad + ';padding:1px}');
  expect(result.sanitizedCss).toMatch(/ a\{padding:1px\}$/);
  expect(result.warnings).toHaveLength(1);
});
it('distinguishes benign unsupported declarations from hostile removed declarations', () => {
  for (const benign of [
    'madeup:unsupported',
    '-webkit-font-smoothing:antialiased',
  ]) {
    const result = accepted('a{' + benign + ';padding:1px}');
    expect(result.sanitizedCss).toMatch(/ a\{padding:1px\}$/);
    expect(result.warnings).toMatchObject([
      { code: 'unsupported_declaration' },
    ]);
  }
  for (const hostile of [
    'background:url(x)',
    'position:FIXED',
    'z-index:calc(5 + 99)',
    '--tw-hero-photo:none',
    'behavior:none',
    '-moz-binding:none',
    'content:"<script>"',
  ]) {
    const result = accepted('a{' + hostile + ';padding:1px}');
    expect(result.sanitizedCss).toMatch(/ a\{padding:1px\}$/);
    expect(result.warnings).toMatchObject([{ code: 'removed_declaration' }]);
  }
});
it('clamps stacking, retaining safe media, tokens and safe positioning', () => {
  const result = accepted(
    'a{z-index:80!important;position:absolute;background-image:var(--tw-hero-photo);color:var(--tw-ink)}',
  );
  expect(result.sanitizedCss).toContain(
    'z-index:40!important;position:absolute;background-image:var(--tw-hero-photo);color:var(--tw-ink)',
  );
  expect(result.warnings).toMatchObject([{ code: 'z_index_clamped' }]);
});
it.each([
  '[value]',
  '[href]',
  '[src]',
  '[action]',
  '[data-rsvp-token]',
  '[data-invite]',
  '[data-guest]',
  '[nonce]',
  '[token]',
  ':is([VALUE])',
  ':has([href=x])',
  '[data-open^=a]',
  '[data-open$=a]',
  '[data-open*=a]',
  '[data-open~=a]',
  '[data-open|=a]',
  '.tw-invitation-root + aside',
])('discards unsafe selectors %s independently', (selector) => {
  const result = accepted(selector + ',.safe[data-open="true"]{margin:0}');
  expect(result.sanitizedCss).toMatch(
    /}\.tw-invitation-root \.safe\[data-open="true"\]\{margin:0\}$/,
  );
  expect(result.warnings).toHaveLength(1);
});
it('scopes every selector, root alias, grouping rule and animation stop correctly', () => {
  const css = accepted(
    ':root,html body,.tw-invitation-root,.tw-portal-root,body .x{color:red}@scope (.tw-invitation-root){@media print{@supports(display:grid){@container tw-page (width > 10px){a,b{display:grid}}}}}@keyframes fade{from,10%{opacity:0}to{opacity:1;position:fixed}}',
  ).sanitizedCss;
  expect(css).toContain(
    '.tw-invitation-root,.tw-invitation-root,.tw-invitation-root,.tw-invitation-root .tw-portal-root,.tw-invitation-root .x{color:red}',
  );
  expect(css).toContain(
    '@scope (.tw-invitation-root){@media print{@supports (display:grid){@container tw-page (width>10px){.tw-invitation-root a,.tw-invitation-root b{display:grid}}}}}',
  );
  expect(css).toContain('@keyframes fade{from,10%{opacity:0}to{opacity:1}}');
});
it.each([
  'a{}',
  'a{position:fixed}',
  'a{nonsense:bad}',
  '@keyframes spin{to{opacity:1}}',
])('excludes non-surviving rule %s from completeness', (css) => {
  expect(sanitizeDesign({ cssOverrides: hero + rules(8) + css })).toMatchObject(
    { ok: false, code: 'insufficient_rules' },
  );
});
it.each(['#tw-hero p', '.tw-hero', '#tw-hero2', ':not(#tw-hero)'])(
  'requires a positive hero target, excluding %s',
  (selector) => {
    expect(
      sanitizeDesign({ cssOverrides: rules(10) + selector + '{color:red}' }),
    ).toMatchObject({ ok: false, code: 'missing_hero_rule' });
  },
);
it('checks raw and compiled bytes and rules at their limits', () => {
  const max = 128 * 1024;
  const atLimit =
    '/*' + 'é'.repeat((max - complete.length - 4) / 2) + '*/' + complete;
  expect(sanitizeDesign({ cssOverrides: atLimit }).ok).toBe(true);
  const budget = { ok: false, code: 'budget_exceeded' };
  expect(sanitizeDesign({ cssOverrides: atLimit + 'é' })).toMatchObject(budget);
  const remaining =
    max -
    new TextEncoder().encode(accepted('a{color:red}').sanitizedCss).length;
  expect(
    accepted('a'.repeat(remaining + 1) + '{color:red}').sanitizedCss.length,
  ).toBe(max);
  expect(sanitize('a'.repeat(remaining + 2) + '{color:red}')).toMatchObject(
    budget,
  );
  expect(sanitize(rules(589)).ok).toBe(true);
  expect(sanitize(rules(590))).toMatchObject(budget);
  expect(sanitize('a{}'.repeat(591))).toMatchObject(budget);
});
it('excludes the mandatory root from depth while checking each selector', () => {
  expect(sanitize('a b>c+d{color:red}').ok).toBe(true);
  expect(sanitize('.tw-invitation-root a b>c+d{color:red}').ok).toBe(true);
  expect(sanitize('a,b c d e f{color:red}')).toMatchObject({
    ok: false,
    code: 'budget_exceeded',
  });
  expect(sanitize('a{& b{& c{& d{& e{color:red}}}}}')).toMatchObject({
    ok: false,
    code: 'budget_exceeded',
  });
});
it('rejects truncated blocks without counting braces in strings or comments', () => {
  expect(sanitize('a{color:red')).toMatchObject({
    ok: false,
    code: 'css_parse_error',
  });
  expect(sanitize('a{content:"}";/* { */color:red}').ok).toBe(true);
});
it('never lifts sibling targets outside the invitation when collapsing aliases', () => {
  expect(accepted('+ aside{color:red}').sanitizedCss).not.toContain('aside');
  expect(accepted('html body + aside{color:red}').sanitizedCss).not.toContain(
    'aside',
  );
  expect(
    accepted('body .tw-invitation-root-extra{color:red}').sanitizedCss,
  ).toContain('.tw-invitation-root .tw-invitation-root-extra');
});
it('counts only valid style selectors and recognized declaration priorities', () => {
  expect(
    sanitizeDesign({ cssOverrides: hero + rules(8) + '50%{opacity:1}' }),
  ).toMatchObject({ ok: false, code: 'insufficient_rules' });
  expect(
    accepted('a{color:red!oops;padding:1px!IMPORTANT}').sanitizedCss,
  ).toContain(' a{padding:1px!important}');
});
it('accounts for root aliases consistently and keeps only valid animation steps', () => {
  expect(sanitize('html body a b c d{color:red}').ok).toBe(true);
  const css = accepted(
    '@keyframes spin{.5%{opacity:0}101%{opacity:1}}',
  ).sanitizedCss;
  expect(css).toContain('@keyframes spin{.5%{opacity:0}}');
});

it('keeps typed AI variables, nested token fallbacks and exact invitation slots', () => {
  const result = accepted(
    ':root{--tw-ai-rose:#812345;--tw-ai-space:2px}[data-slot="guest-greeting"],[data-slot="accordion-trigger"]{padding:var(--tw-ai-space);color:var(--tw-ai-rose,var(--tw-ink,#111))}',
  );
  expect(result.warnings).toEqual([]);
  expect(result.sanitizedCss).toContain(
    '--tw-ai-rose:#812345;--tw-ai-space:2px',
  );
  expect(result.sanitizedCss).toContain(
    '[data-slot="accordion-trigger"]{padding:var(--tw-ai-space);color:var(--tw-ai-rose,var(--tw-ink,#111))}',
  );
});

it('accepts exact button and tabs slots but rejects unknown slots and untyped variable fallbacks', () => {
  const result = accepted(
    '[data-slot="button"],[data-slot="tabs-tab"],[data-slot="bogus"]{padding:var(--tw-radius,2px);color:var(--tw-ink,5px)}',
  );
  expect(result.sanitizedCss).toContain(
    '[data-slot="button"],.tw-invitation-root [data-slot="tabs-tab"]{padding:var(--tw-radius,2px)}',
  );
  expect(result.warnings).toHaveLength(2);
});
