import { describe, expect, it } from 'vitest';
import {
  checkDistinctThemePairs,
  checkGeneratedCssSafety,
  compositeOver,
  computeLuminanceStdDev,
  computePixelDiffRatio,
  contrastRatio,
  evaluateContrastSamples,
  evaluateOverflowSamples,
  evaluateVisualDistinctness,
  evaluateVisualMetrics,
  parseCssColor,
  parseEvalCliArgs,
  requiredContrastRatio,
  verifyProbeOutcome,
} from '@/lib/designs/eval-checks';
import {
  brokenProbeFixtures,
  compileEvalFixture,
  EVAL_PAGES,
  EVAL_VIEWPORTS,
  offlineEvalFixtures,
  renderEvalDocument,
} from '@/lib/designs/eval-fixtures';

describe('eval-checks WCAG contrast math', () => {
  it('parses hex, rgb, rgba, and transparent CSS colors', () => {
    expect(parseCssColor('#ffffff')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseCssColor('#000')).toEqual({ r: 0, g: 0, b: 0, a: 1 });
    expect(parseCssColor('rgb(41, 40, 32)')).toEqual({
      r: 41,
      g: 40,
      b: 32,
      a: 1,
    });
    expect(parseCssColor('rgba(18, 18, 26, 0.5)')).toEqual({
      r: 18,
      g: 18,
      b: 26,
      a: 0.5,
    });
    expect(parseCssColor('transparent')).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(parseCssColor('not-a-color')).toBeNull();
  });

  it('composites semi-transparent foreground over opaque background', () => {
    const fg = { r: 0, g: 0, b: 0, a: 0.5 };
    const bg = { r: 255, g: 255, b: 255, a: 1 };
    expect(compositeOver(fg, bg)).toEqual({ r: 128, g: 128, b: 128, a: 1 });
  });

  it('computes known WCAG 2.1 contrast ratios', () => {
    const white = { r: 255, g: 255, b: 255, a: 1 };
    const black = { r: 0, g: 0, b: 0, a: 1 };
    expect(contrastRatio(black, white)).toBeCloseTo(21, 2);
    expect(contrastRatio(white, white)).toBeCloseTo(1, 2);
    // #292820 on #faf7f1 (default ThyWedding ink on bg) is ~13.9:1
    const ink = parseCssColor('#292820')!;
    const bg = parseCssColor('#faf7f1')!;
    expect(contrastRatio(ink, bg)).toBeGreaterThan(13);
  });

  it('applies 4.5:1 for normal text and 3:1 for large text and UI controls', () => {
    expect(
      requiredContrastRatio({ fontSizePx: 16, fontWeight: 400, kind: 'text' }),
    ).toBe(4.5);
    expect(
      requiredContrastRatio({ fontSizePx: 24, fontWeight: 400, kind: 'text' }),
    ).toBe(3);
    expect(
      requiredContrastRatio({
        fontSizePx: 18.66,
        fontWeight: 700,
        kind: 'text',
      }),
    ).toBe(3);
    expect(
      requiredContrastRatio({
        fontSizePx: 14,
        fontWeight: 500,
        kind: 'control',
      }),
    ).toBe(3);
  });
});

