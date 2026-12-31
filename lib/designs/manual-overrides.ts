import { generate, parse, walk, type CssNode, type Rule } from 'css-tree';

// Only release properties owned by the edited control to tw-base and tw-variants.
// The same properties must be released when switching back to a default variant.
const surfaces =
  /^(occasion-panel|occasion-block|story-card|wishlist-card|guest-greeting|countdown-unit|rsvp-form|wish-card)$/;
const layout: [string, RegExp, RegExp][] = [
  [
    'header',
    /^(section-header|page-hero-copy)$/,
    /^(align-items|text-align|padding(-bottom)?|border(-bottom.*)?)$/,
  ],
  ['header', /^(section-title|page-hero-title)$/, /^letter-spacing$/],
  ['header', /^(section-rule|page-hero-rule)$/, /^display$/],
  [
    'hero',
    /^hero-(stage|grid|media|content|copy)$/,
    /^(display|position|inset|top|left|right|bottom|z-index|grid.*|flex.*|align-items|justify-items|gap|overflow|text-align|margin.*|padding.*|min-height|max-width|border-radius)$/,
  ],
  [
    'hero',
    /^(page-)?hero-(frame|img)$/,
    /^(height|max-height|aspect-ratio|padding.*|background(-color)?|border.*|box-shadow)$/,
  ],
  ['hero', /^hero-scrim$/, /^background/],
  ['hero', /^wedding-meta$/, /^justify-content$/],
  [
    'cards',
    surfaces,
    /^(background(-color)?|border($|-(?!radius))|box-shadow|outline)/,
  ],
  [
    'nav',
    /^nav$/,
    /^(top|width|margin.*|border.*|background(-color)?|box-shadow|backdrop-filter)$/,
  ],
  ['nav', /^nav-inner$/, /^padding/],
  [
    'motif',
    /^(section-rule|page-hero-rule)$/,
    /^(width|height|background.*|border.*|position)$/,
  ],
  ['motif', /^footer$/, /^border($|-top|-image)/],
  [
    'motif',
    /^((page-)?hero-frame|gallery-card)$/,
    /^border(-radius|-top-.*-radius)$/,
  ],
  [
    'motif',
    /^(guest-greeting|occasion-panel|wishlist-card|rsvp-form)$/,
    /^background($|-(image|position|repeat|size))/,
  ],
];

const display =
  /^(section-title|cover-names|couple-names|hero-names|monogram|nav-brand-text|occasion-name|block-title|notice-title|guest-name-value|story-quote-text|countdown-value|story-heading|partner-name|page-hero-title|wish-author|rsvp-occ-title)$/;
function fontSlot(target: string) {
  if (display.test(target)) return '--tw-font-display';
  if (/^(footer-names|ampersand)$/.test(target)) return '--tw-font-script';
  return '--tw-font-body';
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
      edits.has(axis) && hook.test(target) && properties.test(property),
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

function adjustedRule(rule: Rule, edits: Set<string>) {
  if (rule.prelude.type !== 'SelectorList') return generate(rule);
  const groups = new Map<string, string[]>();
  for (const selector of rule.prelude.children) {
    const css = generate(selector);
    const target = hookName(selector);
    const body = rule.block.children
      .toArray()
      .map((node) => override(node, target, edits))
      .filter(Boolean)
      .join(';');
    const selectors = groups.get(body) ?? [];
    selectors.push(css);
    groups.set(body, selectors);
  }
  return Array.from(
    groups,
    ([body, selectors]) => selectors.join(',') + '{' + body + '}',
  ).join('');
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
