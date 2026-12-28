import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse, generate, type CssNode } from 'css-tree';
import { describe, expect, it } from 'vitest';
import {
  CARD_VARIANTS,
  HEADER_VARIANTS,
  HERO_VARIANTS,
  MOTIF_VARIANTS,
  NAV_VARIANTS,
} from '@/lib/designs/theme-config';

const variantsPath = join(process.cwd(), 'components/invitation/variants.css');

function layerPrelude(node: Extract<CssNode, { type: 'Atrule' }>) {
  return node.prelude
    ? generate(node.prelude)
        .trim()
        .replace(/\s*,\s*/g, ', ')
    : '';
}

describe('invitation variants layer stylesheet', () => {
  it('is pure valid CSS wrapped inside @layer tw-variants with explicit layer order and zero url() or @import', () => {
    const source = readFileSync(variantsPath, 'utf8');
    expect(source).not.toMatch(
      /@import\b|@apply\b|@theme\b|@custom-variant\b|@utility\b|url\(/i,
    );

    const errors: string[] = [];
    const ast = parse(source, {
      onParseError(err) {
        errors.push(err.formattedMessage || err.message);
      },
    });
    expect(errors).toEqual([]);

    const children = ast.type === 'StyleSheet' ? ast.children.toArray() : [];
    const unlayeredRules = children.filter((node) => node.type === 'Rule');
    expect(unlayeredRules).toEqual([]);

    const layers = children.filter(
      (node): node is Extract<CssNode, { type: 'Atrule' }> =>
        node.type === 'Atrule' && node.name === 'layer',
    );
    expect(
      layers.some(
        (node) =>
          !node.block && layerPrelude(node) === 'ui-sdk, tw-base, tw-variants',
      ),
    ).toBe(true);
    expect(
      layers.some(
        (node) => Boolean(node.block) && layerPrelude(node) === 'tw-variants',
      ),
    ).toBe(true);
  });

  it('defines selectors for every non-default hero, header, cards, nav, and motif variant', () => {
    const source = readFileSync(variantsPath, 'utf8');

    for (const hero of HERO_VARIANTS.filter((v) => v !== 'split')) {
      expect(source).toContain(`data-tw-hero='${hero}'`);
    }
    for (const header of HEADER_VARIANTS.filter((v) => v !== 'centered')) {
      expect(source).toContain(`data-tw-header='${header}'`);
    }
    for (const cards of CARD_VARIANTS.filter((v) => v !== 'elevated')) {
      expect(source).toContain(`data-tw-cards='${cards}'`);
    }
    for (const nav of NAV_VARIANTS.filter((v) => v !== 'bar')) {
      expect(source).toContain(`data-tw-nav='${nav}'`);
    }
    for (const motif of MOTIF_VARIANTS.filter((v) => v !== 'none')) {
      expect(source).toContain(`data-tw-motif='${motif}'`);
    }
  });
});
