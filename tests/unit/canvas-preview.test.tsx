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
