import { useState, useMemo } from 'react';
import { generate, parse, walk } from 'css-tree';
import { renderToStaticMarkup } from 'react-dom/server.browser';
import { fontStylesheet } from '@/components/invitation/fonts';
import { demoWedding } from '@/lib/designs/demo';
import {
  resolveThemeConfig,
  type ThemeConfig,
} from '@/lib/designs/theme-config';
import type {
  Page,
  WeddingInvitationViewModel as Wedding,
} from '@/lib/invitation/model';
import { PreviewInvitation } from '@/components/invitation/preview-invitation';

export type PreviewStyle = {
  sanitizedCss: string;
  googleFonts: string[];
  themeConfig?: ThemeConfig;
  manualFonts?: boolean;
  manualVariants?: boolean;
};
type FrameProps = {
  wedding: Wedding;
  demo: boolean;
  page: Page;
  baseCss: string;
  style: PreviewStyle;
  replayKey?: number;
};
function previewCss(
  base: string,
  { sanitizedCss, manualFonts, manualVariants }: PreviewStyle,
) {
  if (!manualFonts && !manualVariants) return base + '\n' + sanitizedCss;
  const sheet = parse(sanitizedCss);
  walk(sheet, {
    visit: 'Declaration',
    enter(node, item, list) {
      if (manualFonts && /^(font|font-family)$/.test(node.property))
        list.remove(item);
      // Important declarations reverse layer order and would beat the selected variant.
      if (manualVariants) node.important = false;
    },
  });
  const styles = generate(sheet);
  if (!manualVariants) return base + '\n' + styles;
  return (
    '@layer ui-sdk, tw-base, tw-design, tw-variants;\n' +
    base +
    '\n@layer tw-design{' +
    styles +
    '}'
  );
}

export function CanvasFrame({
  wedding,
  demo,
  page,
  baseCss,
  style,
  replayKey = 0,
}: FrameProps) {
  const [nonce] = useState(() => crypto.randomUUID());
  const [now] = useState(Date.now);
  const media = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const policy = [
    "default-src 'none'",
    "script-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "connect-src 'none'",
    "frame-src 'none'",
    "style-src 'nonce-" + nonce + "' https://fonts.googleapis.com",
    "style-src-attr 'none'",
    'font-src https://fonts.gstatic.com',
    "img-src 'self' " +
      (media
        ? new URL(media).origin + '/storage/v1/object/public/wedding-media/'
        : ''),
  ].join('; ');
  const fonts = fontStylesheet(style.googleFonts);
  const css = useMemo(
    () => previewCss(baseCss, style),
    [baseCss, style],
  ).replaceAll('<', '\\3c ');
  const body = useMemo(() => {
    const data = {
      ...(demo ? demoWedding : wedding),
      theme: resolveThemeConfig(style.themeConfig),
      opening_cover_enabled: false,
    };
    return renderToStaticMarkup(
      <PreviewInvitation
        nonce={nonce}
        wedding={data}
        page={page}
        now={now}
        staticVideoPreview
      />,
    );
  }, [page, demo, wedding, now, nonce, style.themeConfig]);
  const html = `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width, initial-scale=1">${fonts ? '<link rel="stylesheet" href="' + fonts + '">' : ''}<style nonce="${nonce}">${css}</style></head><body inert data-tw-sandbox="true" data-tw-replay="${replayKey}">${body}</body></html>`;
  return (
    <iframe
      key={replayKey}
      sandbox=""
      title="Invitation preview"
      className="size-full border-0"
      srcDoc={html}
    />
  );
}
