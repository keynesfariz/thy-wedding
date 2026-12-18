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
    svg(' '.repeat(512000) + shape),
  ])
    expect(() => sanitizeLogo(value)).toThrow();
});
