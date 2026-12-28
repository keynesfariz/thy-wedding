import type { ThemeConfig } from './theme-config';
import { contrastContext, unreadableTarget, effectiveRules } from './contrast';
import { repairPalette } from './palette';
import {
  find,
  generate,
  parse,
  type Declaration,
  type StyleSheet,
} from 'css-tree';
import { hooks } from './hooks';
import { sanitizeDesign } from './sanitize';

const defaults = new Map([
  [
    '.tw-faq-question',
    new Set(['font-weight:600', 'font-size:0.98rem', 'line-height:1.4']),
  ],
  [
    '.tw-bank-card',
    new Set(['border-radius:var(--tw-radius)', 'padding:1.45rem']),
  ],
  [
    '.tw-rsvp-occasion-card',
    new Set(['border-radius:var(--tw-radius)', 'padding:1.15rem']),
  ],
]);
function visible(
  target: string,
  item: Declaration,
  context: ReturnType<typeof contrastContext>,
) {
  if (
    !/^(?:color|background|border|font|text|letter-spacing|line-height|padding|box-shadow|outline)/.test(
      item.property,
    )
  )
    return false;
  if (defaults.get(target)?.has(item.property + ':' + generate(item.value)))
    return false;
  const value = context.resolve(item.value);
  if (/^(?:inherit|initial|unset|revert|none|normal|transparent)$/i.test(value))
    return false;
  return value
    .split(/\s+/)
    .some((part) => !/^[+-]?(?:0+(?:\.0*)?|\.0+)(?:[a-z]+|%)?$/i.test(part));
}
function missingStyles(
  ast: StyleSheet,
  context: ReturnType<typeof contrastContext>,
) {
  const styled = new Set<string>();
  for (const [target, declarations] of effectiveRules(ast)) {
    if (
      [...declarations.values()].some((item) => visible(target, item, context))
    )
      styled.add(target);
  }
  return Object.entries(hooks)
    .filter(
      ([, selectors]) =>
        !selectors.split(/\s+/).some((selector) => styled.has(selector)),
    )
    .map(([group]) => group);
}

export function sanitizeGeneratedDesign(
  input: Parameters<typeof sanitizeDesign>[0] & {
    themeConfig?: Partial<ThemeConfig>;
  },
) {
  const tokens = repairPalette(input.tokens ?? {}, input.themeConfig?.cards);
  if (!tokens)
    return {
      ok: false as const,
      code: 'invalid_palette',
      message: 'Use opaque RGB hex palette colors for WCAG AA contrast.',
      warnings: [],
    };
  const result = sanitizeDesign({ ...input, tokens });
  if (!result.ok) return result;
  const ast = parse(result.sanitizedCss, { parseCustomProperty: true });
  if (ast.type !== 'StyleSheet') throw Error();
  ast.children.shift(); // The compiled tokens do not count as shell coverage.
  const losses = result.warnings.filter(
    (warning) => warning.code !== 'font_fallback',
  );
  if (losses.length)
    return {
      ok: false as const,
      code: 'unsafe_css',
      message:
        'Unsupported CSS. ' +
        [...new Set(losses.map((warning) => warning.message))].join(' ') +
        ' Use flat, scoped rules without external resources or nesting.',
      warnings: result.warnings,
    };
  const fontOverride = find(
    ast,
    (node) =>
      node.type === 'Declaration' &&
      node.property === 'font-family' &&
      !/^var\(--tw-font-(?:display|body|script)\)$/.test(generate(node.value)),
  );
  if (fontOverride)
    return {
      ok: false as const,
      code: 'invalid_font',
      message:
        'Use only the verified display, body and script font variables for font-family.',
      warnings: result.warnings,
    };
  const context = contrastContext(ast, result.tokens, input.themeConfig);
  const missing = missingStyles(ast, context);
  if (missing.length)
    return {
      ok: false as const,
      code: 'missing_styles',
      message:
        'Missing styles for ' +
        missing.join(', ') +
        '. Use direct hooks from the manifest.',
      warnings: result.warnings,
    };
  const invalid = unreadableTarget(ast, context);
  if (invalid)
    return {
      ok: false as const,
      code: 'invalid_contrast',
      message:
        'Check contrast and controls on ' +
        invalid +
        '. Use palette text on bg/surface, accent-ink on accent, visible borders and focus. Avoid unsupported layout or motion.',
      warnings: result.warnings,
    };
  return result;
}
