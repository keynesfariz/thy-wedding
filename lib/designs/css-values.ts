import { clone, generate, lexer, walk, type CssNode } from 'css-tree';
import { defaultTokens } from './tokens';

const constants = new Map(Object.entries(defaultTokens));
for (const media of ['hero-photo', 'banner-photo', 'logo-url'])
  constants.set('--tw-' + media, 'url(placeholder)');

const aiName = /^--tw-ai-[a-z][a-z0-9-]*$/;
const scalarTypes = ['color', 'length-percentage', 'number', 'angle'];
// Restrict definitions to typed scalars with no indirection. Multiple distinct
// definitions of a name cannot be checked statically at each point of use.
export function aiVariables(ast: CssNode) {
  const values = new Map<string, string>();
  walk(ast, {
    visit: 'Declaration',
    enter(node) {
      if (!aiName.test(node.property)) return;
      const value = generate(node.value);
      const valid =
        value.length <= 100 &&
        !/[\\]|var\(|url\(|attr\(|env\(/i.test(value) &&
        scalarTypes.some((type) => lexer.matchType(type, value).matched);
      const prior = values.get(node.property);
      values.set(
        node.property,
        valid && (prior === undefined || prior === value) ? value : '',
      );
    },
  });
  return values;
}

export function resolvedValue(
  node: CssNode,
  values: Map<string, string>,
  fallback = false,
) {
  const copy = clone(node);
  walk(copy, {
    visit: 'Function',
    leave(fn, item) {
      if (fn.name !== 'var') return;
      const [key, , alternative] = fn.children.toArray();
      if (key.type !== 'Identifier') return;
      const value = values.get(key.name) ?? constants.get(key.name);
      if (!value) return;
      const replacement =
        alternative && fallback ? generate(alternative) : value;
      if (replacement) item.data = { type: 'Raw', value: replacement };
    },
  });
  return generate(copy);
}

export function typedDeclaration(
  property: string,
  node: CssNode,
  values: Map<string, string>,
) {
  const value = generate(node);
  if (aiName.test(property)) return values.get(property) === value && !!value;
  if (!/^(?!behavior$)[a-z][a-z-]*$/.test(property)) return false;
  if (!value.includes('var('))
    return !!lexer.matchProperty(property, value).matched;
  const resolved = resolvedValue(node, values);
  if (!lexer.matchProperty(property, resolved).matched) return false;
  const fallback = resolvedValue(node, values, true);
  return (
    fallback === resolved || !!lexer.matchProperty(property, fallback).matched
  );
}
