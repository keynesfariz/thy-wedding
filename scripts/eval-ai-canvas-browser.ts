import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium, type Browser, type Page as PwPage } from '@playwright/test';
import sharp from 'sharp';
import {
  computeLuminanceStdDev,
  evaluateContrastSamples,
  evaluateOverflowSamples,
  evaluateVisualMetrics,
  type ContrastSample,
  type Diagnostic,
  type OverflowReport,
  type PageCheckResult,
} from '@/lib/designs/eval-checks';
import {
  EVAL_PAGES,
  EVAL_VIEWPORTS,
  renderEvalDocument,
  type EvalViewport,
} from '@/lib/designs/eval-fixtures';
import { loadStructuralCss } from '@/lib/designs/structural-css';
import type { ThemeConfig } from '@/lib/designs/theme-config';
import type { Page } from '@/lib/invitation/model';

type BrowserFixtureInput = {
  id: string;
  locale: 'en' | 'id';
  sanitizedCss: string;
  themeConfig?: Partial<ThemeConfig>;
};

type BrowserPageResult = PageCheckResult & {
  screenshotPath: string | null;
  fingerprint: Uint8Array;
};

export type BrowserFixtureResult = {
  id: string;
  pages: BrowserPageResult[];
  diagnostics: Diagnostic[];
};

type DomInspection = {
  overflow: OverflowReport;
  contrastSamples: ContrastSample[];
  contentHeight: number;
  visibleTextNodes: number;
};

const DOM_INSPECT_SCRIPT = `(() => {
  const parseRgba = (raw) => {
    const m = /^rgba?\\(\\s*([\\d.]+)[,\\s]+([\\d.]+)[,\\s]+([\\d.]+)(?:[,/\\s]+([\\d.]+))?\\s*\\)$/i.exec(raw || '');
    if (!m) return null;
    return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  };
  const blend = (fg, bg) => {
    const a = fg.a + bg.a * (1 - fg.a);
    if (a <= 0) return bg;
    const ch = (f, b) => Math.round((f * fg.a + b * bg.a * (1 - fg.a)) / a);
    return { r: ch(fg.r, bg.r), g: ch(fg.g, bg.g), b: ch(fg.b, bg.b), a };
  };
  const effectiveOpacity = (el) => {
    let op = 1;
    for (let cur = el; cur && cur.nodeType === 1; cur = cur.parentElement) {
      op *= Number.parseFloat(getComputedStyle(cur).opacity || '1');
    }
    return op;
  };
  const effectiveBg = (el) => {
    const layers = [];
    for (let cur = el; cur && cur.nodeType === 1; cur = cur.parentElement) {
      const c = parseRgba(getComputedStyle(cur).backgroundColor);
      if (c && c.a > 0) layers.push(c);
    }
    let acc = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) acc = blend(layers[i], acc);
    return 'rgb(' + acc.r + ', ' + acc.g + ', ' + acc.b + ')';
  };
  const labelFor = (el) => {
    const tag = el.tagName.toLowerCase();
    const id = el.id ? '#' + el.id : '';
    const cls = typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.')
      : '';
    return tag + id + cls;
  };
  const isVisible = (el, style) => {
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    if (el.closest('[aria-hidden="true"], .tw-sr-only, .sr-only')) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 1 && rect.height > 1 && effectiveOpacity(el) > 0.05;
  };
  const directText = (el) => {
    let text = '';
    for (const node of el.childNodes) {
      if (node.nodeType === 3) text += node.textContent || '';
    }
    return text.trim();
  };

  const root = document.querySelector('.tw-invitation-root') || document.body;
  const main = document.querySelector('.tw-page-main') || root;
  const hasHorizontalScrollAncestor = (el) => {
    for (let cur = el.parentElement; cur && cur !== root && cur !== document.body; cur = cur.parentElement) {
      const ox = getComputedStyle(cur).overflowX;
      if (ox === 'auto' || ox === 'scroll') return true;
    }
    return false;
  };
  const hasPhotoScrimBackdrop = (el) => {
    if (getComputedStyle(el).backgroundImage !== 'none') return true;
    return Boolean(el.classList.contains('tw-gallery-caption') && el.parentElement?.querySelector('.tw-gallery-scrim'));
  };

  const all = Array.from(root.querySelectorAll('*'));
  const offenders = [];
  const contrastSamples = [];
  let visibleTextNodes = 0;

  for (const el of all) {
    const style = getComputedStyle(el);
    if (!isVisible(el, style)) continue;
    const rect = el.getBoundingClientRect();
    const scrollable = style.overflowX === 'auto' || style.overflowX === 'scroll' || hasHorizontalScrollAncestor(el);
    if (!scrollable && style.textOverflow !== 'ellipsis' && rect.right > window.innerWidth + 1) {
      if (offenders.length < 15) {
        offenders.push({
          selector: labelFor(el),
          scrollWidth: Math.round(el.scrollWidth),
          clientWidth: Math.round(el.clientWidth),
          right: rect.right,
        });
      }
    }
    const text = directText(el);
    const isControl = el.matches('button, a, input:not([type="hidden"]), select, textarea');
    if (text && main.contains(el)) visibleTextNodes++;
    if (!text && !isControl) continue;
    if (el.matches('input, select, textarea') && !text) continue;
    if (hasPhotoScrimBackdrop(el)) continue;
    const fg = parseRgba(style.color);
    if (!fg) continue;
    const alpha = fg.a * effectiveOpacity(el);
    const color = alpha < 1
      ? 'rgba(' + fg.r + ', ' + fg.g + ', ' + fg.b + ', ' + alpha.toFixed(3) + ')'
      : 'rgb(' + fg.r + ', ' + fg.g + ', ' + fg.b + ')';
    contrastSamples.push({
      selector: labelFor(el),
      text: text || el.getAttribute('aria-label') || el.tagName,
      color,
      backgroundColor: effectiveBg(el),
      fontSizePx: Number.parseFloat(style.fontSize) || 16,
      fontWeight: Number.parseInt(style.fontWeight, 10) || 400,
      kind: isControl ? 'control' : 'text',
    });
  }

  return {
    overflow: {
      viewportWidth: window.innerWidth,
      documentScrollWidth: Math.max(
        document.documentElement.scrollWidth,
        root.scrollWidth,
      ),
      documentClientWidth: document.documentElement.clientWidth,
      offenders,
    },
    contrastSamples,
    contentHeight: main.getBoundingClientRect().height,
    visibleTextNodes,
  };
})()`;

