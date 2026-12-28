import { lexer } from 'css-tree';
import { fontFamilies } from '@/components/invitation/fonts';

export type Warning = { code: string; message: string };
export const defaultTokens: Record<string, string> = {
  '--tw-bg': '#faf7f1',
  '--tw-surface': '#ffffff',
  '--tw-ink': '#292820',
  '--tw-ink-muted': '#655e52',
  '--tw-accent': '#545f43',
  '--tw-accent-ink': '#ffffff',
  '--tw-border': '#d9d4c7',
  '--tw-radius': '12px',
  '--tw-font-display': 'Cormorant Garamond',
  '--tw-font-body': 'Plus Jakarta Sans',
  '--tw-font-script': 'Pinyon Script',
};
const fontStacks = new Map([
  ['--tw-font-display', 'serif'],
  ['--tw-font-body', 'sans-serif'],
  ['--tw-font-script', 'cursive'],
]);
export const fontTokens = Array.from(fontStacks.keys());
function validRadius(value: string) {
  if (value === '0') return true;
  const match = /^(\d+(?:\.\d+)?|\.\d+)(px|rem|em|%)$/.exec(value);
  return (
    value.length <= 100 &&
    !!match &&
    Number(match[1]) <= ({ px: 128, rem: 8, em: 8, '%': 100 }[match[2]] ?? 0)
  );
}
function validColor(value: string) {
  return (
    value.length <= 100 &&
    /^(?:#[a-f0-9]{3,8}|(?:rgba?|hsla?|oklch)\([\d.%+\s,/-]*(?:deg[\d.%+\s,/-]*)?\))$/i.test(
      value,
    ) &&
    !!lexer.matchType('color', value).matched
  );
}

const validators = new Map(
  Object.keys(defaultTokens).map((key) => [key, validColor]),
);
validators.set('--tw-radius', validRadius);
for (const key of fontTokens) validators.set(key, () => true);

export function compileTokens(
  supplied: Record<string, string> = {},
  families: string[] = [],
  warnings: Warning[],
) {
  const tokens = { ...defaultTokens };
  for (const [key, value] of Object.entries(supplied)) {
    if (typeof value !== 'string' || !validators.get(key)?.(value)) return null;
    if (fontTokens.includes(key)) continue;
    tokens[key] = value;
  }
  if (families.length > 3)
    warnings.push({
      code: 'font_limit',
      message: 'Only the first three font families are used.',
    });
  const googleFonts = fontTokens.map((key, i) => {
    const family = supplied[key] ?? families[i] ?? defaultTokens[key];
    if (fontFamilies.includes(family)) tokens[key] = family;
    else
      warnings.push({
        code: 'font_fallback',
        message: 'Unknown font for ' + key + '. Using ' + tokens[key] + '.',
      });
    return tokens[key];
  });
  const properties = Object.entries(tokens).map(([key, value]) => {
    const stack = fontStacks.get(key);
    return key + ':' + (stack ? '"' + value + '",' + stack : value);
  });
  return {
    tokens,
    googleFonts,
    css: '.tw-invitation-root{' + properties.join(';') + '}',
  };
}
