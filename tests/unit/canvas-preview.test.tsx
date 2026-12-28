import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { semanticHookManifest } from '@/lib/designs/prompt';
import { PreviewInvitation } from '@/components/invitation/preview-invitation';
import { expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CanvasFrame } from '@/components/canvas/frame';
import { demoWedding } from '@/lib/designs/demo';

it('isolates the live invitation and keeps raw HTML out of the stylesheet', () => {
  const html = renderToStaticMarkup(
    <CanvasFrame
      wedding={{
        ...demoWedding,
        partners: [
          { full_name: 'Private', nickname: 'Private', role_label: 'Bride' },
        ],
        media: { portrait: '/private.jpg' },
      }}
      demo
      page="home"
      baseCss="body{margin:0}"
      style={{
        sanitizedCss: '#tw-hero{color:red}</style><script>',
        googleFonts: ['Lora', 'Not a Font'],
      }}
    />,
  );
  expect(html).toContain('sandbox=""');
  expect(html).toContain('srcDoc="');
  expect(html).toContain('Content-Security-Policy');
  expect(html.includes('unsafe-inline')).toBe(false);
  expect(html.includes('style=&quot;--tw-hero-photo')).toBe(false);
  expect(html).toContain('--tw-hero-photo:url(');
  expect(html).toContain('script-src &#x27;none&#x27;');
  expect(html).toContain('fonts.googleapis.com/css2');
  expect(html).toContain('Jane Doe');
  expect(html).toContain('John Doe');
  expect(html).toContain('#tw-hero{color:red}');
  expect(html).not.toMatch(
    /Private|private.jpg|Not a Font|&lt;script|allow-same-origin|allow-scripts/,
  );
});

it.each([
  ['home', 'tw-hero'],
  ['events', 'tw-occasion-tab'],
  ['rsvp', 'tw-rsvp-form'],
  ['gifts', 'tw-bank-account'],
  ['faq', 'What should I wear?'],
] as const)('renders %s in the isolated preview', (page, expected) => {
  const html = renderToStaticMarkup(
    <CanvasFrame
      wedding={demoWedding}
      demo={false}
      page={page}
      baseCss="body{margin:0}"
      style={{ sanitizedCss: '', googleFonts: [] }}
    />,
  );
  expect(html).toContain(expected);
  expect(html).not.toContain('href=&quot;/wedding/');
});

it.each([
  ['rsvp', 'tw-rsvp'],
  ['gifts', 'tw-cash-fund'],
] as const)('renders the %s hook in the manifest', (page, hook) => {
  expect(semanticHookManifest).toContain('#' + hook);
  const html = renderToStaticMarkup(
    <PreviewInvitation wedding={demoWedding} now={0} page={page} />,
  );
  expect(html.includes('id="' + hook + '"')).toBe(true);
});

it('renders a safe static video preview in the Canvas without relaxing sandbox or frame-src', () => {
  const weddingWithVideo = {
    ...demoWedding,
    features: {
      ...demoWedding.features,
      video_embed: {
        feature_key: 'video_embed',
        sort_order: 5,
        display_title: 'Wedding Film',
        subtitle: null,
        nav_label: null,
        show_banner: false,
        banner_media_id: null,
      },
    },
    video_embed: {
      provider: 'youtube' as const,
      url: 'https://www.youtube.com/embed/jNQXAC9IVRw',
      placement: 'both' as const,
    },
  };
  const html = renderToStaticMarkup(
    <CanvasFrame
      wedding={weddingWithVideo}
      demo={false}
      page="home"
      baseCss="body{margin:0}"
      style={{ sanitizedCss: '', googleFonts: [] }}
    />,
  );
  expect(html).toContain('sandbox=""');
  expect(html).toContain('frame-src &#x27;none&#x27;');
  expect(html).toContain('id=&quot;tw-video&quot;');
  expect(html).toContain('tw-video-preview');
  expect(html).toContain('YouTube');
  expect(html).not.toContain('tw-hero-img');
  expect(html).not.toContain('&lt;iframe');

  const demoHtml = renderToStaticMarkup(
    <CanvasFrame
      wedding={weddingWithVideo}
      demo
      page="home"
      baseCss="body{margin:0}"
      style={{ sanitizedCss: '', googleFonts: [] }}
    />,
  );
  expect(demoHtml).not.toContain('tw-video-preview');
});

it('loads layered structural base CSS in inline CanvasFrame with zero custom overrides across all five pages', () => {
  const root = process.cwd();
  const baseCss = [
    readFileSync(
      join(root, 'node_modules/@ui-sdk/core/dist/layer.css'),
      'utf8',
    ),
    readFileSync(join(root, 'components/invitation/base.css'), 'utf8').replace(
      "@import '@ui-sdk/core/layer.css';",
      '',
    ),
    readFileSync(join(root, 'components/invitation/rsvp.css'), 'utf8'),
    readFileSync(join(root, 'components/invitation/wishes.css'), 'utf8'),
  ].join('\n');

  for (const page of ['home', 'events', 'rsvp', 'gifts', 'faq'] as const) {
    const html = renderToStaticMarkup(
      <CanvasFrame
        wedding={demoWedding}
        demo
        page={page}
        baseCss={baseCss}
        style={{ sanitizedCss: '', googleFonts: [] }}
      />,
    );
    expect(html).toContain('@layer ui-sdk');
    expect(html).toContain('@layer ui-sdk, tw-base, tw-variants;');
    expect(html).toContain('@layer tw-base');
    expect(html).not.toContain('@import');
    expect(html).toContain('sandbox=""');
    expect(html).toContain('--tw-hero-photo:url(');
  }
});

it('applies structured theme data-tw-* attributes inside CanvasFrame srcDoc', () => {
  const html = renderToStaticMarkup(
    <CanvasFrame
      wedding={demoWedding}
      demo
      page="home"
      baseCss="body{margin:0}"
      style={{
        sanitizedCss: '',
        googleFonts: [],
        themeConfig: {
          hero: 'full-bleed',
          header: 'minimal-rule',
          cards: 'tinted',
          nav: 'minimal-transparent',
          motif: 'botanical-line',
          motion: 'subtle',
        },
      }}
    />,
  );
  expect(html).toContain('data-tw-hero=&quot;full-bleed&quot;');
  expect(html).toContain('data-tw-header=&quot;minimal-rule&quot;');
  expect(html).toContain('data-tw-cards=&quot;tinted&quot;');
  expect(html).toContain('data-tw-nav=&quot;minimal-transparent&quot;');
  expect(html).toContain('data-tw-motif=&quot;botanical-line&quot;');
  expect(html).toContain('data-tw-motion=&quot;subtle&quot;');
});
