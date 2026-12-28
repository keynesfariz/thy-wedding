import { unreadableTarget, targetsOf } from './contrast';
import { repairPalette } from './palette';
import { find, generate, parse, type Rule, type StyleSheet } from 'css-tree';
import { hooks } from './hooks';
import { sanitizeDesign } from './sanitize';

function targets(rule: Rule) {
  const visible = rule.block.children.some(
    (item) =>
      item.type === 'Declaration' &&
      !/^(?:inherit|initial|unset|revert|none|normal|0)$/.test(
        generate(item.value),
      ) &&
      /^(?:color|background|border|font|text|letter-spacing|line-height|padding|box-shadow|outline)/.test(
        item.property,
      ),
  );
  return visible ? targetsOf(rule) : [];
}
function missingStyles(ast: StyleSheet) {
  const styled = new Set(
    ast.children
      .toArray()
      .flatMap((node) => (node.type === 'Rule' ? targets(node) : [])),
  );
  return Object.entries(hooks)
    .filter(
      ([, selectors]) =>
        !selectors.split(/\s+/).some((selector) => styled.has(selector)),
    )
    .map(([group]) => group);
}

export function sanitizeGeneratedDesign(
  input: Parameters<typeof sanitizeDesign>[0],
) {
  const tokens = repairPalette(input.tokens ?? {});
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
  const missing = missingStyles(ast);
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
  const invalid = unreadableTarget(ast, result.tokens);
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
