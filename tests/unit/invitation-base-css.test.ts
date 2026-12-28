import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse, walk, generate, type CssNode } from 'css-tree';
import { describe, expect, it } from 'vitest';
import { defaultTokens } from '@/lib/designs/tokens';

const root = process.cwd();
const cssFiles = [
  'components/invitation/base.css',
  'components/invitation/rsvp.css',
  'components/invitation/wishes.css',
] as const;

function readCss(relPath: string) {
  return readFileSync(join(root, relPath), 'utf8');
}

function parseWithoutImports(source: string) {
  const cleaned = source.replace(/^@import[^;]+;\s*/gm, '');
  const errors: string[] = [];
  const ast = parse(cleaned, {
    onParseError(err) {
      errors.push(err.formattedMessage || err.message);
    },
  });
  return { ast, errors, cleaned };
}

function layerPrelude(node: Extract<CssNode, { type: 'Atrule' }>) {
  return node.prelude
    ? generate(node.prelude)
        .trim()
        .replace(/\s*,\s*/g, ', ')
    : '';
}

function inspectTopLevelLayers(ast: CssNode) {
  const children = ast.type === 'StyleSheet' ? ast.children.toArray() : [];
  const unlayeredRules = children
    .filter((node) => node.type === 'Rule')
    .map((node) => generate(node.prelude));
  const layers = children.filter(
    (node): node is Extract<CssNode, { type: 'Atrule' }> =>
      node.type === 'Atrule' && node.name === 'layer',
  );
  const hasLayerOrder = layers.some(
    (node) =>
      !node.block && layerPrelude(node) === 'ui-sdk, tw-base, tw-variants',
  );
  const hasTwBaseLayer = layers.some(
    (node) => Boolean(node.block) && layerPrelude(node) === 'tw-base',
  );
  return { hasLayerOrder, hasTwBaseLayer, unlayeredRules };
}

