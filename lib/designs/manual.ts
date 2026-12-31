import { z } from 'zod';
import { partialThemeConfigSchema, type ThemeConfig } from './theme-config';
import { generate, parse } from 'css-tree';
import { checkBalance, checkSize } from './css-budget';
import { defaultTokens, fontTokens } from './tokens';
import { sanitizeDesign } from './sanitize';

type Style = Parameters<typeof sanitizeDesign>[0];

export function validateManualStyle(input: Style) {
  const result = sanitizeDesign(input);
  if (!result.ok) return result;
  const { warnings } = result;
  if (
    warnings.some(({ code }) => code.startsWith('font_')) ||
    input.googleFonts?.some((family, i) => family !== result.googleFonts[i])
  )
    return {
      ok: false as const,
      code: 'fonts',
      message:
        'Use approved fonts matching the display, body and script tokens.',
      warnings,
    };
  if (warnings.some(({ code }) => code.startsWith('removed_')))
    return {
      ok: false as const,
      code: 'removed',
      message:
        'Check CSS selectors and declarations. Remove external resources, imports and unsupported rules.',
      warnings,
    };
  return result;
}

export const structuredStyle = z.strictObject({
  themeConfig: partialThemeConfigSchema,
  tokens: z.record(z.string(), z.string()),
  googleFonts: z.array(z.string()).max(3),
  cssOverrides: z.string(),
});

type CurrentStyle = {
  tokens: Record<string, string>;
  themeConfig: ThemeConfig;
};

const UNESCAPED_CSS_ATTR_QUOTES =
  /\[([a-zA-Z][\w-]*)\s*=\s*"([^"\\\r\n]*)"(\s+[iIsS])?\]/g;

function parseExternalJson(
  raw: string,
): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    const repaired = raw.replace(UNESCAPED_CSS_ATTR_QUOTES, '[$1=\\"$2\\"$3]');
    if (repaired === raw) return { ok: false };
    try {
      return { ok: true, value: JSON.parse(repaired) };
    } catch {
      return { ok: false };
    }
  }
}

function readCss(raw: string, current: CurrentStyle) {
  const tokens = { ...current.tokens };
  const plain = { ...current, cssOverrides: raw, googleFonts: [] };
  if (!raw.includes(':root') || !raw.includes('--tw-')) return plain;
  try {
    checkSize(raw);
    checkBalance(raw);
    const ast = parse(raw, {
      onParseError(error) {
        throw error;
      },
    });
    if (ast.type !== 'StyleSheet') return plain;
    let extracted = false;
    ast.children.forEach((rule, item, list) => {
      if (rule.type !== 'Rule' || generate(rule.prelude) !== ':root') return;
      rule.block.children.forEach((node, child, declarations) => {
        if (
          node.type !== 'Declaration' ||
          !Object.hasOwn(defaultTokens, node.property)
        )
          return;
        const value = generate(node.value).trim();
        tokens[node.property] = fontTokens.includes(node.property)
          ? value
              .split(',')[0]
              .trim()
              .replace(/^(['"])(.*)\1$/, '$2')
          : value;
        extracted = true;
        declarations.remove(child);
      });
      if (rule.block.children.isEmpty) list.remove(item);
    });
    if (extracted) return { ...plain, tokens, cssOverrides: generate(ast) };
  } catch {
    // Let the normal sanitizer report syntax and budget errors against the original text.
  }
  return plain;
}

function readOutput(raw: string, current: CurrentStyle) {
  if (!raw.trimStart().startsWith('{')) return readCss(raw, current);
  const decoded = parseExternalJson(raw);
  if (!decoded.ok) {
    return {
      field: '',
      code: 'json',
      message: 'Paste valid JSON without Markdown or paste plain CSS.',
    };
  }
  const parsed = structuredStyle.safeParse(decoded.value);
  if (!parsed.success) {
    const field = parsed.error.issues[0].path.join('.');
    return {
      code: 'fields',
      field,
      message: field
        ? 'Check ' + field + ' against the choices in the copied prompt.'
        : 'Include only themeConfig, tokens, googleFonts and cssOverrides.',
    };
  }
  const { themeConfig, tokens, googleFonts, cssOverrides } = parsed.data;
  const fonts = Object.fromEntries(
    googleFonts.map((family, i) => [fontTokens[i], family]),
  );
  return {
    themeConfig: { ...current.themeConfig, ...themeConfig },
    tokens: { ...current.tokens, ...fonts, ...tokens },
    googleFonts,
    cssOverrides,
  };
}

export function validateExternalOutput(raw: string, current: CurrentStyle) {
  const input = readOutput(raw, current);
  if (input.message !== undefined)
    return {
      ok: false as const,
      code: input.code,
      field: input.field,
      message: input.message,
      warnings: [],
    };
  const result = validateManualStyle(input);
  if (!result.ok) return result;
  return {
    ...result,
    themeConfig: input.themeConfig,
    cssOverrides: input.cssOverrides,
  };
}
