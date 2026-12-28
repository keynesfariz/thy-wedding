import {
  checkRules,
  checkSize,
  checkBalance,
  BudgetExceeded,
  CssSyntaxError,
} from './css-budget';
import {
  parse,
  generate,
  type CssNode,
  type Rule,
  type Atrule,
  type List,
} from 'css-tree';
import { compileTokens, type Warning } from './tokens';
import { declarationPolicy, safeTree, scopeSelector } from './css-policy';
type Input = {
  tokens?: Record<string, string>;
  googleFonts?: string[];
  cssOverrides: string;
};
type State = {
  validate: ReturnType<typeof declarationPolicy>;
  total: number;
  warnings: Warning[];
  rules: number;
  hero: boolean;
};

function drop(state: State, reason: string) {
  state.warnings.push({
    code: 'removed_' + reason,
    message: 'Removed an invalid or unsafe ' + reason + '.',
  });
  return '';
}
function style(node: Rule, state: State, animation: boolean) {
  if (node.prelude.type !== 'SelectorList') return drop(state, 'selector');
  let hero = false;
  const selectors = node.prelude.children
    .toArray()
    .map((part) => {
      if (animation) {
        const stop = generate(part);
        return /^(?:from|to)$/i.test(stop) ||
          (/^\+?(?:\d*\.)?\d+%$/.test(stop) && Number.parseFloat(stop) <= 100)
          ? stop
          : drop(state, 'stop');
      }
      const scoped = part.type === 'Selector' && scopeSelector(part);
      if (!scoped) return drop(state, 'selector');
      hero ||= scoped.hero;
      return scoped.css;
    })
    .filter(Boolean);
  if (!selectors.length) return '';
  const body = node.block.children
    .toArray()
    .map((child) => state.validate(child) || drop(state, 'declaration'))
    .filter(Boolean);
  if (!body.length) return '';
  state.total++;
  if (!animation) {
    state.rules++;
    state.hero ||= hero;
  }
  return selectors.join(',') + '{' + body.join(';') + '}';
}

function group(node: Atrule, state: State): string {
  const name = node.name.toLowerCase();
  if (
    !['scope', 'media', 'container', 'supports', 'keyframes'].includes(name) ||
    !node.block ||
    !node.prelude ||
    !safeTree(node.prelude)
  )
    return drop(state, 'at-rule');
  const prelude = generate(node.prelude);
  if (name === 'scope' && prelude !== '(.tw-invitation-root)')
    return drop(state, 'at-rule');
  const css = stylesheet(node.block.children, state, name === 'keyframes');
  return css ? '@' + name + ' ' + prelude + '{' + css + '}' : '';
}
function stylesheet(
  children: List<CssNode>,
  state: State,
  animation = false,
): string {
  return children
    .toArray()
    .map((node) => {
      if (node.type === 'Rule') return style(node, state, animation);
      if (node.type === 'Atrule' && !animation) return group(node, state);
      return node.type === 'Comment' ? '' : drop(state, 'syntax');
    })
    .join('');
}

type FailureCode =
  | 'css_parse_error'
  | 'insufficient_rules'
  | 'missing_hero_rule'
  | 'budget_exceeded';
export function sanitizeDesign(input: Input) {
  const warnings: Warning[] = [];
  const failure = (code: FailureCode, message: string) => ({
    ok: false as const,
    code,
    message,
    warnings,
  });
  try {
    checkSize(input.cssOverrides);
    checkBalance(input.cssOverrides);
    const compiled = compileTokens(input.tokens, input.googleFonts, warnings);
    if (!compiled) return failure('css_parse_error', 'Invalid token value.');
    const ast = parse(input.cssOverrides, {
      onParseError(error) {
        const reason = /^[a-zA-Z ,]+ is expected$/.test(error.message)
          ? error.message
          : 'Unexpected input';
        throw new CssSyntaxError(
          reason + ' at line ' + error.line + ', column ' + error.column,
        );
      },
      parseCustomProperty: true,
    });
    if (ast.type !== 'StyleSheet') throw Error();
    checkRules(ast);
    const state = {
      validate: declarationPolicy(ast, warnings),
      total: 1,
      rules: 0,
      hero: false,
      warnings,
    };
    const sanitizedCss = compiled.css + stylesheet(ast.children, state);
    checkSize(sanitizedCss);
    if (state.total > 600) throw new BudgetExceeded();
    if (state.rules < 10)
      return failure(
        'insufficient_rules',
        'Include at least ten valid style rules.',
      );
    if (!state.hero) return failure('missing_hero_rule', 'Style #tw-hero.');
    return {
      ok: true as const,
      tokens: compiled.tokens,
      googleFonts: compiled.googleFonts,
      warnings,
      sanitizerVersion: 'css-tree-v1',
      sanitizedCss,
    };
  } catch (error) {
    if (error instanceof BudgetExceeded)
      return failure(
        'budget_exceeded',
        'Use at most 128 KiB, 600 rules including tokens, and four selector levels.',
      );
    return failure(
      'css_parse_error',
      error instanceof CssSyntaxError ? error.message : 'Check CSS syntax.',
    );
  }
}
