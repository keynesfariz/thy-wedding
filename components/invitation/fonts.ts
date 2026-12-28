import catalog from './google-fonts.json' with { type: 'json' };

const fonts = catalog.families;
export const fontFamilies = Object.keys(fonts);
export function fontStylesheet(requested: readonly string[]) {
  const families = Object.entries(fonts)
    .filter(([name]) => requested.includes(name))
    .slice(0, 3)
    .map(([name, weights]) => 'family=' + name.replaceAll(' ', '+') + weights);
  return families.length
    ? 'https://fonts.googleapis.com/css2?' +
        families.join('&') +
        '&display=swap'
    : null;
}
