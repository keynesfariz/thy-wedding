import {
  find,
  generate,
  lexer,
  type CssNode,
  type Declaration,
  type Selector,
} from 'css-tree';
import { defaultTokens, type Warning } from './tokens';

const constants = new Map(Object.entries(defaultTokens));
for (const media of ['hero-photo', 'banner-photo', 'logo-url'])
  constants.set('--tw-' + media, 'url(placeholder)');
const safeAttributes =
  /^(?:data-(?:open|active|state|page)|aria-(?:current|expanded|selected|checked|pressed|disabled|hidden)|disabled|checked|type|role)$/i;
function forbidden(node: CssNode) {
  switch (node.type) {
    case 'Raw':
    case 'Url':
    case 'NestingSelector':
      return true;
    case 'Function':
      return /^(?:.*image(?:-set)?|url|src|attr|expression|paint|element)$/i.test(
        node.name,
      );
    case 'AttributeSelector':
      return (
        !safeAttributes.test(node.name.name) ||
        !(node.matcher === null || node.matcher === '=')
      );
    default:
      return false;
  }
}

export function safeTree(node: CssNode) {
  return (
    !find(node, forbidden) &&
    !/(?:\\|<\/|(?:data|javascript|vbscript)\s*:)/i.test(generate(node))
  );
}

const allowedValues = new Map([
  ['position', /^(?:absolute|relative|static|sticky)$/i],
  ['z-index', /^(?:auto|[+-]?\d+)$/i],
]);
const priorities = new Map<boolean | string, string>([
  [true, '!important'],
  [false, ''],
  ['important', '!important'],
]);
export function declaration(node: Declaration, warnings: Warning[]) {
  const priority = priorities.get(
    typeof node.important === 'string'
      ? node.important.toLowerCase()
      : node.important,
  );
  if (priority === undefined) return '';
  const property = node.property.toLowerCase();
  if (!/^(?!behavior$)[a-z][a-z-]*$/.test(property) || !safeTree(node.value))
    return '';
  let value = generate(node.value);
  if (allowedValues.get(property)?.test(value) === false) return '';
  if (property === 'z-index' && Number(value) > 40) {
    warnings.push({
      code: 'z_index_clamped',
      message: 'Clamped z-index to 40.',
    });
    value = '40';
  }
  // The grammar matcher does not resolve var(). Check a copy with typed values.
  const check = value.replace(
    /var\((--tw-[a-z-]+)\)/g,
    (original, key) => constants.get(key) ?? original,
  );
  if (!lexer.matchProperty(property, check).matched) return '';
  return property + ':' + value + priority;
}
const root = '.tw-invitation-root';
export function scopeSelector(selector: Selector) {
  if (
    !safeTree(selector) ||
    !lexer.matchType('selector-list', generate(selector)).matched
  )
    return null;
  const parts = selector.children.toArray();
  if (parts[0].type === 'Combinator') return null;
  const rooted = generate(parts[0]) === root;
  const firstCombinator = parts.find((item) => item.type === 'Combinator');
  if (rooted && firstCombinator && /^[+~]$/.test(firstCombinator.name))
    return null;
  const target = parts.slice(
    parts.findLastIndex((item) => item.type === 'Combinator') + 1,
  );
  const hero = target.some(
    (item) => item.type === 'IdSelector' && item.name === 'tw-hero',
  );
  const css = generate(selector);
  return { css: rooted ? css : root + ' ' + css, hero };
}
