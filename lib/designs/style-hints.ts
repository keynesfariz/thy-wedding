import { generate, parse, type CssNode, type Rule } from 'css-tree';
import { declaration } from './css-policy';
import { privateDeclaration, privateCondition } from './style-privacy';
import { hookSelectors } from './hooks';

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
    if (privateDeclaration(item, 'hint')) return [];
    const value = declaration(item, []);
    return value ? [value] : [];
  });

  return props.length ? selector + '{' + props.join(';') + '}' : '';
}
function hint(node: CssNode): string {
  if (node.type === 'Rule') return ruleHint(node);
  if (node.type !== 'Atrule' || !node.block || !node.prelude) return '';
  const prelude = generate(node.prelude);
  const body = node.block.children.toArray().map(hint).join('');
  if (!['media', 'container'].includes(node.name)) return '';
  if (privateCondition(prelude, 'hint')) return '';
  return body ? '@' + node.name + ' ' + prelude + '{' + body + '}' : '';
}
export function styleHints(css: string) {
  const ast = parse(css);
  return ast.type === 'StyleSheet'
    ? ast.children.toArray().map(hint).join('')
    : '';
}
