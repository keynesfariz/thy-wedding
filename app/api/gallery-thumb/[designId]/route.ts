import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { NextRequest } from 'next/server';
import { fontStylesheet } from '@/components/invitation/fonts';
import {
  themeDataAttributeString,
  type ThemeConfig,
} from '@/lib/designs/theme-config';
import { getPublicGalleryDesignDetail } from '@/lib/gallery/data';

let cachedBaseCss: string | null = null;

function getBaseCss(): string {
  if (cachedBaseCss === null) {
    const base = readFileSync(
      join(process.cwd(), 'components/invitation/base.css'),
      'utf8',
    ).replace(/^@import[^;]+;\s*/gm, '');
    const variants = readFileSync(
      join(process.cwd(), 'components/invitation/variants.css'),
      'utf8',
    ).replace(/^@import[^;]+;\s*/gm, '');
    cachedBaseCss = `${base}\n${variants}`;
  }
  return cachedBaseCss;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderThumbHtml(
  design: {
    name: string;
    designVersionId: string;
    googleFonts: string[];
    themeConfig?: Partial<ThemeConfig> | null;
  },
  nonce: string,
): string {
  const nonceAttr = nonce ? ` nonce="${escapeHtml(nonce)}"` : '';
  const fontsHref = fontStylesheet(design.googleFonts);
  const fontLinks = fontsHref
    ? `<link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin /><link rel="stylesheet" href="${escapeHtml(fontsHref)}" />`
    : '';
  const designCssHref = `/api/designs/${encodeURIComponent(design.designVersionId)}/style.css`;
  const themeAttrs = themeDataAttributeString(design.themeConfig);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(design.name)} — Jane &amp; John Doe</title>
${fontLinks}
<style${nonceAttr}>${getBaseCss()}</style>
<link rel="stylesheet" href="${designCssHref}" />
</head>
<body>
<div class="tw-invitation-root" ${themeAttrs}>
  <section id="tw-hero" class="tw-section tw-hero">
    <div class="tw-hero-stage">
      <div class="tw-container">
        <div class="tw-hero-grid">
          <div class="tw-hero-copy">
            <p class="tw-hero-eyebrow">The Wedding Of</p>
            <h1 class="tw-hero-names">Jane &amp; John</h1>
            <div class="tw-section-rule tw-hero-rule" aria-hidden="true"></div>
            <p class="tw-hero-date">Saturday, 20 June 2031</p>
            <p class="tw-hero-venue">Rose Garden Pavilion, Jakarta</p>
          </div>
          <figure class="tw-hero-media">
            <div class="tw-hero-frame">
              <img class="tw-hero-img" src="/demo-garden.svg" alt="Jane and John Doe" />
            </div>
          </figure>
        </div>
      </div>
    </div>
  </section>
</div>
</body>
</html>`;
}

export async function GET(
  request: NextRequest,
  context: RouteContext<'/api/gallery-thumb/[designId]'>,
): Promise<Response> {
  const { designId } = await context.params;
  const design = await getPublicGalleryDesignDetail(designId);
  if (!design) {
    return new Response('Not Found', {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  const html = renderThumbHtml(design, request.headers.get('x-nonce') ?? '');
  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store',
    },
  });
}
