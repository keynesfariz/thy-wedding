import {
  generate,
  walk,
  type CssNode,
  type Declaration,
  type Rule,
} from 'css-tree';
import { aiVariables, resolvedValue } from './css-values';
import { parseCssColor, contrastRatio } from './eval-checks';
import { hookSelectors, slots } from './hooks';

type Palette = Record<string, string>;
type Context = {
  values: Map<string, string>;
  surfaces: string[];
  accent: string;
  large: Set<string>;
};
const direct = new Set([
  ...hookSelectors,
  ...slots.map((slot) => '[data-slot="' + slot + '"]'),
]);
const headings = new Set([
  '.tw-section-title',
  '.tw-story-heading',
  '.tw-page-hero-title',
  '.tw-faq-category-title',
  '.tw-block-title',
]);
export function targetsOf(rule: Rule) {
  if (rule.prelude.type !== 'SelectorList') return [];
  return rule.prelude.children
    .toArray()
    .map((node) => generate(node).replace(/^\.tw-invitation-root /, ''));
}

function legible(value: string, backgrounds: string[], minimum: number) {
  const color = parseCssColor(value);
  return (
    !!color &&
    color.a === 1 &&
    backgrounds.every(
      (bg) => contrastRatio(color, parseCssColor(bg)!) >= minimum,
    )
  );
}

// Only independent large headings can use 3:1. Any competing size rule
// (including responsive ones) must leave them large at every width.
function largeHeadings(ast: CssNode) {
  const large = new Set<string>(),
    uncertain = new Set<string>();
  walk(ast, {
    visit: 'Rule',
    enter(rule) {
      const titles = targetsOf(rule).filter((target) => headings.has(target));
      for (const item of rule.block.children.toArray()) {
        if (item.type !== 'Declaration' || item.property !== 'font-size')
          continue;
        const size = generate(item.value);
        const fixedLarge =
          /^\d+(?:\.\d+)?px$/.test(size) && parseFloat(size) >= 24;
        if (!fixedLarge) titles.forEach((title) => uncertain.add(title));
        else if (!this.atrule) titles.forEach((title) => large.add(title));
      }
    },
  });
  return large.difference(uncertain);
}

function boundary(value: string, surfaces: string[]) {
  const match =
    /^(?:([\d.]+)px (?:solid|dashed|double|dotted) )?(#[a-f0-9]{3,8}|rgb\(.+\))$/i.exec(
      value,
    );
  if (!match) return false;
  const width = Number(match[1] ?? 1);
  return width >= 1 && width <= 12 && legible(match[2], surfaces, 3);
}

const inverse =
  /^\.(?:tw-(?:btn-primary|nav-link--cta|cover-cta|submit-btn))\b/;
const mixed =
  /^(?:\.tw-(?:occasion-tab(?:-title|-meta)?|toggle-btn|nav-link)(?:$|[:\[])|\[data-slot="(?:toggle|tabs-tab|button)"\])/;
function paint(
  target: string,
  property: string,
  value: string,
  context: Context,
) {
  if (!direct.has(target)) return false;
  if (/^(?:border|outline)/.test(property))
    return boundary(value, context.surfaces);
  if (mixed.test(target)) return false;
  const filled = inverse.test(target);
  const backgrounds = filled ? [context.accent] : context.surfaces;
  if (property !== 'color')
    return target === '.tw-section-rule' || backgrounds.includes(value);
  return legible(value, backgrounds, context.large.has(target) ? 3 : 4.5);
}

const decoration =
  /^(?:font-(?:family|weight|style)|letter-spacing|text-(?:align|transform|decoration)|border-radius|padding(?:-(?:inline|block|top|bottom|left|right))?)$/;
const paints =
  /^(?:color|background(?:-color)?|border(?:-(?:inline|block|top|bottom|left|right))?(?:-color)?|outline(?:-color)?)$/;

function fontSize(value: string) {
  const match = /^(?:clamp\()?([\d.]+)(px|rem|em)(?:,[^,]+,[^,]+\))?$/.exec(
    value,
  );
  if (!match) return false;
  const rem = Number(match[1]) / (match[2] === 'px' ? 16 : 1);
  return rem >= 0.7 && rem <= 8;
}
function valid(item: Declaration, target: string, context: Context) {
  const { property } = item;
  if (property.startsWith('--tw-ai-')) return target === '.tw-invitation-root';
  if (decoration.test(property)) return true;
  if (
    target === '.tw-hero-img' &&
    ['object-fit', 'max-height', 'width'].includes(property)
  )
    return true;
  const value = resolvedValue(item.value, context.values);
  if (property === 'font-size') return direct.has(target) && fontSize(value);
  if (property === 'line-height') return Number(value) >= 1;
  return paints.test(property) && paint(target, property, value, context);
}

function readable(rule: Rule, targets: string[], context: Context) {
  if (!targets.length) return false;
  return rule.block.children
    .toArray()
    .every(
      (item) =>
        item.type === 'Declaration' &&
        targets.every((target) => valid(item, target, context)),
    );
}

// Use the compiled tokens and type-checked scalar values on the surviving AST.
// Fail closed on paint or structure we cannot prove safe across the cascade.
export function unreadableTarget(ast: CssNode, tokens: Palette) {
  const context = {
    values: new Map([...Object.entries(tokens), ...aiVariables(ast)]),
    surfaces: [tokens['--tw-bg'], tokens['--tw-surface']],
    accent: tokens['--tw-accent'],
    large: largeHeadings(ast),
  };
  let failure = '';
  walk(ast, {
    visit: 'Rule',
    enter(rule) {
      const targets = targetsOf(rule);
      if (this.atrule?.name === 'keyframes') failure = 'motion';
      if (
        this.atrule &&
        rule.block.children.some(
          (item) =>
            item.type === 'Declaration' && item.property.startsWith('--tw-ai-'),
        )
      )
        failure = 'conditional variable';
      if (!readable(rule, targets, context))
        failure =
          targets.find((target) => direct.has(target)) ??
          'unsupported selector';
      if (failure) return walk.break;
    },
  });
  return failure;
}