function collectTokenVars(ast: CssNode) {
  const declaredVars = new Set<string>();
  const referencedVars = new Set<string>();

  walk(ast, (node) => {
    if (node.type !== 'Declaration') return;
    if (node.property.startsWith('--tw-')) {
      declaredVars.add(node.property);
    }
    const valueText = generate(node.value);
    for (const match of valueText.matchAll(/var\(\s*(--tw-[a-z0-9-]+)/g)) {
      referencedVars.add(match[1]);
    }
  });

  return { declaredVars, referencedVars };
}

function collectLayerSummary(ast: CssNode) {
  return {
    ...inspectTopLevelLayers(ast),
    ...collectTokenVars(ast),
  };
}

describe('invitation base layer stylesheets', () => {
  it.each(cssFiles)(
    '%s is pure valid CSS wrapped in @layer tw-base with explicit layer order',
    (file) => {
      const source = readCss(file);
      expect(source).not.toMatch(
        /@apply\b|@theme\b|@custom-variant\b|@utility\b/,
      );
      const { ast, errors } = parseWithoutImports(source);
      expect(errors).toEqual([]);

      const summary = collectLayerSummary(ast);
      expect(summary.hasLayerOrder).toBe(true);
      expect(summary.hasTwBaseLayer).toBe(true);
      expect(summary.unlayeredRules).toEqual([]);
    },
  );

  it('declares defaults for all 11 canonical tokens and consumes them across base, RSVP, and Wishes', () => {
    const base = collectLayerSummary(
      parseWithoutImports(readCss('components/invitation/base.css')).ast,
    );
    const rsvp = collectLayerSummary(
      parseWithoutImports(readCss('components/invitation/rsvp.css')).ast,
    );
    const wishes = collectLayerSummary(
      parseWithoutImports(readCss('components/invitation/wishes.css')).ast,
    );

    const allReferenced = new Set([
      ...base.referencedVars,
      ...rsvp.referencedVars,
      ...wishes.referencedVars,
    ]);

    for (const token of Object.keys(defaultTokens)) {
      expect(
        base.declaredVars.has(token),
        `base.css should declare ${token}`,
      ).toBe(true);
      expect(
        allReferenced.has(token),
        `base stylesheets should consume ${token}`,
      ).toBe(true);
    }

    // RSVP and Wishes must bind to theme tokens rather than relying solely on currentColor
    for (const token of [
      '--tw-surface',
      '--tw-border',
      '--tw-accent',
      '--tw-radius',
    ]) {
      expect(
        rsvp.referencedVars.has(token),
        `rsvp.css should consume ${token}`,
      ).toBe(true);
      expect(
        wishes.referencedVars.has(token),
        `wishes.css should consume ${token}`,
      ).toBe(true);
    }
  });

  it('styles native form controls and dark-safe option/placeholder/focus states using tokens', () => {
    const { cleaned } = parseWithoutImports(
      readCss('components/invitation/base.css'),
    );
    expect(cleaned).toMatch(/\.tw-invitation-root\s+option/);
    expect(cleaned).toMatch(/::placeholder/);
    expect(cleaned).toMatch(/:focus-visible/);
    expect(cleaned).toMatch(/caret-color:\s*var\(--tw-accent\)/);
  });

  it('defines complete base layout rules for hero, greeting, monogram, countdown, timeline, gallery, and occasion details', () => {
    const { ast } = parseWithoutImports(
      readCss('components/invitation/base.css'),
    );
    const rules = new Map<string, Set<string>>();

    walk(ast, (node) => {
      if (node.type !== 'Rule') return;
      const selector = generate(node.prelude);
      const props = new Set<string>();
      walk(node.block, (child) => {
        if (child.type === 'Declaration') props.add(child.property);
      });
      for (const part of selector.split(',')) {
        const key = part.trim();
        const existing = rules.get(key) ?? new Set<string>();
        for (const p of props) existing.add(p);
        rules.set(key, existing);
      }
    });

    function hasSelectorWithProp(fragment: string, prop: string) {
      for (const [selector, props] of rules) {
        if (selector.includes(fragment) && props.has(prop)) return true;
      }
      return false;
    }

    // Hero grid & typography
    expect(hasSelectorWithProp('.tw-hero-grid', 'display')).toBe(true);
    expect(hasSelectorWithProp('.tw-hero-frame', 'border-radius')).toBe(true);
    expect(hasSelectorWithProp('.tw-hero-img', 'object-fit')).toBe(true);
    expect(hasSelectorWithProp('.tw-couple-names', 'font-family')).toBe(true);
    expect(hasSelectorWithProp('.tw-ampersand', 'font-family')).toBe(true);

    // Desktop & mobile greeting
    expect(hasSelectorWithProp('.tw-guest-greeting', 'background-color')).toBe(
      true,
    );
    expect(hasSelectorWithProp('.tw-guest-name-plate', 'border')).toBe(true);
    expect(hasSelectorWithProp('.tw-guest-name-value', 'font-family')).toBe(
      true,
    );

    // Monogram base
    expect(hasSelectorWithProp('.tw-monogram', 'border-radius')).toBe(true);
    expect(hasSelectorWithProp('.tw-monogram', 'display')).toBe(true);

    // Countdown grid
    expect(hasSelectorWithProp('.tw-countdown-grid', 'display')).toBe(true);
    expect(hasSelectorWithProp('.tw-countdown-unit', 'background-color')).toBe(
      true,
    );
    expect(hasSelectorWithProp('.tw-countdown-label', 'text-transform')).toBe(
      true,
    );

    // Love Story timeline
    expect(hasSelectorWithProp('.tw-story-timeline', 'display')).toBe(true);
    expect(hasSelectorWithProp('.tw-story-item', 'display')).toBe(true);
    expect(hasSelectorWithProp('.tw-story-pin', 'border-radius')).toBe(true);
    expect(hasSelectorWithProp('.tw-story-card', 'background-color')).toBe(
      true,
    );
    expect(hasSelectorWithProp('.tw-story-img', 'object-fit')).toBe(true);

    // Photo gallery grid
    expect(hasSelectorWithProp('.tw-gallery-grid', 'display')).toBe(true);
    expect(hasSelectorWithProp('.tw-gallery-card', 'aspect-ratio')).toBe(true);
    expect(hasSelectorWithProp('.tw-gallery-img', 'object-fit')).toBe(true);
    expect(hasSelectorWithProp('.tw-gallery-caption', 'position')).toBe(true);

    // Occasion details & active tab
    expect(hasSelectorWithProp('.tw-occasion-details', 'display')).toBe(true);
    expect(hasSelectorWithProp('.tw-occasion-detail-row', 'display')).toBe(
      true,
    );
    expect(hasSelectorWithProp('.tw-detail-label', 'text-transform')).toBe(
      true,
    );
    expect(hasSelectorWithProp('.tw-occasion-name', 'font-family')).toBe(true);
    expect(
      hasSelectorWithProp('.tw-occasion-tab[aria-selected', 'background-color'),
    ).toBe(true);
  });
});
