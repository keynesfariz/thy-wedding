import {
  generate,
  walk,
  type CssNode,
  type Declaration,
  type Rule,
  type StyleSheet,
} from 'css-tree';
import { parseColor, formatColor } from '@ui-sdk/core/color';
import type { ThemeConfig } from './theme-config';
import { aiVariables, resolvedValue } from './css-values';
import { parseCssColor, contrastRatio, compositeOver } from './eval-checks';
import { hookSelectors, slots } from './hooks';

type Palette = Record<string, string>;
type Context = {
  resolve: (value: CssNode) => string;
  surfaces: string[];
  accent: string;
  large: Set<string>;
  fullBleed: boolean;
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
export function targetOf(selector: CssNode) {
  return generate(selector).replace(/^\.tw-invitation-root /, '');
}
function targetsOf(rule: Rule) {
  if (rule.prelude.type !== 'SelectorList') return [];
  return rule.prelude.children.toArray().map(targetOf);
}

export function effectiveRules(ast: StyleSheet) {
  const byTarget = new Map<string, Map<string, Declaration>>();
  for (const rule of ast.children.toArray()) {
    if (rule.type !== 'Rule') continue;
    for (const target of targetsOf(rule)) {
      const declarations =
        byTarget.get(target) ?? new Map<string, Declaration>();
      byTarget.set(target, declarations);
      rule.block.children.forEach((item) => {
        if (item.type !== 'Declaration') return;
        if (item.important || !declarations.get(item.property)?.important)
          declarations.set(item.property, item);
      });
    }
  }
  return byTarget;
}
function legible(value: string, backgrounds: string[], minimum: number) {
  const parsed = parseColor(value);
  if (parsed?.alpha !== 1) return false;
  const color = parseCssColor(formatColor(parsed, 'hex'));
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

function boundary(property: string, value: string, surfaces: string[]) {
  if (property.endsWith('-color')) return legible(value, surfaces, 3);
  const match =
    /^(?:([\d.]+)px (?:solid|dashed|double|dotted) )(#[a-f0-9]{3,8}|rgb\(.+\))$/i.exec(
      value,
    );
  if (!match) return false;
  const width = Number(match[1]);
  return width >= 1 && width <= 12 && legible(match[2], surfaces, 3);
}

const inverse =
  /^\.(?:tw-(?:btn-primary|nav-link--cta|cover-cta|submit-btn))\b/;
const mixed =
  /^(?:\.tw-(?:occasion-tab(?:-title|-meta)?|toggle-btn|nav-link)(?:$|[:\[])|\[data-slot="(?:toggle|tabs-tab|button)"\])/;
const protectedPaint =
  /^(?:#tw-cover|\.tw-(?:cover(?!-cta)|gallery-caption|video-preview|video-frame|lightbox|rsvp-radio-dot)|\[data-slot="radio-indicator"\])/;
const heroOverlay =
  /^\.tw-(?:hero-(?:content|grid|scrim|quote)|couple-names|ampersand|partner-name|wedding-date|wedding-meta)$/;
const paintable = new Set(
  [...direct].filter((target) => !protectedPaint.test(target)),
);
function paint(target: string, item: Declaration, context: Context) {
  const { property } = item;
  if (context.fullBleed && heroOverlay.test(target))
    return /^color:var\(--tw-(?:ink|ink-muted|accent)\)$/.test(generate(item));
  const value = context.resolve(item.value);
  if (/^(?:border|outline)/.test(property))
    return boundary(property, value, context.surfaces);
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

function fontSizeRem(value: string) {
  const match = /^(\d+(?:\.\d+)?|\.\d+)(px|rem|em)$/i.exec(value.trim());
  if (!match) return null;
  const rem = Number(match[1]) / (match[2].toLowerCase() === 'px' ? 16 : 1);
  return rem >= 0.7 && rem <= 8 ? rem : null;
}

function fontSize(value: string) {
  if (!value.startsWith('clamp(')) return fontSizeRem(value) !== null;
  if (!value.endsWith(')')) return false;
  const parts = value.slice(6, -1).split(',');
  if (parts.length !== 3) return false;
  const min = fontSizeRem(parts[0]);
  const max = fontSizeRem(parts[2]);
  return min !== null && max !== null && min <= max;
}
function safeZIndex(value: string) {
  return /^auto$/i.test(value) || (/^\d+$/.test(value) && Number(value) <= 40);
}

const heroMediaProperties = new Set(['object-fit', 'max-height', 'width']);

function structuralOverride(
  property: string,
  target: string,
  value: string,
): boolean | null {
  if (property === 'font-size') return direct.has(target) && fontSize(value);
  if (property === 'line-height') return Number(value) >= 1;
  if (property === 'z-index') return safeZIndex(value);
  return null;
}

export function validOverride(
  item: Declaration,
  target: string,
  context: Context,
) {
  const { property } = item;
  if (property.startsWith('--tw-ai-')) return target === '.tw-invitation-root';
  if (
    decoration.test(property) ||
    (target === '.tw-hero-img' && heroMediaProperties.has(property))
  )
    return true;
  const structural = structuralOverride(
    property,
    target,
    context.resolve(item.value),
  );
  if (structural !== null) return structural;
  if (!paints.test(property) || !paintable.has(target)) return false;
  return paint(target, item, context);
}

export type ContrastViolation = {
  selector: string;
  property?: string;
  value?: string;
  reason?: 'motion' | 'conditional_variable' | 'unsupported_selector';
};

function declarationViolations(
  item: Declaration,
  targets: string[],
  conditional: boolean,
  context: Context,
): ContrastViolation[] {
  const value = generate(item.value);
  if (conditional && item.property.startsWith('--tw-ai-')) {
    return targets.map((selector) => ({
      selector,
      property: item.property,
      value,
      reason: 'conditional_variable',
    }));
  }
  return targets
    .filter((target) => !validOverride(item, target, context))
    .map((selector) => ({
      selector,
      property: item.property,
      value,
    }));
}

function ruleViolations(
  rule: Rule,
  atruleName: string | undefined,
  context: Context,
): ContrastViolation[] {
  if (atruleName === 'keyframes') {
    return [{ selector: '@keyframes', reason: 'motion' }];
  }
  const targets = targetsOf(rule);
  if (!targets.length) {
    return [
      { selector: 'unsupported selector', reason: 'unsupported_selector' },
    ];
  }
  const conditional = Boolean(atruleName);
  return rule.block.children
    .toArray()
    .flatMap((item) =>
      item.type === 'Declaration'
        ? declarationViolations(item, targets, conditional, context)
        : [{ selector: targets[0], reason: 'unsupported_selector' as const }],
    );
}

// Use the compiled tokens and type-checked scalar values on the surviving AST.
// Fail closed on paint or structure we cannot prove safe across the cascade.
export function contrastContext(
  ast: CssNode,
  tokens: Palette,
  theme?: Partial<ThemeConfig>,
) {
  const values = new Map([...Object.entries(tokens), ...aiVariables(ast)]);
  const context = {
    resolve: (value: CssNode) => resolvedValue(value, values),
    surfaces: [tokens['--tw-bg'], tokens['--tw-surface']],
    accent: tokens['--tw-accent'],
    large: largeHeadings(ast),
    fullBleed: theme?.hero === 'full-bleed',
  };
  if (theme?.cards === 'tinted') {
    const accent = parseCssColor(context.accent)!;
    const { r, g, b } = compositeOver(
      { ...accent, a: 0.07 },
      parseCssColor(tokens['--tw-surface'])!,
    );
    context.surfaces.push('rgb(' + [r, g, b].join(',') + ')');
  }
  return context;
}

export function contrastViolations(
  ast: CssNode,
  context: Context,
): ContrastViolation[] {
  const seen = new Set<string>();
  const violations: ContrastViolation[] = [];
  walk(ast, {
    visit: 'Rule',
    enter(rule) {
      for (const violation of ruleViolations(
        rule,
        this.atrule?.name,
        context,
      )) {
        const key = [
          violation.selector,
          violation.property ?? '',
          violation.value ?? '',
          violation.reason ?? '',
        ].join('\0');
        if (!seen.has(key)) {
          seen.add(key);
          violations.push(violation);
        }
      }
    },
  });
  return violations;
}

function violationDetail(violation: ContrastViolation) {
  const decl =
    violation.property && violation.value
      ? `${violation.property}: ${violation.value}`
      : '';
  const reason = violation.reason?.replace('_', ' ') ?? '';
  if (decl && reason) return `${decl} (${reason})`;
  return decl || reason || 'invalid rule';
}

export function formatContrastViolations(violations: ContrastViolation[]) {
  const bySelector = new Map<string, string[]>();
  for (const violation of violations) {
    const details = bySelector.get(violation.selector) ?? [];
    details.push(violationDetail(violation));
    bySelector.set(violation.selector, details);
  }
  return [...bySelector.entries()]
    .map(([selector, details]) => `${selector} (${details.join('; ')})`)
    .join(', ');
}
