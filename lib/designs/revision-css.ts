import {
  contrastContext,
  validOverride,
  targetOf,
  effectiveRules,
} from './contrast';
import type { ThemeConfig } from './theme-config';
import {
  find,
  generate,
  parse,
  walk,
  List,
  type CssNode,
  type Rule,
  type Declaration,
} from 'css-tree';
import { privateDeclaration, privateCondition } from './style-privacy';
import { hookSelectors, slots } from './hooks';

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
function omit(node: CssNode) {
  switch (node.type) {
    case 'Rule':
      return !!find(node.prelude, unknownSelector);
    case 'Declaration':
      return privateDeclaration(node, 'revision');
    case 'Atrule': {
      if (
        !node.prelude ||
        !['media', 'container', 'scope', 'supports'].includes(node.name)
      )
        return true;
      return privateCondition(generate(node.prelude), 'revision');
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

// Split only where the surviving selectors change. Keeping adjacent
// declarations together also preserves shorthand and longhand order.
function retainedRules(
  rule: Rule,
  keep: (target: string, node: Declaration) => boolean,
) {
  const rules = new List<CssNode>();
  if (rule.prelude.type !== 'SelectorList') return rules;
  let previous = '';
  for (const node of rule.block.children) {
    if (node.type !== 'Declaration') continue;
    const children = rule.prelude.children.filter((selector) =>
      keep(targetOf(selector), node),
    );
    if (children.isEmpty) continue;
    const prelude = { ...rule.prelude, children };
    const selectors = generate(prelude);
    if (rules.last?.type === 'Rule' && selectors === previous) {
      rules.last.block.children.appendData(node);
    } else {
      rules.appendData({
        ...rule,
        prelude,
        block: {
          ...rule.block,
          children: new List<CssNode>().appendData(node),
        },
      });
      previous = selectors;
    }
  }
  return rules;
}

// Keep verified overrides the stylist omitted or changed without a request.
// Revalidate the combined stylesheet before saving, including its cascade.
export function retainedCss(
  previous: string,
  next: string,
  art: {
    tokens: Record<string, string>;
    themeConfig: ThemeConfig;
    cssChanges?: string[];
  },
) {
  const ast = parse(previous, { parseCustomProperty: true });
  const proposal = parse(next, { parseCustomProperty: true });
  if (ast.type !== 'StyleSheet' || proposal.type !== 'StyleSheet')
    throw Error();
  const proposed = effectiveRules(proposal);
  const original = effectiveRules(ast);
  const context = contrastContext(ast, art.tokens, art.themeConfig);
  const requested = new Set(art.cssChanges);
  walk(ast, {
    visit: 'Rule',
    enter(rule, item, list) {
      const conditional = !!this.atrule;
      const retained = retainedRules(rule, (target, node) => {
        if (requested.has(target + ' ' + node.property)) return false;
        if (!validOverride(node, target, context)) return false;
        if (conditional) return true;
        if (original.get(target)?.get(node.property) !== node) return false;
        const replacement = proposed.get(target)?.get(node.property);
        return !replacement || generate(node) !== generate(replacement);
      });
      list.replace(item, retained);
      return walk.skip;
    },
  });
  return generate(ast);
}
