import {
  find,
  generate,
  lexer,
  type CssNode,
  type Declaration,
  type Selector,
  type AttributeSelector,
} from 'css-tree';
import type { Warning } from './tokens';
import { aiVariables, typedDeclaration } from './css-values';
import { slots } from './hooks';

function approvedAttribute(node: AttributeSelector) {
  if (node.name.name !== 'data-slot')
    return (
      safeAttributes.test(node.name.name) &&
      (node.matcher === null || node.matcher === '=')
    );
  const slot = node.value;
  if (node.matcher !== '=' || node.flags || !slot) return false;
  return slots.includes(slot.type === 'String' ? slot.value : slot.name);
}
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
      return !approvedAttribute(node);
    default:
      return false;
  }
}

export function safeTree(node: CssNode) {
  return (
    !find(node, forbidden) &&
    !/(?:\\|<\/?[a-z!]|(?:data|javascript|vbscript)\s*:)/i.test(generate(node))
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
const unsafeProperties = /^(?:behavior|-moz-binding|--)/;

function declarationWarning(property: string, safe: boolean): Warning {
  const unsafe =
    !safe || unsafeProperties.test(property) || allowedValues.has(property);
  return unsafe
    ? {
        code: 'removed_declaration',
        message: 'Removed an invalid or unsafe declaration.',
      }
    : {
        code: 'unsupported_declaration',
        message: 'Removed an unsupported declaration.',
      };
}

export function declaration(
  node: Declaration,
  warnings: Warning[],
  values = new Map<string, string>(),
) {
  const priority = priorities.get(
    typeof node.important === 'string'
      ? node.important.toLowerCase()
      : node.important,
  );
  const property = node.property.toLowerCase();
  if (priority === undefined) {
    warnings.push(declarationWarning(property, false));
    return '';
  }
  const safe = safeTree(node.value);
  if (!safe || !typedDeclaration(property, node.value, values)) {
    warnings.push(declarationWarning(property, safe));
    return '';
  }
  let value = generate(node.value);
  const allowed = allowedValues.get(property);
  if (allowed && !allowed.test(value)) {
    warnings.push(declarationWarning(property, false));
    return '';
  }
  if (property === 'z-index' && Number(value) > 40) {
    warnings.push({
      code: 'z_index_clamped',
      message: 'Clamped z-index to 40.',
    });
    value = '40';
  }
  return property + ':' + value + priority;
}
export function declarationPolicy(ast: CssNode, warnings: Warning[]) {
  const variables = aiVariables(ast);
  return (child: CssNode) => {
    if (child.type !== 'Declaration') {
      warnings.push({
        code: 'removed_declaration',
        message: 'Removed an invalid or unsafe declaration.',
      });
      return '';
    }
    return declaration(child, warnings, variables);
  };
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
