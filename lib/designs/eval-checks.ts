import { findAll, parse } from 'css-tree';
import { fontFamilies } from '@/components/invitation/fonts';

type Rgba = { r: number; g: number; b: number; a: number };

type DiagnosticCategory = 'contrast' | 'overflow' | 'visual' | 'css-safety';

export type Diagnostic = {
  category: DiagnosticCategory;
  message: string;
};

export type ContrastSample = {
  selector: string;
  text: string;
  color: string;
  backgroundColor: string;
  fontSizePx: number;
  fontWeight: number;
  kind: 'text' | 'control';
};

type OverflowOffender = {
  selector: string;
  scrollWidth: number;
  clientWidth: number;
  right: number;
};

export type OverflowReport = {
  viewportWidth: number;
  documentScrollWidth: number;
  documentClientWidth: number;
  offenders: OverflowOffender[];
};

type VisualMetrics = {
  width: number;
  height: number;
  contentHeight: number;
  visibleTextNodes: number;
  luminanceStdDev: number;
};

type VisualPair = {
  leftId: string;
  rightId: string;
  page: string;
  viewport: string;
  diffRatio: number;
};

const UNSAFE_CSS_PATTERN =
  /@(?:import|font-face|charset|namespace|document|page)\b|(?:url|image-set)\s*\(|position:\s*fixed|(?:javascript|data):/i;

const MIN_CONTENT_HEIGHT_PX = 160;
const MIN_LUMINANCE_STD_DEV = 4;
const MIN_VISUAL_DIFF_RATIO = 0.02;

function parseHexColor(hex: string): Rgba | null {
  const digits = hex.slice(1);
  if (digits.length === 3 || digits.length === 4) {
    const [r, g, b, a = 'ff'] = digits.split('').map((c) => c + c);
    return {
      r: Number.parseInt(r, 16),
      g: Number.parseInt(g, 16),
      b: Number.parseInt(b, 16),
      a: Number.parseInt(a, 16) / 255,
    };
  }
  if (digits.length === 6 || digits.length === 8) {
    const r = Number.parseInt(digits.slice(0, 2), 16);
    const g = Number.parseInt(digits.slice(2, 4), 16);
    const b = Number.parseInt(digits.slice(4, 6), 16);
    const a =
      digits.length === 8 ? Number.parseInt(digits.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }
  return null;
}

function parseRgbColor(raw: string): Rgba | null {
  const match =
    /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/i.exec(
      raw,
    );
  if (!match) return null;
  const alphaRaw = match[4] === undefined ? 1 : Number.parseFloat(match[4]);
  const a = match[5] === '%' ? alphaRaw / 100 : alphaRaw;
  return {
    r: Math.min(255, Math.max(0, Number.parseFloat(match[1]))),
    g: Math.min(255, Math.max(0, Number.parseFloat(match[2]))),
    b: Math.min(255, Math.max(0, Number.parseFloat(match[3]))),
    a: Math.min(1, Math.max(0, a)),
  };
}

export function parseCssColor(raw: string): Rgba | null {
  const value = raw.trim().toLowerCase();
  if (value === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  if (value.startsWith('#') && /^#[0-9a-f]{3,8}$/.test(value)) {
    return parseHexColor(value);
  }
  return parseRgbColor(value);
}

export function compositeOver(fg: Rgba, bg: Rgba): Rgba {
  const outA = fg.a + bg.a * (1 - fg.a);
  if (outA <= 0) return { r: 0, g: 0, b: 0, a: 0 };
  const blend = (cFg: number, cBg: number) =>
    Math.round((cFg * fg.a + cBg * bg.a * (1 - fg.a)) / outA);
  return {
    r: blend(fg.r, bg.r),
    g: blend(fg.g, bg.g),
    b: blend(fg.b, bg.b),
    a: outA,
  };
}

function linearizeChannel(channel: number) {
  const srgb = channel / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(color: Rgba) {
  const r = linearizeChannel(color.r);
  const g = linearizeChannel(color.g);
  const b = linearizeChannel(color.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(fg: Rgba, bg: Rgba): number {
  const effectiveFg = fg.a < 1 ? compositeOver(fg, bg) : fg;
  const l1 = relativeLuminance(effectiveFg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function requiredContrastRatio(sample: {
  fontSizePx: number;
  fontWeight: number;
  kind: 'text' | 'control';
}): number {
  if (sample.kind === 'control') return 3;
  const isLarge =
    sample.fontSizePx >= 24 ||
    (sample.fontSizePx >= 18.66 && sample.fontWeight >= 700);
  return isLarge ? 3 : 4.5;
}

export function evaluateContrastSamples(
  samples: ContrastSample[],
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  for (const sample of samples) {
    const fg = parseCssColor(sample.color);
    const bg = parseCssColor(sample.backgroundColor);
    if (!fg || !bg) continue;
    const ratio = contrastRatio(fg, bg);
    const required = requiredContrastRatio(sample);
    if (ratio < required) {
      const snippet = sample.text.trim().slice(0, 40);
      diagnostics.push({
        category: 'contrast',
        message: `${sample.selector} ("${snippet}") contrast ${ratio.toFixed(2)}:1 < ${required}:1 (${sample.color} on ${sample.backgroundColor})`,
      });
    }
  }
  return diagnostics;
}

export function evaluateOverflowSamples(report: OverflowReport): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  if (report.documentScrollWidth > report.documentClientWidth + 1) {
    diagnostics.push({
      category: 'overflow',
      message: `Document horizontal overflow: scrollWidth=${report.documentScrollWidth} > clientWidth=${report.documentClientWidth} (viewport=${report.viewportWidth})`,
    });
  }
  for (const offender of report.offenders) {
    diagnostics.push({
      category: 'overflow',
      message: `Element overflow on ${offender.selector}: scrollWidth=${offender.scrollWidth}, clientWidth=${offender.clientWidth}, right=${Math.round(offender.right)} > viewport=${report.viewportWidth}`,
    });
  }
  return diagnostics;
}

export function evaluateVisualMetrics(metrics: VisualMetrics): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  if (metrics.width <= 0 || metrics.height <= 0) {
    diagnostics.push({
      category: 'visual',
      message: `Invalid screenshot dimensions: ${metrics.width}x${metrics.height}`,
    });
  }
  if (metrics.contentHeight < MIN_CONTENT_HEIGHT_PX) {
    diagnostics.push({
      category: 'visual',
      message: `Collapsed page content: height=${Math.round(metrics.contentHeight)}px < ${MIN_CONTENT_HEIGHT_PX}px`,
    });
  }
  if (metrics.visibleTextNodes === 0) {
    diagnostics.push({
      category: 'visual',
      message: 'No visible text content rendered on page',
    });
  }
  if (metrics.luminanceStdDev < MIN_LUMINANCE_STD_DEV) {
    diagnostics.push({
      category: 'visual',
      message: `Page appears blank or uniform: luminanceStdDev=${metrics.luminanceStdDev.toFixed(2)} < ${MIN_LUMINANCE_STD_DEV}`,
    });
  }
  return diagnostics;
}

export function evaluateVisualDistinctness(pairs: VisualPair[]): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  for (const pair of pairs) {
    if (pair.diffRatio < MIN_VISUAL_DIFF_RATIO) {
      diagnostics.push({
        category: 'visual',
        message: `Distinct fixtures "${pair.leftId}" and "${pair.rightId}" rendered nearly identically on ${pair.page} (${pair.viewport}): diffRatio=${pair.diffRatio.toFixed(4)} < ${MIN_VISUAL_DIFF_RATIO}`,
      });
    }
  }
  return diagnostics;
}

export function checkGeneratedCssSafety(
  css: string,
  fonts: string[],
  options: { requireTenRules?: boolean } = {},
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  if (UNSAFE_CSS_PATTERN.test(css)) {
    diagnostics.push({
      category: 'css-safety',
      message:
        'Generated CSS contains forbidden directive, URL, or fixed positioning',
    });
  }
  const unknownFonts = fonts.filter((name) => !fontFamilies.includes(name));
  if (unknownFonts.length > 0) {
    diagnostics.push({
      category: 'css-safety',
      message: `Unknown font families: ${unknownFonts.join(', ')}`,
    });
  }
  if (options.requireTenRules) {
    if (!/#tw-hero\b/.test(css)) {
      diagnostics.push({
        category: 'css-safety',
        message: 'Generated CSS is missing #tw-hero rule',
      });
    }
    const rules = findAll(parse(css), (node) => node.type === 'Rule');
    if (rules.length < 11) {
      diagnostics.push({
        category: 'css-safety',
        message: `Expected at least 11 CSS rules including tokens, got ${rules.length}`,
      });
    }
  }
  return diagnostics;
}

type EvalCliOptions = {
  live: boolean;
  verifyProbes: boolean;
  saveScreenshots: boolean;
  outDir: string;
  fixtureFilter: string | null;
};

export function parseEvalCliArgs(
  argv: readonly string[],
  env: Record<string, string | undefined>,
): EvalCliOptions {
  let live = env.EVAL_AI_CANVAS_LIVE === '1';
  let verifyProbes = false;
  let saveScreenshots = true;
  let outDir = 'test-results/eval-ai-canvas';
  let fixtureFilter: string | null = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--live') live = true;
    else if (arg === '--verify-probes') verifyProbes = true;
    else if (arg === '--no-screenshots') saveScreenshots = false;
    else if (arg === '--out' && argv[i + 1]) outDir = argv[++i];
    else if (arg === '--fixture' && argv[i + 1]) fixtureFilter = argv[++i];
  }

  return { live, verifyProbes, saveScreenshots, outDir, fixtureFilter };
}

export function computeLuminanceStdDev(rgb: Uint8Array): number {
  const pixelCount = Math.floor(rgb.length / 3);
  if (pixelCount === 0) return 0;
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < pixelCount * 3; i += 3) {
    const lum = 0.2126 * rgb[i] + 0.7152 * rgb[i + 1] + 0.0722 * rgb[i + 2];
    sum += lum;
    sumSq += lum * lum;
  }
  const mean = sum / pixelCount;
  const variance = Math.max(0, sumSq / pixelCount - mean * mean);
  return Math.sqrt(variance);
}

export function computePixelDiffRatio(a: Uint8Array, b: Uint8Array): number {
  const len = Math.min(a.length, b.length);
  const pixelCount = Math.floor(len / 3);
  if (pixelCount === 0) return 0;
  let changed = 0;
  for (let i = 0; i < pixelCount * 3; i += 3) {
    const delta =
      Math.abs(a[i] - b[i]) +
      Math.abs(a[i + 1] - b[i + 1]) +
      Math.abs(a[i + 2] - b[i + 2]);
    if (delta >= 24) changed++;
  }
  return changed / pixelCount;
}

export type PageCheckResult = {
  page: string;
  viewport: string;
  diagnostics: Diagnostic[];
};

export function verifyProbeOutcome(
  probe: {
    id: string;
    expectedFailure: DiagnosticCategory;
    targetPage: string;
  },
  results: PageCheckResult[],
): { ok: boolean; message: string } {
  const matching = results
    .filter((r) => r.page === probe.targetPage)
    .flatMap((r) => r.diagnostics)
    .filter((d) => d.category === probe.expectedFailure);

  if (matching.length > 0) {
    return {
      ok: true,
      message: `${probe.id} failed as expected on ${probe.targetPage} (${probe.expectedFailure}): ${matching[0].message}`,
    };
  }
  return {
    ok: false,
    message: `${probe.id} did NOT trigger expected ${probe.expectedFailure} failure on ${probe.targetPage}`,
  };
}

type FingerprintedFixture = {
  id: string;
  pages: readonly {
    page: string;
    viewport: string;
    fingerprint: Uint8Array;
  }[];
};

function comparePairPages(
  left: FingerprintedFixture,
  right: FingerprintedFixture,
): VisualPair[] {
  const rightIndex = new Map(
    right.pages.map((p) => [`${p.page}:${p.viewport}`, p.fingerprint]),
  );
  return left.pages.flatMap((leftPage) => {
    const rightFp = rightIndex.get(`${leftPage.page}:${leftPage.viewport}`);
    if (!rightFp) return [];
    return [
      {
        leftId: left.id,
        rightId: right.id,
        page: leftPage.page,
        viewport: leftPage.viewport,
        diffRatio: computePixelDiffRatio(leftPage.fingerprint, rightFp),
      },
    ];
  });
}

export function checkDistinctThemePairs(
  results: readonly FingerprintedFixture[],
  pairs: readonly [string, string][],
): Diagnostic[] {
  const byId = new Map(results.map((r) => [r.id, r]));
  const visualPairs = pairs.flatMap(([leftId, rightId]) => {
    const left = byId.get(leftId);
    const right = byId.get(rightId);
    return left && right ? comparePairPages(left, right) : [];
  });
  return evaluateVisualDistinctness(visualPairs);
}
