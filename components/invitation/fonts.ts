const serif = ':ital,wght@0,400;0,500;0,600;1,400';
const sans = ':wght@400;500;600';
const fonts = {
  'Cormorant Garamond': serif,
  'DM Sans': sans,
  Inter: sans,
  Lato: ':ital,wght@0,300;0,400;0,700;1,400',
  'Libre Baskerville': ':ital,wght@0,400;0,700;1,400',
  Lora: serif,
  Montserrat: sans,
  'Pinyon Script': '',
  'Playfair Display': serif,
  'Plus Jakarta Sans': sans,
  Poppins: sans,
  Roboto: sans,
};
export function fontStylesheet(requested: readonly string[]) {
  const families = Object.entries(fonts)
    .filter(([name]) => requested.includes(name))
    .map(([name, weights]) => 'family=' + name.replaceAll(' ', '+') + weights);
  return families.length
    ? 'https://fonts.googleapis.com/css2?' +
        families.join('&') +
        '&display=swap'
    : null;
}