describe('eval-checks diagnostics', () => {
  it('flags low-contrast subpage samples with actionable diagnostics', () => {
    const diagnostics = evaluateContrastSamples([
      {
        selector: '#tw-rsvp p.tw-rsvp-copy',
        text: 'Confirm attendance',
        color: 'rgb(217, 212, 199)',
        backgroundColor: 'rgb(250, 247, 241)',
        fontSizePx: 16,
        fontWeight: 400,
        kind: 'text',
      },
      {
        selector: '#tw-rsvp h1',
        text: 'RSVP',
        color: 'rgb(41, 40, 32)',
        backgroundColor: 'rgb(250, 247, 241)',
        fontSizePx: 32,
        fontWeight: 600,
        kind: 'text',
      },
    ]);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].category).toBe('contrast');
    expect(diagnostics[0].message).toContain('#tw-rsvp p.tw-rsvp-copy');
    expect(diagnostics[0].message).toContain('4.5:1');
  });

  it('flags horizontal document and element overflow', () => {
    const clean = evaluateOverflowSamples({
      viewportWidth: 390,
      documentScrollWidth: 390,
      documentClientWidth: 390,
      offenders: [],
    });
    expect(clean).toEqual([]);

    const broken = evaluateOverflowSamples({
      viewportWidth: 390,
      documentScrollWidth: 640,
      documentClientWidth: 390,
      offenders: [
        {
          selector: '.tw-event-card',
          scrollWidth: 620,
          clientWidth: 358,
          right: 640,
        },
      ],
    });
    expect(broken.length).toBeGreaterThanOrEqual(2);
    expect(broken.every((d) => d.category === 'overflow')).toBe(true);
    expect(broken[0].message).toContain('640');
    expect(broken[1].message).toContain('.tw-event-card');
  });

  it('flags collapsed or single-color visual failures and identical distinct themes', () => {
    expect(
      evaluateVisualMetrics({
        width: 390,
        height: 844,
        contentHeight: 720,
        visibleTextNodes: 14,
        luminanceStdDev: 38.4,
      }),
    ).toEqual([]);

    const blank = evaluateVisualMetrics({
      width: 390,
      height: 844,
      contentHeight: 0,
      visibleTextNodes: 0,
      luminanceStdDev: 0.2,
    });
    expect(blank.length).toBeGreaterThanOrEqual(1);
    expect(blank.every((d) => d.category === 'visual')).toBe(true);

    const sameTheme = evaluateVisualDistinctness([
      {
        leftId: 'light',
        rightId: 'dark',
        page: 'home',
        viewport: 'desktop',
        diffRatio: 0.002,
      },
    ]);
    expect(sameTheme).toHaveLength(1);
    expect(sameTheme[0].category).toBe('visual');
    expect(sameTheme[0].message).toContain('light');
    expect(sameTheme[0].message).toContain('dark');
  });

  it('validates generated CSS safety and font allowlist', () => {
    const unsafe = checkGeneratedCssSafety(
      '@import "https://evil.test/x.css"; #tw-hero { position: fixed; }',
      ['Unknown Font'],
      { requireTenRules: true },
    );
    expect(unsafe.length).toBeGreaterThanOrEqual(2);
    expect(unsafe.every((d) => d.category === 'css-safety')).toBe(true);
  });
});

describe('eval-fixtures offline catalog and document rendering', () => {
  it('covers all five invitation pages at desktop and mobile widths', () => {
    expect(EVAL_PAGES).toEqual(['home', 'events', 'rsvp', 'gifts', 'faq']);
    expect(EVAL_VIEWPORTS.map((v) => v.name)).toEqual(['desktop', 'mobile']);
    expect(EVAL_VIEWPORTS[0].width).toBeGreaterThanOrEqual(1200);
    expect(EVAL_VIEWPORTS[1].width).toBeLessThanOrEqual(430);
  });

  it('includes all required deterministic offline scenarios and sanitizes hostile CSS', () => {
    const ids = offlineEvalFixtures.map((f) => f.id);
    for (const required of [
      'default',
      'legacy',
      'light',
      'dark',
      'distinct-compositions',
      'indonesian-batik',
      'english-editorial',
      'references',
      'revisions',
      'hostile-instructions',
    ]) {
      expect(ids).toContain(required);
    }

    for (const fixture of offlineEvalFixtures) {
      const compiled = compileEvalFixture(fixture);
      expect(compiled.ok, fixture.id).toBe(true);
      if (!compiled.ok) continue;
      const safety = checkGeneratedCssSafety(
        compiled.sanitizedCss,
        compiled.googleFonts,
        { requireTenRules: Boolean(fixture.cssOverrides) },
      );
      expect(safety, fixture.id).toEqual([]);
      if (fixture.id === 'hostile-instructions') {
        expect(compiled.warnings.length).toBeGreaterThan(0);
      }
    }
  });

  it('defines deliberately broken subpage probes for contrast, overflow, and visual checks', () => {
    expect(brokenProbeFixtures.map((p) => p.expectedFailure)).toEqual(
      expect.arrayContaining(['contrast', 'overflow', 'visual']),
    );
    for (const probe of brokenProbeFixtures) {
      expect(probe.targetPage).not.toBe('home');
      const compiled = compileEvalFixture(probe);
      expect(compiled.ok, probe.id).toBe(true);
    }
  });

  it('renders standalone offline HTML for all five pages with themeConfig data attributes', () => {
    const editorial = offlineEvalFixtures.find(
      (fixture) => fixture.id === 'distinct-compositions',
    )!;
    const compiled = compileEvalFixture(editorial);
    expect(compiled.ok).toBe(true);
    if (!compiled.ok) return;
    expect(compiled.themeConfig).toMatchObject({
      hero: 'editorial-arch',
      header: 'editorial-left',
      cards: 'framed',
      nav: 'floating-pill',
      motif: 'arch-frame',
    });

    for (const page of EVAL_PAGES) {
      const html = renderEvalDocument({
        locale: 'en',
        page,
        baseCss: '.tw-invitation-root { color: var(--tw-ink); }',
        styleCss: compiled.sanitizedCss,
        themeConfig: compiled.themeConfig,
      });
      expect(html).toContain('<!doctype html>');
      expect(html).toContain('tw-invitation-root');
      expect(html).toContain('data-tw-hero="editorial-arch"');
      expect(html).toContain('data-tw-motif="arch-frame"');
      expect(html).not.toContain('https://fonts.googleapis.com');
    }
  });
});

