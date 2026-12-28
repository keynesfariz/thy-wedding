import { find, generate, parse, walk, type CssNode } from 'css-tree';
import { fontFamilies } from '@/components/invitation/fonts';
import { hookSelectors, slots } from './hooks';
import { defaultTokens } from './tokens';

const keywords = new Set([
  ...Object.keys(defaultTokens),
  ...'--tw-hero-photo --tw-banner-photo --tw-logo-url center left right top bottom start end baseline middle solid dashed dotted double groove ridge inset outset thin medium thick none auto normal regular bold italic oblique lighter bolder small-caps uppercase lowercase capitalize underline overline line-through nowrap pre pre-wrap wrap balance pretty break-word hidden visible clip scroll cover contain fill repeat no-repeat absolute relative static sticky inherit initial unset revert transparent currentColor black white block inline inline-block flex grid inline-grid inline-flex row column space-between space-around space-evenly stretch serif sans-serif cursive monospace system-ui'.split(
    ' ',
  ),
]);

function privateValue(node: CssNode) {
  switch (node.type) {
    case 'String':
      return (
        !fontFamilies.includes(node.value) && /[\p{L}\p{N}@]/u.test(node.value)
      );
    case 'Identifier':
      return !keywords.has(node.name) && !/^--tw-ai-/.test(node.name);
    case 'Function':
      return !/^(?:var|clamp|min|max|calc|rgba?|hsla?|oklch|(?:repeating-)?(?:radial|linear)-gradient|rotate|translate|scale|repeat|minmax)$/.test(
        node.name,
      );
    case 'Dimension':
      return !/^(?:px|em|rem|cqi|vh|vw|vmin|vmax|deg|ch|fr|pt|s|ms)$/.test(
        node.unit,
      );
    case 'Hash':
      return !/^[a-f0-9]{3,8}$/i.test(node.value);
    default:
      return !['Value', 'Percentage', 'Number', 'Operator'].includes(node.type);
  }
}
function unknownSelector(node: CssNode) {
  switch (node.type) {
    case 'IdSelector':
    case 'ClassSelector':
      return !hookSelectors.includes(generate(node));
    case 'AttributeSelector':
      return (
        !slots.some(
          (slot) => generate(node) === '[data-slot="' + slot + '"]',
        ) &&
        !hookSelectors.some((selector) => selector.endsWith(generate(node)))
      );
    case 'PseudoClassSelector':
    case 'PseudoElementSelector':
      return !/^(?:root|hover|focus|focus-visible|active|disabled|checked|first-child|last-child|before|after|placeholder)$/.test(
        node.name,
      );
    case 'TypeSelector':
      return !/^(?:\*|h[1-6]|p|a|button|img|span|section|input|textarea)$/.test(
        node.name,
      );
    default:
      return ![
        'SelectorList',
        'Selector',
        'Combinator',
        'Identifier',
        'String',
      ].includes(node.type);
  }
}
const conditions = new Set(
  'screen print all and or not only tw-page min-width max-width min-height max-height width height orientation landscape portrait prefers-reduced-motion reduce no-preference px em rem cqi display grid flex tw-invitation-root'.split(
    ' ',
  ),
);
function omit(node: CssNode) {
  switch (node.type) {
    case 'Rule':
      return !!find(node.prelude, unknownSelector);
    case 'Declaration':
      return (
        /\d{7}/.test(generate(node.value)) || !!find(node.value, privateValue)
      );
    case 'Atrule': {
      if (
        !node.prelude ||
        !['media', 'container', 'scope', 'supports'].includes(node.name)
      )
        return true;
      const query = generate(node.prelude);
      return (
        /\d{7}/.test(query) ||
        !/^[a-z0-9() .,<>=:-]+$/.test(query) ||
        query.split(/[^a-z-]+/).some((word) => word && !conditions.has(word))
      );
    }
    default:
      return ['Comment', 'Raw', 'Url'].includes(node.type);
  }
}

// Sanitized CSS can still contain authored names, labels or contact details.
// Preserve the cascade and references while replacing custom identifiers.
export function revisionCss(css: string) {
  const ast = parse(css, { parseCustomProperty: true });
  const variables = new Map<string, string>();
  function alias(name: string) {
    if (!name.startsWith('--tw-ai-')) return name;
    if (!variables.has(name))
      variables.set(name, '--tw-ai-value-' + variables.size);
    return variables.get(name)!;
  }
  walk(ast, (node, item, list) => {
    if (omit(node)) {
      list.remove(item);
      return walk.skip;
    }
    if (node.type === 'Declaration') node.property = alias(node.property);
    if (node.type === 'Identifier') node.name = alias(node.name);
  });
  return generate(ast);
}
