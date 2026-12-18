import { SaxesParser } from 'saxes';

const shapes = new Set([
  'path',
  'circle',
  'rect',
  'ellipse',
  'line',
  'polygon',
  'polyline',
]);
const containers = new Set(['defs', 'clipPath']);
const elements = new Set([
  ...shapes,
  'g',
  'defs',
  'linearGradient',
  'radialGradient',
  'stop',
  'clipPath',
]);
const attributes = new Set(
  'id viewBox width height preserveAspectRatio d points x y x1 y1 x2 y2 cx cy r rx ry fx fy offset stop-color stop-opacity fill stroke stroke-width stroke-linecap stroke-linejoin stroke-miterlimit stroke-dasharray stroke-dashoffset fill-rule fill-opacity stroke-opacity opacity transform gradientUnits gradientTransform spreadMethod clip-path clip-rule'.split(
    ' ',
  ),
);

function reject(): never {
  throw new Error('Invalid SVG logo');
}
function attribute(name: string, value: string) {
  if (name === 'xmlns' && value === 'http://www.w3.org/2000/svg') return '';
  if (!attributes.has(name)) reject();
  // No escaping syntax, quotes, colons, external references or arbitrary CSS functions.
  if (
    !/^[\w .,#%+-]+$/.test(value) &&
    !/^url\(#[\w-]+\)$/.test(value) &&
    !/^((?:rotate|translate|scale|matrix|skewX|skewY|rgb|rgba)\([\d.,% eE+-]+\) *)+$/.test(
      value,
    )
  )
    reject();
  return ' ' + name + '="' + value + '"';
}
const dimensions: Record<string, string[]> = {
  rect: ['width', 'height'],
  circle: ['r'],
  ellipse: ['rx', 'ry'],
};
function pathGeometry(d = '') {
  const tokens: string[] =
    d.trim().match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[^\s,]/gi) ?? [];
  if (
    !/^m$/i.test(tokens[0]) ||
    !tokens.slice(1, 3).every((n) => Number.isFinite(Number(n)))
  )
    return false;
  const commands: Record<string, number> = {
    l: 2,
    h: 1,
    v: 1,
    c: 6,
    s: 4,
    q: 4,
    t: 2,
    a: 7,
  };
  const implicit = Number.isFinite(Number(tokens[3]));
  const count = implicit ? 2 : commands[tokens[3]?.toLowerCase()];
  const start = implicit ? 3 : 4;
  return (
    tokens.length >= start + count &&
    tokens.slice(start, start + count).every((n) => Number.isFinite(Number(n)))
  );
}
function drawable(name: string, a: Record<string, string>) {
  if (name === 'path') return pathGeometry(a.d);
  if (name === 'line') {
    const { x1 = '0', x2 = '0', y1 = '0', y2 = '0' } = a;
    return Math.hypot(Number(x2) - Number(x1), Number(y2) - Number(y1)) > 0;
  }
  if (dimensions[name])
    return dimensions[name].every(
      (key) =>
        /^\+?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?(?:px|%)?$/i.test(a[key]) &&
        parseFloat(a[key]) > 0,
    );
  const points =
    a.points
      ?.trim()
      .split(/[\s,]+/)
      .map(Number) ?? [];
  return (
    points.length >= 4 &&
    points.length % 2 === 0 &&
    points.every(Number.isFinite)
  );
}
export function sanitizeLogo(xml: string) {
  if (Buffer.byteLength(xml) > 512000) reject();
  const parser = new SaxesParser();
  const output: string[] = [];
  let depth = 0;
  let visible = false;
  let definitions = 0;
  parser.on('doctype', reject);
  parser.on('processinginstruction', reject);
  parser.on('cdata', reject);
  parser.on('text', (value) => {
    if (value.trim()) reject();
  });
  parser.on('opentag', ({ name, attributes }) => {
    if (depth === 0 ? name !== 'svg' : !elements.has(name)) reject();
    if (++depth > 64) reject();
    if (containers.has(name)) definitions++;
    if (!definitions && shapes.has(name) && drawable(name, attributes))
      visible = true;
    output.push('<' + name);
    if (name === 'svg') output.push(' xmlns="http://www.w3.org/2000/svg"');
    Object.entries(attributes).forEach(([key, value]) =>
      output.push(attribute(key, value)),
    );
    output.push('>');
  });
  parser.on('closetag', ({ name }) => {
    depth--;
    if (containers.has(name)) definitions--;
    output.push('</' + name + '>');
  });
  parser.write(xml).close();
  if (!visible) reject();
  return output.join('');
}