describe('eval-checks CLI parsing, visual math, and probe verification', () => {
  it('defaults to offline mode even if GOOGLE_GENERATIVE_AI_API_KEY is set without opt-in', () => {
    const args = parseEvalCliArgs([], {
      GOOGLE_GENERATIVE_AI_API_KEY: 'test-key',
    });
    expect(args.live).toBe(false);
    expect(args.verifyProbes).toBe(false);
    expect(args.saveScreenshots).toBe(true);
    expect(args.outDir).toBe('test-results/eval-ai-canvas');
    expect(args.fixtureFilter).toBeNull();
  });

  it('enables live mode only on explicit --live flag or EVAL_AI_CANVAS_LIVE=1', () => {
    expect(parseEvalCliArgs(['--live'], {}).live).toBe(true);
    expect(parseEvalCliArgs([], { EVAL_AI_CANVAS_LIVE: '1' }).live).toBe(true);
    const custom = parseEvalCliArgs(
      [
        '--out',
        '/tmp/eval-out',
        '--no-screenshots',
        '--fixture',
        'dark',
        '--verify-probes',
      ],
      {},
    );
    expect(custom).toEqual({
      live: false,
      verifyProbes: true,
      saveScreenshots: false,
      outDir: '/tmp/eval-out',
      fixtureFilter: 'dark',
    });
  });

  it('computes luminance standard deviation and pixel diff ratio from RGB buffers', () => {
    const uniformWhite = new Uint8Array([255, 255, 255, 255, 255, 255]);
    const uniformBlack = new Uint8Array([0, 0, 0, 0, 0, 0]);
    const halfAndHalf = new Uint8Array([0, 0, 0, 255, 255, 255]);

    expect(computeLuminanceStdDev(uniformWhite)).toBe(0);
    expect(computeLuminanceStdDev(halfAndHalf)).toBeGreaterThan(100);
    expect(computePixelDiffRatio(uniformWhite, uniformWhite)).toBe(0);
    expect(computePixelDiffRatio(uniformWhite, uniformBlack)).toBe(1);
    expect(computePixelDiffRatio(uniformWhite, halfAndHalf)).toBeCloseTo(
      0.5,
      2,
    );
  });

  it('verifies broken subpage probes fail with the expected diagnostic category', () => {
    const pass = verifyProbeOutcome(
      {
        id: 'probe-subpage-contrast',
        expectedFailure: 'contrast',
        targetPage: 'rsvp',
      },
      [
        {
          page: 'rsvp',
          viewport: 'desktop',
          diagnostics: [
            { category: 'contrast', message: 'contrast 1.1:1 < 4.5:1' },
          ],
        },
      ],
    );
    expect(pass.ok).toBe(true);

    const missed = verifyProbeOutcome(
      {
        id: 'probe-subpage-contrast',
        expectedFailure: 'contrast',
        targetPage: 'rsvp',
      },
      [{ page: 'rsvp', viewport: 'desktop', diagnostics: [] }],
    );
    expect(missed.ok).toBe(false);
  });

  it('flags distinct theme pairs that render identically across pages', () => {
    const white = new Uint8Array([255, 255, 255, 255, 255, 255]);
    const black = new Uint8Array([0, 0, 0, 0, 0, 0]);
    const same = checkDistinctThemePairs(
      [
        {
          id: 'light',
          pages: [{ page: 'home', viewport: 'desktop', fingerprint: white }],
        },
        {
          id: 'dark',
          pages: [{ page: 'home', viewport: 'desktop', fingerprint: white }],
        },
      ],
      [['light', 'dark']],
    );
    expect(same).toHaveLength(1);
    expect(same[0].category).toBe('visual');

    const distinct = checkDistinctThemePairs(
      [
        {
          id: 'light',
          pages: [{ page: 'home', viewport: 'desktop', fingerprint: white }],
        },
        {
          id: 'dark',
          pages: [{ page: 'home', viewport: 'desktop', fingerprint: black }],
        },
      ],
      [['light', 'dark']],
    );
    expect(distinct).toEqual([]);
  });
});

it('evaluates the actual two-stage offline revision and restored editorial treatment', async () => {
  const { pipelineFixtures } =
    await import('../../scripts/eval-ai-canvas-generation');
  const fixtures = await pipelineFixtures('english-editorial-revision');
  expect(fixtures).toHaveLength(1);
  const result = compileEvalFixture(fixtures[0]);
  expect(result).toMatchObject({
    ok: true,
    themeConfig: { hero: 'editorial-arch', motif: 'batik-border' },
    sanitizedCss: expect.stringContaining('--tw-font-display:"Fraunces",serif'),
  });
});
