import {
  generate,
  type Selector,
  tokenize,
  tokenTypes as t,
  walk,
  type CssNode,
} from 'css-tree';

export class CssSyntaxError extends SyntaxError {}
export class BudgetExceeded extends Error {}
export function checkSize(css: string) {
  if (new TextEncoder().encode(css).length > 128 * 1024)
    throw new BudgetExceeded();
}

const pairs = new Map([
  [t.Function, t.RightParenthesis],
  [t.LeftParenthesis, t.RightParenthesis],
  [t.LeftSquareBracket, t.RightSquareBracket],
  [t.LeftCurlyBracket, t.RightCurlyBracket],
]);
// CSS parsers auto-close truncated input at EOF. Reject incomplete drafts.
export function checkBalance(css: string) {
  function invalid(message: string, offset: number): never {
    const lines = css.slice(0, offset).split(/\r\n?|\n/);
    throw new CssSyntaxError(
      message +
        ' at line ' +
        lines.length +
        ', column ' +
        (lines.at(-1)!.length + 1),
    );
  }
  const stack: number[] = [];
  const closers = new Set(pairs.values());
  tokenize(css, (kind, start, end) => {
    if (stack.length > 64) throw new BudgetExceeded();
    if (pairs.has(kind)) stack.push(pairs.get(kind)!);
    if (closers.has(kind) && stack.pop() !== kind)
      invalid('Mismatched closing delimiter', start);
    if (kind === t.Comment && css.slice(end - 2, end) !== '*/')
      invalid('Unclosed comment', start);
    if (kind === t.String && css[start] !== css[end - 1])
      invalid('Unclosed string', start);
  });
  if (stack.length) invalid('Missing closing delimiter', css.length);
}

const root = '.tw-invitation-root';
function normalizeRoots(selector: Selector) {
  walk(selector, (part) => {
    if (
      (part.type === 'TypeSelector' && /^(?:html|body)$/i.test(part.name)) ||
      (part.type === 'PseudoClassSelector' &&
        part.name.toLowerCase() === 'root')
    ) {
      Object.assign(part, {
        type: 'ClassSelector',
        name: 'tw-invitation-root',
      });
    }
  });
  const parts = selector.children.toArray();
  let start = 0;
  while (
    parts.length - start >= 3 &&
    generate(parts[start]) === root &&
    /^[ >]$/.test(generate(parts[start + 1])) &&
    generate(parts[start + 2]) === root
  ) {
    start += 2;
    selector.children.shift();
    selector.children.shift();
  }
}

export function checkRules(ast: CssNode) {
  let count = 0,
    depth = 0;
  walk(ast, {
    enter(node: CssNode) {
      if (node.type === 'Rule') {
        if (++count > 600) throw new BudgetExceeded();
        if (node.prelude.type === 'SelectorList')
          node.prelude.children.forEach((part) => {
            if (part.type === 'Selector') normalizeRoots(part);
          });
      }
      if (node.type === 'Rule' || node.type === 'Selector') depth++;
      if (node.type !== 'Selector') return;
      const scoped = generate(node.children.first!) === root;
      const steps = node.children
        .toArray()
        .filter((item) => item.type === 'Combinator').length;
      if (depth - 1 + steps - Number(scoped) > 4) throw new BudgetExceeded();
    },
    leave(node: CssNode) {
      if (node.type === 'Rule' || node.type === 'Selector') depth--;
    },
  });
}
