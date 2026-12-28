import {
  find,
  generate,
  lexer,
  type CssNode,
  type Declaration,
} from 'css-tree';
import { fontFamilies } from '@/components/invitation/fonts';
import { defaultTokens } from './tokens';
const keywords = new Set([
  ...Object.keys(defaultTokens),
  ...'--tw-hero-photo --tw-banner-photo --tw-logo-url center left right top bottom start end baseline middle solid dashed dotted double groove ridge inset outset thin medium thick none auto normal regular bold italic oblique lighter bolder small-caps uppercase lowercase capitalize underline overline line-through nowrap pre pre-wrap wrap balance pretty break-word hidden visible clip scroll cover contain fill repeat no-repeat absolute relative static sticky inherit initial unset revert transparent currentColor black white block inline inline-block flex grid inline-grid inline-flex row column space-between space-around space-evenly stretch serif sans-serif cursive monospace system-ui'.split(
    ' ',
  ),
]);

function revisionIdentifier(name: string, keyword: boolean) {
  return keyword || keywords.has(name) || name.startsWith('--tw-ai-');
}
function hintIdentifier(name: string) {
  return (
    Object.hasOwn(defaultTokens, name) ||
    /^(?:center|left|right|block|flex|grid|solid|auto|none|transparent)$/.test(
      name,
    )
  );
}
const modes = {
  hint: {
    units: /^(?:px|em|rem|cqi|vh|vw|deg)$/,
    functions: /^(?:var|clamp|min|max|calc|rgba?|hsla?|oklch)$/,
    identifier: hintIdentifier,
    string: () => false,
  },
  revision: {
    units: /^(?:px|em|rem|cqi|vh|vw|vmin|vmax|deg|ch|fr|pt|s|ms)$/,
    functions:
      /^(?:var|clamp|min|max|calc|rgba?|hsla?|oklch|(?:repeating-)?(?:radial|linear)-gradient|rotate|translate|scale|repeat|minmax)$/,
    identifier: revisionIdentifier,
    string: (value: string) =>
      fontFamilies.includes(value) || !/[\p{L}\p{N}@]/u.test(value),
  },
};
function privateValue(
  node: CssNode,
  mode: keyof typeof modes,
  keyword: (node: CssNode) => boolean,
) {
  const policy = modes[mode];
  switch (node.type) {
    case 'String':
      return !policy.string(node.value);
    case 'Identifier':
      return !policy.identifier(node.name, keyword(node));
    case 'Function':
      return !policy.functions.test(node.name);
    case 'Dimension':
      return !policy.units.test(node.unit);
    case 'Hash':
      return !/^[a-f0-9]{3,8}$/i.test(node.value);
    default:
      return !['Value', 'Percentage', 'Number', 'Operator'].includes(node.type);
  }
}

const contactDigits = /\d{7}/;
export function privateDeclaration(
  item: Declaration,
  mode: 'hint' | 'revision',
) {
  if (contactDigits.test(generate(item.value))) return true;
  const grammar = lexer.matchProperty(item.property, item.value);
  return !!find(item.value, (node) =>
    privateValue(
      node,
      mode,
      (node) => !!grammar.matched && grammar.isKeyword(node),
    ),
  );
}

const responsiveWords = new Set(
  'screen print all and or not only tw-page min-width max-width min-height max-height width height orientation landscape portrait prefers-reduced-motion reduce no-preference px em rem cqi'.split(
    ' ',
  ),
);
const conditions = new Set([
  ...responsiveWords,
  'display',
  'grid',
  'flex',
  'tw-invitation-root',
]);
export function privateCondition(query: string, mode: keyof typeof modes) {
  const words = mode === 'hint' ? responsiveWords : conditions;
  return (
    contactDigits.test(query) ||
    !/^[a-z0-9() .,<>=:-]+$/.test(query) ||
    query.split(/[^a-z-]+/).some((word) => word && !words.has(word))
  );
}
