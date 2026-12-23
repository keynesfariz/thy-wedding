# Audit: Current AI Design Version CSS Pipeline and Failure Modes

**Ticket:** [#86](https://github.com/keynesfariz/thy-wedding/issues/86) (Parent Map: [#85](https://github.com/keynesfariz/thy-wedding/issues/85), Blocking: [#87](https://github.com/keynesfariz/thy-wedding/issues/87))  
**Date:** 2026-12-23  
**Scope:** End-to-end audit of ThyWedding's AI **Design Version** generation, sanitization, preview, and public rendering pipeline (`lib/designs/*`, `components/invitation/*`, `components/canvas/*`, `app/api/designs/[versionId]/style.css/route.ts`).

---

## Executive Summary

Current AI-generated **Design Versions** fail across all three observed dimensions—generic/flat aesthetics, broken visuals/sub-pages, and weak prompt/reference fidelity—because of a **broken contract between the DOM/base stylesheet, the token compiler, the prompt manifest, and the CSS sanitizer**:

1. **`base.css` never consumes the 11 design tokens** (`--tw-bg`, `--tw-surface`, `--tw-ink`, `--tw-accent`, `--tw-radius`, `--tw-font-*`, etc.) and is **missing structural layout CSS** for core Home and **Occasion** blocks (`.tw-hero-grid`, `.tw-gallery-grid`, `.tw-story-timeline`, `.tw-countdown-grid`, `.tw-occasion-detail-row`, desktop `.tw-guest-greeting`).
2. **`semanticHookManifest` hides ~90% of the real DOM**, exposing only 17 section IDs and 13 classes out of 150+ `.tw-*` classes across Home, Events, RSVP, Gifts, and FAQ—forcing Gemini to either leave most of the invitation unstyled or hallucinate selectors.
3. **No CSS `@layer` boundary, no WCAG contrast check, and silent sanitizer stripping** allow AI rules to clobber mobile `@container` rules, produce invisible white-on-white inputs on dark themes, and drop custom properties (`--*`), CSS nesting (`&`), `var(--tw-*, fallback)`, and decorative motifs without triggering a repair retry.
4. **Revisions and reference images are structurally starved of signal**: `styleHints()` erases ~85% of the parent **Design Version**'s CSS on every iteration, `summarize()` discards most aesthetic vocabulary, `redactPrompt()` strips words matching any **Guest**'s name (e.g., *Rose*, *Sage*, *Olive*, *Gold*, *Ivory*), and reference images are attached raw with zero visual-extraction guidance.

Solving these issues requires fixing both the **rendering foundation** (complete `@layer tw-base` + token bindings + contrast invariants) and deciding in [#87](https://github.com/keynesfariz/thy-wedding/issues/87) whether to stay purely CSS-override-based (Option 1) or introduce a **Structured Theme System** with declarative layout/surface/motif variants plus targeted AI CSS polish (Options 2 & 3).

---

## End-to-End Pipeline Map

| Stage | Primary Source Files | Responsibility |
| --- | --- | --- |
| **1. Authoring UI** | `components/canvas/studio.tsx`, `components/canvas/composer.tsx`, `components/canvas/editor.tsx` | Collects `vibes`, `palette` (0–4 hex), `prompt` (≤500 chars), `referenceIds` (0–3), and `parentVersionId`; renders `CanvasFrame` preview and manual "Customize & CSS" token/CSS editor. |
| **2. Brief Assembly** | `lib/designs/brief.ts`, `lib/designs/structure.ts`, `lib/designs/privacy.ts` | Validates payload, downloads private `ai_reference` images from `design-references` bucket, loads parent CSS + 3-turn lineage, loads enabled Home feature keys, redacts partner/guest names from prompt. |
| **3. Prompt & LLM** | `lib/designs/prompt.ts`, `lib/designs/gemini.ts`, `lib/designs/stream.ts` | Calls `generateText` (`gemini-2.5-pro`, fallback `gemini-2.5-flash`) with `Output.object({ schema })`, 60 s timeout, 1 repair retry on `Repair` error, streaming NDJSON progress phases. |
| **4. Token & CSS Sanitization** | `lib/designs/tokens.ts`, `lib/designs/sanitize.ts`, `lib/designs/css-policy.ts`, `lib/designs/css-budget.ts` | Compiles 11 `--tw-*` tokens onto `.tw-invitation-root`, enforces 128 KiB / 600 rules / 4 selector levels / ≥10 rules / `#tw-hero` rule, scopes selectors under `.tw-invitation-root`, validates properties with `css-tree` `lexer.matchProperty()`. |
| **5. CSS Delivery** | `app/api/designs/[versionId]/style.css/route.ts`, `lib/design-css.ts` | Public-first cached lookup (`'use cache: remote'` + `immutable` 1-year CDN) with authenticated `private, no-store` fallback (ADR 0002 & ADR 0003). |
| **6. Preview & Public Render** | `components/canvas/frame.tsx`, `components/invitation/shell.tsx`, `components/invitation/base.css`, `rsvp.css`, `wishes.css`, `home.tsx`, `events.tsx`, `rsvp.tsx`, `gifts.tsx`, `questions.tsx` | Renders `InvitationShell` with `base.css` (+ `rsvp.css`/`wishes.css`), Google Fonts stylesheet, and Design Version CSS (`<style nonce>` in sandboxed `srcDoc` iframe for Canvas; `<link rel="stylesheet" precedence="invitation">` on published routes). |

---

## Root-Cause Diagnosis

### A. Why Generated Design Versions Look Generic, Flat, or Half-Styled

#### 1. Zero token consumption in `base.css`, `rsvp.css`, and `wishes.css`
- `lib/designs/tokens.ts:5-17` defines 11 canonical tokens compiled onto `.tw-invitation-root`: `--tw-bg`, `--tw-surface`, `--tw-ink`, `--tw-ink-muted`, `--tw-accent`, `--tw-accent-ink`, `--tw-border`, `--tw-radius`, `--tw-font-display`, `--tw-font-body`, and `--tw-font-script`.
- However, a full search of `components/invitation/base.css` (1,752 lines), `rsvp.css` (181 lines), and `wishes.css` (146 lines) confirms **zero references to any of those 11 tokens**. The only `var(--tw-*)` references in the entire base stylesheet layer are `--tw-logo-color` and `--tw-logo-url` (`components/invitation/base.css:408-410`).
- **Impact:** Even when Gemini outputs a refined palette, radius, and 3-font pairing in `tokens`, nothing on the invitation adopts them automatically. Every surface, card, button, input, tab, accordion, and heading stays visually naked unless Gemini manually writes explicit CSS rules for that exact class.

#### 2. `semanticHookManifest` exposes only ~10% of the DOM
- `lib/designs/prompt.ts:5-40` gives Gemini only **17 section IDs** (`#tw-hero` … `#tw-nav`) and **13 class selectors** (`.tw-invitation-root`, `.tw-portal-root`, `.tw-section`, `.tw-section-title`, `.tw-section-subtitle`, `.tw-couple-names`, `.tw-partner-name`, `.tw-hero-img`, `.tw-cover-names`, `.tw-cover-cta`, `.tw-rsvp`, `.tw-bank-cards-grid`, `.tw-footer-names`).
- Meanwhile, the actual invitation components (`shell.tsx`, `home.tsx`, `events.tsx`, `venue.tsx`, `rsvp.tsx`, `gifts.tsx`, `questions.tsx`, `answers.tsx`, `countdown.tsx`, `overlays.tsx`, `wishes.tsx`) render **150+ distinct `.tw-*` classes**.
- Completely undocumented in the manifest:
  - **Navigation & chrome:** `.tw-nav`, `.tw-nav-link`, `.tw-nav-link--cta`, `.tw-nav-toggle`, `.tw-nav-list[data-open='true']`, `.tw-nav-brand-text`, `.tw-monogram`, `.tw-section-rule`.
  - **Hero & greeting:** `.tw-hero-stage`, `.tw-hero-grid`, `.tw-hero-content`, `.tw-hero-media`, `.tw-hero-frame`, `.tw-hero-scrim`, `.tw-ampersand`, `.tw-wedding-date`, `.tw-hero-quote`, `.tw-greeting-band`, `.tw-guest-greeting`, `.tw-guest-name-plate`.
  - **Home sections:** `.tw-portraits`, `.tw-story-timeline`, `.tw-story-item`, `.tw-story-card`, `.tw-story-year`, `.tw-story-quote`, `.tw-countdown-grid`, `.tw-countdown-unit`, `.tw-countdown-value`, `.tw-gallery-grid`, `.tw-gallery-card`, `.tw-gallery-img`, `.tw-gallery-caption`, `.tw-home-event-card`, `.tw-wishes-form`, `.tw-wish-card`.
  - **Shared interactive controls:** `.tw-btn-primary`, `.tw-btn-secondary`, `.tw-input`, `.tw-textarea`, `.tw-select`, `.tw-field-label`.
  - **Sub-pages (Events, RSVP, Gifts, FAQ):** `.tw-page-hero`, `.tw-page-hero-grid`, `.tw-page-hero-frame`, `.tw-occasion-tab`, `.tw-occasion-venue-grid`, `.tw-occasion-block`, `.tw-rundown-item`, `.tw-travel-card`, `.tw-rsvp-form`, `.tw-rsvp-occasion-card`, `.tw-toggle-btn[data-active='true']`, `.tw-bank-card`, `.tw-qris-feature-card`, `.tw-delivery-strip`, `.tw-wishlist-card`, `.tw-filter-tab`, `.tw-faq-item`, `.tw-faq-trigger`, `.tw-faq-answer`.
- **Impact:** Gemini either writes minimal rules targeting only the 13 known classes (producing flat, half-styled pages) or guesses class names that do not exist in the DOM.

#### 3. Minimal, under-directed system prompt and low quality floor
- `lib/designs/gemini.ts:20-23` is only 4 sentences (~140 words) plus `semanticHookManifest`. It specifies security constraints and a floor of *"at least 10 distinct valid rules including `#tw-hero`"*, but provides **zero art-direction guidance**: no typographic scale/rhythm expectations, no surface hierarchy (canvas vs. elevated card vs. subtle tinted band), no guidance on decorative CSS craft (hairlines, double borders, gradients, framing, subtle section alternation), and no guidance on styling interactive states (`:hover`, `:focus-visible`, `[aria-current='page']`, `[data-active='true']`, `[data-open]`).
- `generateText` (`lib/designs/gemini.ts:141-156`) passes no `temperature` or provider thinking configuration, and forces the entire stylesheet into a single JSON string (`cssOverrides`) via `Output.object({ schema })` (`gemini.ts:25-36`), which biases the model toward terse, conservative CSS (~15–30 rules, barely above `lib/designs/starter.ts`).

#### 4. Narrow 12-font catalog with a single script font
- `components/invitation/google-fonts.json:1-17` allows only 12 families: 1 script (`Pinyon Script`), 4 serifs (`Cormorant Garamond`, `Libre Baskerville`, `Lora`, `Playfair Display`), and 7 standard sans-serifs (`DM Sans`, `Inter`, `Lato`, `Montserrat`, `Plus Jakarta Sans`, `Poppins`, `Roboto`).
- There are no high-contrast editorial serifs (e.g., `Bodoni Moda`, `Fraunces`, `Instrument Serif`, `Italiana`, `Cinzel`, `DM Serif Display`), no alternative calligraphic/handwritten scripts, and no architectural/mono accents. Any uncataloged font emitted by Gemini silently falls back to the default stack (`lib/designs/tokens.ts:55-64`), causing typography across **Designs** to converge on the same 3–4 pairings.

#### 5. Rigid single DOM layout with hardcoded alignment in `base.css`
- All **Weddings** share one fixed DOM skeleton (`home.tsx`, `shell.tsx`, `events.tsx`, `rsvp.tsx`, `gifts.tsx`, `questions.tsx`), and `base.css` hardcodes key alignments: `.tw-section-header` is always `align-items: center; text-align: center` (`base.css:67-73`), `.tw-page-hero-copy` is always `align-items: flex-start; text-align: left` (`base.css:603-608`), and `.tw-footer-inner` is always centered (`base.css:178-185`).
- Because Gemini does not even know the wrapper classes (`.tw-hero-grid`, `.tw-hero-content`, `.tw-hero-media`), it cannot intentionally orchestrate distinct compositions (e.g., full-bleed editorial hero vs. framed portrait split vs. centered classic monogram).

---

### B. Why Generated Design Versions Break Visually

#### 1. Missing structural layout CSS in `base.css` for core Home & Venue components
Several DOM structures emitted by `components/invitation/*` have **no base layout rules at all** in `base.css`, `rsvp.css`, or `wishes.css`:
- **`.tw-hero-grid` (`home.tsx:66`):** Never given `display: grid` in `base.css`. The only mention is `base.css:1681` (`.tw-hero-grid:not(:has(.tw-hero-media)) { grid-template-columns: 1fr; }`), which is a no-op without `display: grid`.
- **`.tw-gallery-grid` (`home.tsx:184`):** Zero rules in `base.css`. `<button class="tw-gallery-card">` items (`overlays.tsx:148`) render as raw unstyled inline buttons with browser default backgrounds and uncropped images.
- **`.tw-story-timeline` (`home.tsx:148`):** Zero rules in `base.css`. Renders as a browser-default numbered `<ol>` with `1. 2. 3.` markers, `40px` left padding, and unspaced stacked cards.
- **`.tw-countdown-grid`, `.tw-countdown-unit`, `.tw-countdown-label` (`countdown.tsx:37-46`):** Zero layout rules in `base.css` (only `tabular-nums` on `.tw-countdown-value` at `base.css:91`). Renders as 4 unstyled stacked `<div>`s with concatenated `<span>` text (`04Days`).
- **`.tw-occasion-details`, `.tw-occasion-detail-row` (`venue.tsx:33-57`):** Zero layout rules in `base.css`; calendar/pin icons stack awkwardly above text labels instead of aligning horizontally.
- **`.tw-guest-greeting`, `.tw-guest-name-plate` (`home.tsx:86-94`):** Styled **only** inside `@container tw-page (max-width: 560px)` (`base.css:234-249`), leaving desktop (`>560px`) with zero padding, spacing, or alignment.
- **`.tw-monogram` (`chrome.tsx:46`):** Only `.tw-logo--nav .tw-monogram` has sizing (`base.css:440`); hero, cover, and footer fallback monograms have no frame, centering, or border.
- **`.tw-hero-scrim` (`home.tsx:78`):** Rendered inside `.tw-hero-frame` with zero base positioning/background rules.

#### 2. Specificity, `@layer` absence, and mobile `@container` clobbering
- `base.css:1` imports `@ui-sdk/core/layer.css`, yet **none of `base.css`, `rsvp.css`, or `wishes.css` is wrapped in a `@layer`**. Every rule is prefixed with `.tw-invitation-root`, giving `(0,2,0)` to `(0,3,0)` specificity.
- `lib/designs/css-policy.ts:95` prepends `.tw-invitation-root ` to AI selectors, placing AI rules at equal specificity *after* `base.css` in source order:
  - **Mobile override clobbering:** `base.css:220-318` defines mobile `@container tw-page (max-width: 560px)` rules (e.g., `.tw-section { padding: 3rem 0 }`, `.tw-rsvp-form { padding: 1.35rem 1.15rem }`, `.tw-bank-account { font-size: 1.22rem }`). When Gemini writes an unscoped desktop rule like `.tw-section { padding: 6rem 2rem; }` in `cssOverrides`, it appears *later* in the cascade and **silently overrides `base.css`'s mobile container query**, causing horizontal overflow and cramped mobile cards.
  - **Hardcoded overrides in `base.css`:** `base.css:581-583` uses `!important` on `.tw-page-hero--embedded`; `base.css:1617-1626` hardcodes `background: #161815; color: #fff;` on `.tw-cover, .tw-lightbox`; `base.css:542-555` uses `(0,3,0)` specificity (`.tw-invitation-root .tw-nav-list[data-open='true']`) to reset the nav list at `min-width: 720px`, overriding `(0,2,0)` AI nav rules.

#### 3. Zero WCAG contrast checks and broken dark-theme controls
- Neither `lib/designs/tokens.ts` nor `lib/designs/sanitize.ts` checks contrast ratios for `--tw-bg`/`--tw-ink`, `--tw-surface`/`--tw-ink`, `--tw-bg`/`--tw-ink-muted`, or `--tw-accent`/`--tw-accent-ink`.
- `base.css:24-30` sets `color: inherit` on `button, input, select, textarea`, while giving `.tw-input`, `.tw-textarea`, `.tw-select` (`base.css:119-133`) **no default `background` or `border`**. On dark themes (`--tw-ink: #f5f0e6`), native browser inputs retain white backgrounds (`#fff`) with inherited light text—creating **unreadable white-on-white form controls**.
- `rsvp.css` (`:17, 42, 46, 54, 117, 168`) and `wishes.css` (`:13, 50, 56, 70, 97, 115`) derive borders and active fills from `color-mix(in srgb, currentColor 14%, transparent)`. If AI styles a dark section background without explicitly resetting `color` on that element (or vice versa on a light card inside a dark page), borders and toggle states vanish or fail contrast.

#### 4. Structural sub-page inconsistency (Home vs. Events, RSVP, Gifts, FAQ)
- `lib/designs/sanitize.ts:144` **only checks for `#tw-hero`** (`if (!state.hero) return failure('missing_hero_rule', ...)`). There is zero gate verifying that `#tw-nav`, `#tw-occasions`, `#tw-rsvp`, `#tw-gifts`, `#tw-faq`, `#tw-footer`, or shared primitives (`.tw-page-hero`, `.tw-btn-primary`, `.tw-input`, cards) receive styling.
- `lib/designs/structure.ts:15-63` only reports enabled **Home** feature keys (`tw-hero`, `tw-story`, `tw-occasions`, `tw-gallery`, `tw-rsvp`, `tw-footer`) and does not communicate the 5-page architecture or active sub-page components.
- In the AI Design Canvas, `Studio` defaults to `page: 'home'` (`components/canvas/studio.tsx:108-112`) and `CanvasFrame` hardcodes `opening_cover_enabled: false` and `video_embed: null` (`components/canvas/frame.tsx:50-54`). Neither the couple nor the eval script ever previews `#tw-cover` in the canvas, and sub-pages routinely ship unstyled.

#### 5. Silent CSS stripping in `sanitize.ts` & `css-policy.ts` without triggering repair
When `sanitizeDesign` drops invalid declarations or selectors, it appends a warning to `warnings` and **still returns `ok: true`** as long as ≥10 rules and `#tw-hero` survive (`lib/designs/sanitize.ts:138-153`). Consequently, `generateDesign` (`lib/designs/gemini.ts:182-186`) **never triggers a repair retry** for stripped layout/visual declarations:
- **AI-defined custom properties (`--*`) are silently dropped:** `lib/designs/css-policy.ts:64` requires `/^(?!behavior$)[a-z][a-z-]*$/`, which rejects every `--custom-prop` declaration. Any rule referencing `var(--custom-prop)` then fails `lexer.matchProperty()` (`css-policy.ts:82`) and is also dropped.
- **`var(--tw-*, fallback)` fails validation:** `css-policy.ts:78-81` replaces `/var\((--tw-[a-z-]+)\)/g` before calling `lexer.matchProperty()`. Any fallback argument (e.g., `var(--tw-accent, #545f43)`) fails to match the regex, fails `lexer.matchProperty`, and is silently stripped.
- **Modern CSS nesting (`&`) is silently dropped:** `css-policy.ts:21` forbids `NestingSelector`, which Gemini 2.5 Pro frequently emits.
- **Real DOM data attributes are blocked:** `css-policy.ts:15-16` allows only `data-(open|active|state|page)`, stripping valid selectors against actual DOM hooks like `[data-slot="guest-greeting"]` (`home.tsx:86`) and `[data-logo-render="mask"]` (`chrome.tsx:53`).
- **Inline SVG / decorative `url(...)` motifs are silently dropped:** `css-policy.ts:20-25` blocks all `Url` nodes and `url()`/`image-set()` functions (necessary for XSS/exfiltration safety), but the prompt does not teach Gemini pure-CSS alternatives (layered gradients, borders, pseudo-elements), so batik/floral/paper-texture attempts are simply stripped away.

---

### C. Why Generated Design Versions Miss Couple Prompts & Reference Aesthetics

#### 1. Destructive parent CSS filtering on iterative revisions (`ruleHint` / `styleHints`)
- When a couple revises an existing **Design Version** (e.g., *"keep this layout, just warm up the background and make the hero title larger"*), `styleContext()` (`lib/designs/prompt.ts:122-141`) does **not** send the parent's `sanitizedCss`. Instead, it passes `styleHints(current.sanitizedCss)` (`lib/designs/prompt.ts:75-120`).
- `ruleHint()` (`prompt.ts:75-97`) **discards**:
  - Every rule whose selector contains *any* token outside the 17 section IDs + 13 `hookSelectors` (erasing `.tw-nav`, `.tw-btn-primary`, `.tw-story-card`, `.tw-bank-card`, `.tw-faq-item`, `:hover`, `::before`/`::after`, `[aria-current='page']`, etc.).
  - Every CSS property outside a 12-property regex (`color`, `background`, `font-size`, `line-height`, `padding`, `margin`, `gap`, `border`, `border-radius`, `text-align`, `display`)—erasing `font-family`, `font-weight`, `letter-spacing`, `text-transform`, `grid-template-columns`, `flex-direction`, `box-shadow`, `opacity`, `max-width`, `aspect-ratio`, and `backdrop-filter`.
  - Every value containing functions outside `var|clamp|min|max|calc|rgba?|hsla?|oklch` (`prompt.ts:62`)—erasing `linear-gradient()`, `radial-gradient()`, and `color-mix()`.
- **Impact:** On every revision, Gemini is blind to ~85% of the parent **Design Version**, causing severe aesthetic drift and regressions.

#### 2. Lossy multi-turn lineage vocabulary (`summarize()`)
- `lib/designs/gemini.ts:47-61` filters prior prompt history against a hardcoded ~45-word set (`vocabulary`). Specific cultural, architectural, and mood terms—such as `batik`, `javanese`, `art-deco`, `terracotta`, `coastal`, `monochrome`, `editorial-magazine`, `arch`, `letterpress`—are stripped from `lineage` on subsequent turns.

#### 3. Unguided multimodal reference images & UX gaps
- `lib/designs/brief.ts:27-60` downloads up to 3 private reference images and `lib/designs/gemini.ts:144-150` attaches them as raw `FilePart`s alongside a flat JSON text blob (`requestData(brief)`).
- The system prompt gives **zero instructions** on how to translate reference images into tokens and CSS (extracting light/dark polarity, surface/accent hexes, typographic mood, corner radius, border/framing motifs, whitespace density) and defines **no precedence hierarchy** between explicit user palette swatches, reference images, creative prompt, and vibe pills.
- In `components/canvas/composer.tsx:86`, `References` returns `null` when `!weddingId`—blocking SaaS Admins from using reference images on **Studio Designs** even though `lib/designs/brief.ts:41` already implements `studio/${designId}` storage scoping. Reference selections are also ephemeral component state (`useState([])` at `composer.tsx:161`) and reset on reload.

#### 4. Over-aggressive PII redaction silently erases aesthetic keywords
- `lib/designs/privacy.ts:22-55` (`redactPrompt`) collects every word token from partner names/nicknames **and every Guest's `display_name`** across the entire **Wedding**, then strips any matching word from the creative prompt.
- If a **Wedding** has guests named *Rose*, *Sage*, *Olive*, *Grace*, *Gold*, *Ivory*, *Bunga*, *Emas*, or *Putih*, those aesthetic words are **silently deleted** from the couple's creative prompt before Gemini receives it.

#### 5. Evaluation blind spot
- `scripts/eval-ai-canvas.ts:30-42` only asserts: (1) no forbidden CSS strings, (2) `#tw-hero` exists, (3) `rules.length >= 11`, and (4) 3 valid Google Fonts. It performs **zero** checks for WCAG contrast, visual rendering, mobile/desktop overflow, sub-page styling coverage, or prompt/reference fidelity.

---

## Architectural Options for Ticket #87

All options must preserve **ADR 0002** (zero-PII anon RLS, no untrusted HTML/JS/SVG execution on public **Guest** routes, server-mediated media) and **ADR 0003** (Next.js 16.5 Cache Components PPR with cached public shell + `<Suspense>` `?invite=` overlay, immutable cached public CSS at `GET /api/designs/[versionId]/style.css`, direct Supabase media CDN).

### Option 1: Hardened Token-First CSS-Override Pipeline (Incremental Evolution)
Keep the existing single-CSS-override model (`tokens_json` + `sanitized_css`), but fix every broken link in the contract:
- Wrap `base.css`, `rsvp.css`, and `wishes.css` in `@layer tw-base`; complete all missing structural layouts (`.tw-hero-grid`, `.tw-gallery-grid`, `.tw-story-timeline`, `.tw-countdown-grid`, `.tw-occasion-detail-row`, desktop `.tw-guest-greeting`, `.tw-monogram`); bind all 11+ tokens (including surface/input/button/card/tab/accordion defaults) inside `@layer tw-base` so **even zero `cssOverrides` renders a cohesive, readable, responsive 5-page invitation**.
- Expand `tokens.ts` with semantic surface/state tokens (e.g., `--tw-surface-muted`, `--tw-scrim`, `--tw-radius-btn`, `--tw-radius-card`) and enforce **automatic WCAG AA contrast validation/remediation** on token pairs in `tokens.ts` / `sanitize.ts`.
- Expand `google-fonts.json` to 30–40 curated editorial, serif, sans, script, and mono families.
- Replace the 13-class `semanticHookManifest` with a concise, complete **5-page semantic hook contract** (grouped by Shell/Nav, Hero, Home Sections, Events, RSVP, Gifts, FAQ, Shared Controls).
- Fix `sanitize.ts`/`css-policy.ts` (support `var(--tw-*, fallback)`, allow safe `--tw-ai-*` custom properties, allow DOM `data-slot`/`data-logo-render`, trigger repair retry when critical declarations are stripped or sub-page coverage is missing).
- Fix `styleHints()` so revisions preserve full sanitized CSS (since it is already sanitized and zero-PII), refine `redactPrompt()` to avoid stripping common aesthetic words, and add structured reference-image art-direction instructions to `gemini.ts`.

- **ADR 0002 & 0003 fit:** 100% compatible; zero schema or routing changes; `GET /api/designs/[versionId]/style.css` stays immutable and CDN-cacheable.
- **Strengths:** Lowest engineering risk; preserves 100% backward compatibility with existing **Design Versions**, "Customize & CSS", and "Copy Prompt for External AI".
- **Limitations:** Still constrained to a single DOM layout across all **Weddings**; relies entirely on LLM CSS authoring for bold compositional differences (e.g., editorial split vs. full-bleed cover hero vs. asymmetric story layout).

### Option 2: Structured Theme System (Declarative Layout/Surface/Motif Variants + `@layer tw-base` + Targeted AI CSS Polish)
Build on **all of Option 1's foundation fixes**, and add a curated, schema-validated **declarative theme layer** (stored in `design_versions.tokens_json` or a `theme_config_json` column) that switches **real, tested structural and visual variants** via safe `data-tw-*` attributes on `.tw-invitation-root`:
- **Layout variants** (hand-crafted, responsive, container-query-tested in `@layer tw-variants`):
  - Hero composition: `data-tw-hero="split | full-bleed | centered-frame | editorial-arch"`
  - Header/Section rhythm: `data-tw-header="centered | editorial-left | minimal-rule"`
  - Story / Gallery / Card density: `data-tw-cards="elevated | hairline | tinted | framed"`
  - Navigation style: `data-tw-nav="bar | floating-pill | minimal-transparent"`
- **Ornament / Motif grammar** (pure CSS / vetted static geometric patterns—zero user-supplied URLs):
  - `data-tw-motif="none | double-rule | arch-frame | corner-ornament | batik-border | botanical-line"`
- **Targeted AI `cssOverrides`**: Now focused on bespoke editorial craft (custom typography scale, gradients, section-specific color blocking, micro-borders, hover choreography) rather than reinventing basic grids and form controls from scratch.

- **ADR 0002 & 0003 fit:** Fully compatible. Attributes are strict enum values rendered server-side on `.tw-invitation-root` inside the cached public shell (`'use cache: remote'`), adding zero PII surface and zero client-side fetches. `GET /api/designs/[versionId]/style.css` remains immutable.
- **Strengths:** Dramatically higher visual variety and *guaranteed* non-broken responsive layouts across all 5 pages and both desktop/mobile widths; unlocks first-class UI controls in the Canvas ("Hero layout", "Card style", "Motif") alongside AI generation; makes **Studio Designs** and **Community Designs** visually unmistakable in the **Shared Gallery**.
- **Limitations:** Requires designing and testing the curated variant CSS matrix (3–4 variants × 4 axes) and keeping variant attributes in sync between `InvitationShell` and `CanvasFrame`.

### Option 3: Two-Stage Art-Direction Pipeline (Visual Brief Extraction → Deterministic Compiler + Scoped CSS Polish)
Upgrade the **generation orchestration** in `lib/designs/gemini.ts` (pairs best with **Option 2**, also works with Option 1):
- **Stage 1 — Art Direction & Reference Extraction** (fast multimodal call or structured pre-pass): Given `prompt`, `vibes`, `palette`, `referenceIds` images, and wedding `structure`, outputs a strict JSON **Art Direction Spec**: polarity (`light | dark`), contrast-verified color tokens, 3 Google Fonts, declarative layout/surface/motif variants (if Option 2), and concrete per-page styling directives (Home, Events, RSVP, Gifts, FAQ).
- **Stage 2 — Deterministic Compilation + Bespoke CSS Generation + Verification Gate**:
  1. Server deterministically validates/repairs WCAG AA contrast on the Stage 1 token palette.
  2. LLM generates focused `cssOverrides` guided by the Stage 1 spec and complete semantic hook manifest (or edits parent `sanitized_css` cleanly on revisions).
  3. Server runs an upgraded **Quality Gate** (syntax, budget, contrast, zero critical stripped declarations, multi-page hook coverage) with targeted repair retry before committing the **Design Version**.

- **ADR 0002 & 0003 fit:** Fully compatible; all orchestration happens inside the authenticated generation stream (`lib/designs/stream.ts`), producing the same immutable `design_versions` output.
- **Strengths:** Highest prompt and reference-image fidelity; separates visual reasoning (what the reference image actually looks like) from CSS syntax mechanics; eliminates blind guessing on dark/light polarity and contrast.
- **Limitations:** Adds ~2–4 s latency and slight token cost per generation (mitigated by using `gemini-2.5-flash` for Stage 1 extraction and `gemini-2.5-pro` for Stage 2 CSS, or single-call structured schema with explicit `artDirection` reasoning fields before `cssOverrides`).

### Option 4: Full AI-Generated HTML/JSX Templates per Design Version *(Anti-Option — Reject)*
Allowing AI to generate arbitrary HTML/JSX markup per **Design Version**:
- **Violates ADR 0002:** Introduces massive XSS/injection/CSP surface on public **Guest** routes and **Shared Gallery** previews.
- **Violates ADR 0003:** Breaks Next.js 16.5 PPR `<Suspense>` personalization slots (`?invite=`/`?to=`), `@ui-sdk` interactive hydration (Tabs, Accordion, Dialog, RSVP form, Leaflet map, Wishes), and `<Activity>` cleanup invariants.
- **Maintenance trap:** Every new **Feature**, i18n string (`en`/`id`), or accessibility fix would break previously generated **Design Versions**.

---

## Comparison Matrix

| Criterion | Option 1: Hardened CSS-Override | Option 2: Structured Theme System | Option 3: Two-Stage Art Direction (+ Opt 2) | Option 4: AI HTML/JSX |
| --- | --- | --- | --- | --- |
| **Visual Variety & Craft** | Medium (single layout) | High (layout + surface + motif + CSS) | Highest (image-faithful + variants + CSS) | High (unreliable) |
| **Non-Breakage & Contrast** | High (`@layer tw-base` + WCAG gate) | Very High (tested layout variants + WCAG) | Very High (validated at both stages) | Very Low |
| **5-Page Consistency** | High (token-bound base + manifest) | Very High (variants apply site-wide) | Very High (per-page spec + coverage gate) | Very Low |
| **Prompt & Reference Fidelity** | Medium | High | Highest | Medium |
| **ADR 0002 & ADR 0003 Fit** | Full | Full | Full | Violates both |
| **Manual "Customize & CSS" Fit** | Seamless | High (adds variant pickers + CSS) | High (same as Opt 2) | Breaks |
| **Latency / Cost Delta** | Baseline | Baseline | +2–4 s / +10–15% (Flash Stage 1) | High |
| **Implementation Scope** | Small–Medium | Medium | Medium–Large | Very Large |

---

## Key Questions to Settle in Ticket #87

1. **Architecture choice:** Adopt **Option 2 + Option 3** (Structured Theme System with declarative `data-tw-*` variants + two-stage or reasoning-first art-direction prompt + `@layer tw-base` token-bound stylesheet), or start with **Option 1** first?
2. **Quality bar & automated gates:** Which checks become hard gates in `sanitizeDesign` / `eval:ai-canvas` (e.g., WCAG AA contrast on token pairs, zero critical stripped declarations, 5-page Playwright screenshot + overflow + contrast audit in CI/eval)?
3. **Revision semantics:** Should iterative revisions pass the full sanitized parent CSS (safe because it is already sanitized and zero-PII) plus explicit "preserve vs. change" instructions instead of lossy `ruleHint()`?
4. **Canvas UX surface:** If Option 2 is chosen, should layout/card/motif pickers also be exposed in the "Customize" tab and should reference images be enabled for **Studio Designs**?