async function loadDemoGardenDataUri(): Promise<string> {
  const svg = await readFile('public/demo-garden.svg', 'utf8');
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}

async function analyzeScreenshot(png: Buffer) {
  const image = sharp(png);
  const meta = await image.metadata();
  const rgb = await image
    .resize(160, 100, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer();
  return {
    width: meta.width ?? 0,
    height: meta.height ?? 0,
    luminanceStdDev: computeLuminanceStdDev(rgb),
    fingerprint: new Uint8Array(rgb),
  };
}

async function evaluateSinglePage(args: {
  pwPage: PwPage;
  fixture: BrowserFixtureInput;
  pageName: Page;
  viewport: EvalViewport;
  baseCss: string;
  demoImageDataUri: string;
  screenshotDir: string | null;
}): Promise<BrowserPageResult> {
  const html = renderEvalDocument({
    locale: args.fixture.locale,
    page: args.pageName,
    baseCss: args.baseCss,
    styleCss: args.fixture.sanitizedCss,
    themeConfig: args.fixture.themeConfig,
    demoImageDataUri: args.demoImageDataUri,
  });
  await args.pwPage.setContent(html, { waitUntil: 'load' });
  const dom = (await args.pwPage.evaluate(DOM_INSPECT_SCRIPT)) as DomInspection;
  const png = await args.pwPage.screenshot({ type: 'png', fullPage: false });

  let screenshotPath: string | null = null;
  if (args.screenshotDir) {
    const dir = path.join(args.screenshotDir, args.fixture.id);
    await mkdir(dir, { recursive: true });
    screenshotPath = path.join(
      dir,
      `${args.pageName}-${args.viewport.name}.png`,
    );
    await writeFile(screenshotPath, png);
  }

  const stats = await analyzeScreenshot(png);
  const diagnostics: Diagnostic[] = [
    ...evaluateOverflowSamples(dom.overflow),
    ...evaluateContrastSamples(dom.contrastSamples),
    ...evaluateVisualMetrics({
      width: stats.width,
      height: stats.height,
      contentHeight: dom.contentHeight,
      visibleTextNodes: dom.visibleTextNodes,
      luminanceStdDev: stats.luminanceStdDev,
    }),
  ];

  return {
    page: args.pageName,
    viewport: args.viewport.name,
    diagnostics,
    screenshotPath,
    fingerprint: stats.fingerprint,
  };
}

export class FivePageBrowserEvaluator {
  private readonly browser: Browser;
  private readonly baseCss: string;
  private readonly demoImageDataUri: string;

  private constructor(
    browser: Browser,
    baseCss: string,
    demoImageDataUri: string,
  ) {
    this.browser = browser;
    this.baseCss = baseCss;
    this.demoImageDataUri = demoImageDataUri;
  }

  static async create(): Promise<FivePageBrowserEvaluator> {
    const [browser, baseCss, demoImageDataUri] = await Promise.all([
      chromium.launch({ headless: true }),
      loadStructuralCss(),
      loadDemoGardenDataUri(),
    ]);
    return new FivePageBrowserEvaluator(browser, baseCss, demoImageDataUri);
  }

  async evaluateFixture(
    fixture: BrowserFixtureInput,
    screenshotDir: string | null,
    pages: readonly Page[] = EVAL_PAGES,
  ): Promise<BrowserFixtureResult> {
    const results: BrowserPageResult[] = [];
    for (const viewport of EVAL_VIEWPORTS) {
      const context = await this.browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        reducedMotion: 'reduce',
        locale: fixture.locale === 'id' ? 'id-ID' : 'en-US',
      });
      await context.route('**/*', (route) => {
        const url = route.request().url();
        if (url.startsWith('data:') || url === 'about:blank') {
          return route.continue();
        }
        return route.abort();
      });
      const pwPage = await context.newPage();
      try {
        for (const pageName of pages) {
          results.push(
            await evaluateSinglePage({
              pwPage,
              fixture,
              pageName,
              viewport,
              baseCss: this.baseCss,
              demoImageDataUri: this.demoImageDataUri,
              screenshotDir,
            }),
          );
        }
      } finally {
        await context.close();
      }
    }

    const diagnostics = results.flatMap((r) =>
      r.diagnostics.map((d) => ({
        category: d.category,
        message: `[${r.page}/${r.viewport}] ${d.message}`,
      })),
    );
    return { id: fixture.id, pages: results, diagnostics };
  }

  async close(): Promise<void> {
    await this.browser.close();
  }
}
