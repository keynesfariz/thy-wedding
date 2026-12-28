import { find, generate, parse, type CssNode, type Rule } from 'css-tree';
import { declaration } from './css-policy';
import { defaultTokens } from './tokens';
import { hookSelectors } from './hooks';

function privateValue(node: CssNode) {
  switch (node.type) {
    case 'Dimension':
      return !/^(?:px|em|rem|cqi|vh|vw|deg)$/.test(node.unit);
    case 'Hash':
      return !/^[a-f0-9]{3,8}$/i.test(node.value);
    case 'Function':
      return !/^(?:var|clamp|min|max|calc|rgba?|hsla?|oklch)$/.test(node.name);
    case 'Identifier':
      return (
        !Object.hasOwn(defaultTokens, node.name) &&
        !/^(?:center|left|right|block|flex|grid|solid|auto|none|transparent)$/.test(
          node.name,
        )
      );
    default:
      return !['Value', 'Percentage', 'Number', 'Operator'].includes(node.type);
  }
}

// Copy style hints only. Authored comments, strings, names and arbitrary selectors are private.
function ruleHint(node: Rule) {
  const selector = generate(node.prelude);
  if (!selector.split(/[ ,]+/).every((part) => hookSelectors.includes(part)))
    return '';
  const props = node.block.children.toArray().flatMap((item) => {
    if (
      item.type !== 'Declaration' ||
      !/^(?:color|background(?:-color)?|font-size|line-height|(?:padding|margin)(?:-(?:block|inline|top|bottom|left|right))?|(?:row-|column-)?gap|border(?:-radius)?|text-align|display)$/.test(
        item.property,
      )
    )
      return [];
    if (find(item.value, privateValue)) return [];
    const value = declaration(item, []);
    return value ? [value] : [];
  });

  return props.length ? selector + '{' + props.join(';') + '}' : '';
}
const responsiveWords = new Set(
  'screen print all and or not only tw-page min-width max-width min-height max-height width height orientation landscape portrait prefers-reduced-motion reduce no-preference px em rem cqi'.split(
    ' ',
  ),
);
function hint(node: CssNode): string {
  if (node.type === 'Rule') return ruleHint(node);
  if (node.type !== 'Atrule' || !node.block || !node.prelude) return '';
  const prelude = generate(node.prelude);
  const body = node.block.children.toArray().map(hint).join('');
  if (!['media', 'container'].includes(node.name)) return '';
  if (!/^[a-z0-9() .,<>=:-]+$/.test(prelude)) return '';
  if (
    !prelude
      .split(/[^a-z-]+/)
      .filter(Boolean)
      .every((word) => responsiveWords.has(word))
  )
    return '';
  return body ? '@' + node.name + ' ' + prelude + '{' + body + '}' : '';
}
export function styleHints(css: string) {
  const ast = parse(css);
  return ast.type === 'StyleSheet'
    ? ast.children.toArray().map(hint).join('')
    : '';
}
