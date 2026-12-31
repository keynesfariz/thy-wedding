import { generate, parse, walk, type CssNode, type Rule } from 'css-tree';

// Only release properties owned by the edited control to tw-base and tw-variants.
// The same properties must be released when switching back to a default variant.
const surfaces =
  'occasion-panel occasion-block story-card wishlist-card guest-greeting countdown-unit rsvp-form wish-card'.split(
    ' ',
  );
const layout: [string, string[], RegExp][] = [
  [
    'header',
    'section-header page-hero-copy'.split(' '),
    /^(align-items|text-align|padding(-bottom)?|border(-bottom.*)?)$/,
  ],
  ['header', 'section-title page-hero-title'.split(' '), /^letter-spacing$/],
  ['header', 'section-rule page-hero-rule'.split(' '), /^display$/],
  [
    'hero',
    'hero-stage hero-grid hero-media hero-content hero-copy'.split(' '),
    /^(display|position|inset|top|left|right|bottom|z-index|grid.*|flex.*|align-items|justify-items|gap|overflow|text-align|margin.*|padding.*|min-height|max-width|border-radius)$/,
  ],
  [
    'hero',
    'hero-frame hero-img page-hero-frame page-hero-img'.split(' '),
    /^(height|max-height|aspect-ratio|padding.*|background(-color)?|border.*|box-shadow)$/,
  ],
  ['hero', ['hero-scrim'], /^background/],
  ['hero', ['wedding-meta'], /^justify-content$/],
  [
    'cards',
    surfaces,
    /^(background(-color)?|border($|-(?!radius))|box-shadow|outline)/,
  ],
  [
    'nav',
    ['nav'],
    /^(top|width|margin.*|border.*|background(-color)?|box-shadow|backdrop-filter)$/,
  ],
  ['nav', ['nav-inner'], /^padding/],
  [
    'motif',
    'section-rule page-hero-rule'.split(' '),
    /^(width|height|background.*|border.*|position)$/,
  ],
  ['motif', ['footer'], /^border($|-top|-image)/],
  [
    'motif',
    'hero-frame page-hero-frame gallery-card'.split(' '),
    /^border(-radius|-top-.*-radius)$/,
  ],
  [
    'motif',
    'guest-greeting occasion-panel wishlist-card rsvp-form'.split(' '),
    /^background($|-(image|position|repeat|size))/,
  ],
];

const display =
  'section-title cover-names couple-names hero-names monogram nav-brand-text occasion-name block-title notice-title guest-name-value story-quote-text countdown-value story-heading partner-name page-hero-title wish-author rsvp-occ-title'.split(
    ' ',
  );
const script = ['footer-names', 'ampersand'];

function matches(hooks: string[]) {
  return hooks.map((hook) => '.tw-' + hook).join(',');
}
function fontSlot(target: string) {
  if (display.includes(target)) return '--tw-font-display';
  if (script.includes(target)) return '--tw-font-script';
  return '--tw-font-body';
}

// A generic selector can match several different hooks. Exclude only the
// affected elements and keep the original specificity on every other element.
function fontScope(edits: Set<string>) {
  const body = edits.has('--tw-font-body');
  const hooks = [
    ...(edits.has('--tw-font-display') !== body ? display : []),
    ...(edits.has('--tw-font-script') !== body ? script : []),
  ];
  if (body)
    return hooks.length ? ':where(' + matches(hooks) + ')' : ':where(:not(*))';
  return exclude(hooks);
}
function exclude(hooks: string[]) {
  return hooks.length ? ':where(:not(' + matches(hooks) + '))' : '';
}
function scope(node: CssNode, edits: Set<string>) {
  if (node.type !== 'Declaration') return '';
  const property = node.property.toLowerCase();
  if (property === 'font' || property === 'font-family')
    return fontScope(edits);
  return exclude(
    layout.flatMap(([axis, hooks, properties]) =>
      edits.has(axis) && properties.test(property) ? hooks : [],
    ),
  );
}

function override(node: CssNode, target: string, edits: Set<string>) {
  const original = generate(node);
  if (node.type !== 'Declaration') return original;
  const property = node.property.toLowerCase();
  const important = node.important ? '!important' : '';
  const slot = fontSlot(target);
  if (edits.has(slot) && /^(font|font-family)$/.test(property)) {
    const family = 'font-family:var(' + slot + ')' + important;
    return property === 'font' ? original + ';' + family : family;
  }
  const conflict = layout.some(
    ([axis, hook, properties]) =>
      edits.has(axis) && hook.includes(target) && properties.test(property),
  );
  if (!conflict) return original;
  if (property === 'position' || property === 'z-index') return '';
  return property + ':revert-layer' + important;
}

function hookName(selector: CssNode) {
  if (selector.type !== 'Selector') return '';
  const parts = selector.children.toArray();
  const target = parts.slice(
    parts.findLastIndex((part) => part.type === 'Combinator') + 1,
  );
  for (const part of target) {
    if (
      (part.type === 'ClassSelector' || part.type === 'IdSelector') &&
      part.name.startsWith('tw-')
    )
      return part.name.slice(3);
  }
  return '';
}

function genericRule(selectors: string[], rule: Rule, edits: Set<string>) {
  if (!selectors.length) return '';
  const groups: { suffix: string; values: string[] }[] = [];
  for (const node of rule.block.children) {
    const suffix = scope(node, edits);
    const previous = groups.at(-1);
    if (previous && previous.suffix === suffix)
      previous.values.push(generate(node));
    else groups.push({ suffix, values: [generate(node)] });
  }
  return groups
    .map(({ suffix, values }) => {
      const hooks = selectors.map((selector) =>
        selector.includes('::') || selector.endsWith(suffix)
          ? selector
          : selector + suffix,
      );
      return hooks.join(',') + '{' + values.join(';') + '}';
    })
    .join('');
}
function adjustedRule(rule: Rule, edits: Set<string>) {
  if (rule.prelude.type !== 'SelectorList') return generate(rule);
  const groups = new Map<string, string[]>();
  const generic = [];
  for (const selector of rule.prelude.children) {
    const css = generate(selector);
    const target = hookName(selector);
    if (!target || css.includes('::')) {
      generic.push(css);
      continue;
    }
    const body = rule.block.children
      .toArray()
      .map((node) => override(node, target, edits))
      .filter(Boolean)
      .join(';');
    const selectors = groups.get(body) ?? [];
    selectors.push(css);
    groups.set(body, selectors);
  }
  return (
    Array.from(
      groups,
      ([body, selectors]) => selectors.join(',') + '{' + body + '}',
    ).join('') + genericRule(generic, rule, edits)
  );
}

export function manualOverrides(css: string, edits: Set<string>) {
  if (!edits.size) return css;
  const ast = parse(css, { parseCustomProperty: true });
  let changed = false;
  walk(ast, {
    visit: 'Rule',
    enter(rule, item) {
      if (this.atrule?.name === 'keyframes') return;
      const value = adjustedRule(rule, edits);
      if (value !== generate(rule)) {
        changed = true;
        item.data = { type: 'Raw', value };
      }
      return walk.skip;
    },
  });
  return changed ? generate(ast) : css;
}
