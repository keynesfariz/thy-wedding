import { compatible, groupByOrigin, mediaOrigin } from '@/lib/media/common';
import { expect, it } from 'vitest';
import { sanitizeLogo } from '@/lib/media/svg';
const shape = '<path d="M0 0h9v9Z"/>';
const svg = (body: string) =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9">' +
  body +
  '</svg>';
it('preserves monochrome geometry and local gradient colors', () => {
  expect(sanitizeLogo(svg(shape))).toContain('M0 0h9v9Z');
  const gradient =
    '<defs><linearGradient id="a"><stop stop-color="#fff"/><stop offset="1" stop-color="red"/></linearGradient></defs>';
  expect(
    sanitizeLogo(svg(gradient + '<g fill="url(#a)">' + shape + '</g>')),
  ).toContain('url(#a)');
});
it.each([
  '<script/>',
  '<g onload="alert(1)"/>',
  '<image onerror="alert(1)"/>',
  '<use href="javascript:alert(1)"/>',
  '<use xlink:href="data:text/html,test"/>',
  '<use href="//evil"/>',
  '<foreignObject/>',
  '<iframe/>',
  '<object/>',
  '<embed/>',
  '<style>@import url(x)</style>',
  '<rect style="color:expression(x)"/>',
  '<path fill="url(https://evil)"/>',
  '<animate/>',
  '<set/>',
  '<g>',
])('rejects %s', (body) => {
  expect(() => sanitizeLogo(svg(shape + body))).toThrow();
});
it('rejects declarations, missing geometry and oversized documents', () => {
  for (const value of [
    '<!DOCTYPE svg [<!ENTITY foo "abc">]>' + svg(shape),
    svg(''),
    svg('<path id="blank"/>'),
    svg('<rect width="2"/>'),
    svg('<circle r="0"/>'),
    svg('<path d="M0 0"/>'),
    svg(' '.repeat(512000) + shape),
  ])
    expect(() => sanitizeLogo(value)).toThrow();
});
it.each([
  '<line x2="1"/>',
  '<rect width="1" height="2"/>',
  '<polygon points="0,0 1,1 1,0"/>',
  '<ellipse rx="1" ry="2"/>',
  '<circle r="1"/>',
  '<path d="M0 0 1 1"/>',
])('accepts drawable geometry %s', (shape) =>
  expect(sanitizeLogo(svg(shape))).toContain(shape.split(' ')[0]),
);
it.each([
  '<path d="M0 22"/>',
  '<line/>',
  '<polyline points="3,4"/>',
  '<ellipse rx="2"/>',
])('rejects incomplete geometry %s', (shape) =>
  expect(() => sanitizeLogo(svg(shape))).toThrow(),
);

it.each([
  ['gallery', 'image/png', 'logo', true],
  ['partner', 'image/webp', 'gallery', true],
  ['logo', 'image/webp', 'hero', true],
  ['hero', 'image/jpeg', 'logo', false],
  ['hero', 'image/jpeg', 'partner', true],
  ['logo', 'image/svg+xml', 'logo', true],
  ['logo', 'image/svg+xml', 'hero', false],
  ['gallery', 'image/svg+xml', 'logo', false],
  ['ai_reference', 'image/png', 'hero', false],
  ['hero', 'image/png', 'ai_reference', false],
] as const)('checks %s %s for %s', (category, mime_type, target, allowed) => {
  expect(compatible({ category, mime_type }, target)).toBe(allowed);
});

it('groups media by upload origin into Gallery Images, Wedding Logo, and Private AI References', () => {
  expect(mediaOrigin('hero')).toBe('gallery');
  expect(mediaOrigin('partner')).toBe('gallery');
  expect(mediaOrigin('gallery')).toBe('gallery');
  expect(mediaOrigin('logo')).toBe('logo');
  expect(mediaOrigin('ai_reference')).toBe('ai_reference');

  const items = [
    { id: '1', category: 'hero' },
    { id: '2', category: 'logo' },
    { id: '3', category: 'ai_reference' },
    { id: '4', category: 'partner' },
  ];
  expect(groupByOrigin(items)).toEqual([
    {
      origin: 'gallery',
      label: 'Gallery Images',
      items: [
        { id: '1', category: 'hero' },
        { id: '4', category: 'partner' },
      ],
    },
    {
      origin: 'logo',
      label: 'Wedding Logo',
      items: [{ id: '2', category: 'logo' }],
    },
    {
      origin: 'ai_reference',
      label: 'Private AI References',
      items: [{ id: '3', category: 'ai_reference' }],
    },
  ]);
});
