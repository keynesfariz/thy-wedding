# Research: AI Design Generation `invalid_output` Failures

**Ticket:** #153 (Parent Map #150)  
**Scope:** Primary-source code audit of the AI design generation pipeline (`lib/designs/` and `supabase/schemas/72_generation.sql`).

## 1. Pipeline Trace & Where `invalid_output` Originates

`generateDesign` (`lib/designs/gemini.ts:300-351`) runs a two-stage LLM pipeline using Vercel AI SDK `generateText` + `Output.object({ schema })` (`maxRetries: 0`):

1. **Stage 1 — Director (`models.director`, default `gemini-2.5-flash`):** Produces `directionSchema` JSON (`lib/designs/gemini.ts:41-66`) and validates/repairs tokens via `verifyDirection()` (`lib/designs/gemini.ts:165-186`).
2. **Stage 2 — Stylist (`models.stylist`, default `gemini-2.5-pro`):** Produces `{ summary, cssOverrides }` (`lib/designs/gemini.ts:67-70`) and validates via `version()` -> `sanitizeGeneratedDesign()` (`lib/designs/gemini.ts:187-229`, `lib/designs/quality.ts:62-129`). On revisions, `retainedCss()` (`lib/designs/revision-css.ts:122-163`) merges retained rules and re-runs `sanitizeGeneratedDesign()`.

In the `catch` block (`lib/designs/gemini.ts:346-350`):

```ts
const code =
  error instanceof Repair ? 'invalid_output' : 'generation_failed';
await run.refund(signal.aborted ? 'timeout' : code, stats);
```

Every `Repair` exception that survives `withRepair()` is collapsed into `error_code = 'invalid_output'` in `generation_runs` (`supabase/schemas/72_generation.sql:43-45`).

---

## 2. Root Causes

### A. Blind Observability (Error Details Discarded)
- `generateDesign` (`lib/designs/gemini.ts:346-350`) discards `error.message` (which holds the exact Zod path, sanitizer code, missing hook group, or failing selector).
- Neither `generation_runs` nor server logs record the underlying failure sub-code (`unsafe_css`, `missing_styles`, `invalid_contrast`, `invalid_font`, `css_parse_error`, `schema_validation`, etc.), making production `invalid_output` spikes impossible to triage from telemetry alone.

### B. Single Shared Repair Budget Across Two Independent Stages
- `withRepair()` (`lib/designs/gemini.ts:289-299`) guards retries with a single boolean `stats.repair_retry_triggered`.
- If Stage 1 (Director) consumes the retry and succeeds, Stage 2 (Stylist) gets **zero retries** — any first-attempt CSS/contrast/hook violation immediately fails with `invalid_output`.

### C. Fail-Closed Stage 2 CSS & Contrast Gates (`lib/designs/quality.ts`, `lib/designs/contrast.ts`)
Any of the following throws `new Repair(safe.message)` (`lib/designs/gemini.ts:212`):

1. **Prompt vs. Validator Contradiction on `cqi` Typography:** `semanticHookManifest` (`lib/designs/prompt.ts:15`) tells the model *"Use @container tw-page and cqi units for responsive spacing and typography"*, yet `fontSize()` (`lib/designs/contrast.ts:137-143`) rejects bare `cqi` values (only `px|rem|em` or `clamp(<px|rem|em>, ..., ...)` pass), causing `invalid_contrast`.
2. **Zero-Tolerance Sanitizer Warnings (`unsafe_css`, `lib/designs/quality.ts:81-92`):** Any sanitizer warning other than `font_fallback` (e.g., a single dropped declaration, selector, at-rule, or `z_index_clamped`) fails the entire run instead of proceeding with the sanitized CSS.
3. **Strict Property & Paint Allowlists (`invalid_contrast`, `lib/designs/contrast.ts:113-161`):**
   - `validOverride()` rejects any property outside `decoration` (`font-family/weight/style`, `letter-spacing`, `text-align/transform/decoration`, `border-radius`, `padding*`), `font-size`, `line-height`, and `paints` (so `margin`, `gap`, `display`, `box-shadow`, `opacity`, `transform`, `transition`, `background-image`, etc. all fail).
   - `border` shorthand must strictly match `<1..12>px <solid|dashed|double|dotted> <#hex|rgb(...)>` (`lib/designs/contrast.ts:99-107`); `border: none`, `border: 0`, or `rem` widths fail.
   - `background` / `background-color` must literally match `--tw-bg`, `--tw-surface`, or `--tw-accent` (for inverse buttons); `transparent` or custom hexes fail (`lib/designs/contrast.ts:127-128`).
   - Any paint on `mixed` or `protectedPaint` selectors (`.tw-nav-link`, `.tw-toggle-btn`, `.tw-occasion-tab`, `[data-slot="button"]`, etc.) fails.
4. **Exact `font-family` Variable Regex (`invalid_font`, `lib/designs/quality.ts:93-106`):** `font-family` must match `/^var\(--tw-font-(?:display|body|script)\)$/` verbatim; adding a fallback (e.g., `var(--tw-font-display), serif`) fails.
5. **Mandatory Coverage of Every Hook Group (`missing_styles`, `lib/designs/quality.ts:46-60, 108-117`):** Every group in `hooks` must have at least one visible, non-default, non-zero declaration on a direct hook selector (even for disabled pages).

### D. Strict Stage 1 / Stage 2 Schema & Token Validation
- Both `directionSchema` and `schema` use `z.strictObject(...)` (`lib/designs/gemini.ts:41-70`). Extra keys, truncated JSON, non-enum font names, invalid `changes` keys, 8-digit hex colors, or strings over 500 chars trigger `NoObjectGeneratedError`, wrapped as `Repair` by `schemaFailure()` (`lib/designs/gemini.ts:241-254`).
- `verifyDirection()` (`lib/designs/gemini.ts:165-186`) throws `Repair` if `repairPalette()` or `compileTokens()` returns `null` (e.g., `--tw-radius` outside `validRadius` in `lib/designs/tokens.ts:24-31`).

### E. Low-Signal Repair Prompting
- `unreadableTarget()` (`lib/designs/contrast.ts:198-224`) stops at the first failing rule and returns only the selector (or `'unsupported selector'`), omitting the offending property/value.
- `withRepair()` appends `\nCorrect this validation error: <message>` to the original prompt without including the model's prior output, so the model often fixes one issue while introducing another.

---

## 3. Candidate Fixes for Grilling

1. **Persist & log failure sub-codes/details** (e.g., `error_detail` or structured log with `safe.code`, failing selector/property, and Zod issues) so production failures are immediately diagnosable.
2. **Give Stage 1 and Stage 2 independent repair budgets** (e.g., 1 retry per stage instead of 1 shared boolean).
3. **Fix the `cqi` prompt/validator contradiction** — either allow `cqi` in `fontSize()` (within safe bounds) or clarify in `semanticHookManifest` that `font-size` must use `rem`/`px` or `clamp(minRem, ...cqi, maxRem)`.
4. **Enrich repair feedback** — return all failing selectors + offending properties/values from `unreadableTarget()` and pass the prior attempt (or targeted diff) on repair retry.
5. **Re-evaluate fail-closed vs. strip-and-continue for benign sanitizer drops** (e.g., `z_index_clamped` or dropped unsupported declarations when the remaining stylesheet still passes `missing_styles` and `unreadableTarget`).
