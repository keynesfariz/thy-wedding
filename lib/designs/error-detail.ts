import { knownViolationSelectors } from './hooks';
import { withoutContacts } from './privacy';
import type { sanitizeGeneratedDesign } from './quality';

export class ContentFilterError extends Error {}

export type GenerationStage = 'director' | 'stylist' | 'settlement';

type SafeContrastViolation = {
  selector: string;
  property?: string;
  value?: string;
  reason?: string;
};

export type GenerationErrorDetail = {
  stage: GenerationStage;
  reason?: string;
  fields?: string[];
  warningCodes?: string[];
  missingGroups?: string[];
  violations?: SafeContrastViolation[];
  location?: string;
};

type QualityFailure = Extract<
  ReturnType<typeof sanitizeGeneratedDesign>,
  { ok: false }
>;

type ContrastViolation = Extract<
  QualityFailure,
  { code: 'invalid_contrast' }
>['violations'][number];

export type GenerationErrorCode =
  | QualityFailure['code']
  | 'schema_validation'
  | 'timeout'
  | 'generation_failed';

export type GenerationFailureOutcome = {
  code: GenerationErrorCode;
  detail: GenerationErrorDetail;
};

function safeViolationValue(value: string | undefined) {
  if (!value || value.length > 64) return undefined;
  if (/["']|https?:|@/i.test(value)) return undefined;
  return withoutContacts(value) === value ? value : undefined;
}

function sanitizeViolation(
  violation: ContrastViolation,
): SafeContrastViolation {
  const result: SafeContrastViolation = {
    selector: knownViolationSelectors.has(violation.selector)
      ? violation.selector
      : 'custom_selector',
  };
  if (violation.property) {
    result.property = violation.property.startsWith('--tw-ai-')
      ? '--tw-ai-*'
      : violation.property;
  }
  const value = safeViolationValue(violation.value);
  if (value) result.value = value;
  if (violation.reason) result.reason = violation.reason;
  return result;
}

export function detailFromQuality(
  failure: QualityFailure,
): GenerationErrorDetail {
  switch (failure.code) {
    case 'css_parse_error':
      return { stage: 'stylist', location: failure.message };
    case 'unsafe_css':
      return { stage: 'stylist', warningCodes: failure.warningCodes };
    case 'missing_styles':
      return { stage: 'stylist', missingGroups: failure.missingGroups };
    case 'invalid_contrast':
      return {
        stage: 'stylist',
        violations: failure.violations.slice(0, 25).map(sanitizeViolation),
      };
    default:
      return { stage: 'stylist', reason: failure.code };
  }
}

export function failureOutcome(
  stage: GenerationStage,
  error: unknown,
  aborted: boolean,
  repair: GenerationFailureOutcome | null,
): GenerationFailureOutcome {
  if (aborted) return { code: 'timeout', detail: { stage, reason: 'timeout' } };
  if (repair) return repair;
  if (error instanceof ContentFilterError) {
    return {
      code: 'generation_failed',
      detail: { stage, reason: 'content_filter' },
    };
  }
  return {
    code: 'generation_failed',
    detail: {
      stage,
      reason: stage === 'settlement' ? 'completion_failed' : 'upstream_error',
    },
  };
}
