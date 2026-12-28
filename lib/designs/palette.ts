import { parseCssColor, contrastRatio, compositeOver } from './eval-checks';
import { defaultTokens } from './tokens';

type Color = NonNullable<ReturnType<typeof parseCssColor>>;
type Palette = Record<string, string>;
const black = parseCssColor('#000')!;
const white = parseCssColor('#fff')!;
const onEvery = (color: Color, backgrounds: Color[], ratio: number) =>
  backgrounds.every((bg) => contrastRatio(color, bg) >= ratio);

function nearest(color: Color, readable: (candidate: Color) => boolean) {
  if (readable(color)) return color;
  for (let i = 1; i <= 100; i++) {
    for (const edge of [black, white]) {
      const candidate = compositeOver({ ...edge, a: i / 100 }, color);
      if (readable(candidate)) return candidate;
    }
  }
  return null;
}

// A midtone can fail both light and dark placeholders at base opacity.
function supportsPlaceholder(backgrounds: Color[]) {
  return [black, white].some((edge) =>
    onEvery({ ...edge, a: 0.85 }, backgrounds, 4.5),
  );
}

function hex({ r, g, b }: Color) {
  return (
    '#' +
    [r, g, b].map((channel) => channel.toString(16).padStart(2, '0')).join('')
  );
}

const roles = [
  'bg',
  'surface',
  'ink',
  'ink-muted',
  'accent',
  'accent-ink',
  'border',
];
function colors(input: Palette) {
  const colors = new Map<string, Color>();
  for (const role of roles) {
    const value = input['--tw-' + role];
    if (!/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value)) return null;
    colors.set(role, parseCssColor(value)!);
  }
  return colors;
}

// The same foreground can appear on either surface. Verify accents as text
// too, since the invitation uses them for links as well as button fills.
export function repairPalette(supplied: Palette, cards?: string) {
  const tokens = { ...supplied };
  for (const role of roles) {
    const key = '--tw-' + role;
    tokens[key] ??= defaultTokens[key];
  }
  const palette = colors(tokens);
  if (!palette) return null;
  const bg = palette.get('bg')!;
  const surfaces = [bg, palette.get('surface')!];
  if (!supportsPlaceholder(surfaces)) {
    const repaired = nearest(bg, (candidate) =>
      supportsPlaceholder([candidate]),
    )!;
    tokens['--tw-surface'] = tokens['--tw-bg'] = hex(repaired);
    surfaces.fill(repaired);
  }
  function repair(role: string, backgrounds: Color[], ratio = 4.5) {
    const original = palette!.get(role)!;
    // The base stylesheet renders placeholders at 85% opacity.
    const a = role === 'ink-muted' ? 0.85 : 1;
    const color = nearest(original, (candidate) =>
      onEvery({ ...candidate, a }, backgrounds, ratio),
    );
    if (color && color !== original) tokens['--tw-' + role] = hex(color);
    return color;
  }
  if (cards === 'tinted') {
    // Use the darkest or lightest possible tint so accent repair cannot
    // invalidate the other roles when it changes the actual mixed color.
    const edge =
      contrastRatio(black, surfaces[1]) > contrastRatio(white, surfaces[1])
        ? black
        : white;
    surfaces.push(compositeOver({ ...edge, a: 0.07 }, surfaces[1]));
  }
  const accent = repair('accent', surfaces);
  if (!accent) return null;
  const ink = repair('ink', surfaces);
  const muted = repair('ink-muted', surfaces);
  const border = repair('border', surfaces, 3);
  const inverse = repair('accent-ink', [accent]);
  return [ink, muted, border, inverse].every(Boolean) ? tokens : null;
}
