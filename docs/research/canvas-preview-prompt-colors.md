# AI Design Canvas Mechanics Audit: Live Preview, External AI Prompt & Colors "AI decides"

Research for issue #154 (parent map #150). All claims are traced directly to source files on the current branch.

---

## 1. Manual Customization Live Preview

**Question:** Why do changes to layouts, decorations, fonts, etc. sometimes not take effect immediately in the Canvas preview?

### Root Causes

1. **Preview updates are unconditionally gated on full CSS + token validation (`result?.ok`)**
   - In `components/canvas/editor.tsx:523-536`, `useDraft` computes `result = validateManualStyle({ tokens, cssOverrides: checked })` and only pushes updates to the preview iframe inside:
     ```ts
     useEffect(() => {
       if (edited && result?.ok) preview({ ...result, themeConfig });
     }, [edited, result, preview, themeConfig]);
     ```
   - `validateManualStyle` (`lib/designs/manual.ts:8-33`) calls `sanitizeDesign` (`lib/designs/sanitize.ts:106-167`) and returns `{ ok: false }` on **any** invalid token (e.g., partial hex color or invalid `--tw-radius`), CSS syntax error, `removed_*` warning, `font_*` warning, or rule-budget failure (`< 10` rules or missing `#tw-hero`).
   - Because `themeConfig` (Layout, Decoration, Motion) and `tokens` (Colors, Typography) share this single `result?.ok` gate with `cssOverrides`, **any invalid token, invalid/warning-producing CSS in Advanced CSS, or the 300ms `useDebouncedCss` window (`checked === null`, `components/canvas/editor.tsx:180-188`) completely blocks `preview(...)` from firing**.
   - On version switch (`components/canvas/editor.tsx:513-520`), `setCss(editableCss(version))` is called without `setChecked(...)`, creating a 300ms window where `checked === null` and `result === null`.

2. **Cascade precedence and full `srcDoc` iframe reload**
   - `CanvasFrame` (`components/canvas/frame.tsx:54-75`) concatenates `[baseCss, style.sanitizedCss].join('\n')`. Because `tw-variants` (which implements Layout and Decoration variants) lives in `baseCss` (`tw-base → tw-variants → scoped overrides`), any AI-generated or custom rules in `sanitizedCss` that directly style hero/card/header/nav/font properties can visually override Layout, Decoration, or Typography changes even when `preview(...)` fires.
   - `CanvasFrame` updates by replacing `<iframe srcDoc={html} />` on every change (`components/canvas/frame.tsx:73-79`), which re-fetches the Google Fonts stylesheet (`<link rel="stylesheet" href="...">`) from scratch; font changes do not render until the external font files finish loading inside the sandboxed iframe.

---

## 2. Advanced CSS & External AI Prompt Generation

**Question:** Why does changing form inputs (fonts, vibes, custom prompt, etc.) not affect the generated External AI prompt?

### Root Causes

1. **Composer inputs (`prompt`, `vibes`, `palette`, `images`) are never wired into `buildExternalPrompt`**
   - In `Studio` (`components/canvas/studio.tsx:227-255`), `composer` state (`prompt`, `vibes`, `palette`, `images`) is passed to `<Composer state={composer} />`, while `<EditorPanel>` only receives `palette={composer.palette}` — it never receives `prompt`, `vibes`, or `images`.
   - In `AdvancedCssControls` (`components/canvas/editor.tsx:215-240`), clicking **Copy Prompt for External AI** calls `copyPrompt(structure, current)` → `buildExternalPrompt(context, current)` (`lib/designs/prompt.ts:52-80`).
   - `buildExternalPrompt` only accepts `(context: Structure, current?: Current)` where `Current` is `{ tokens, sanitizedCss, themeConfig?, googleFonts? }`. It has **no parameters** for Creative prompt, Vibes, Palette constraints, or Reference images.

2. **Manual form inputs (fonts, colors, layout, decoration, motion) are silently dropped when `result?.ok` is falsy**
   - In `EditorPanel` (`components/canvas/editor.tsx:303`):
     ```ts
     const current = result?.ok ? { ...result, themeConfig } : version;
     ```
   - Whenever `result?.ok` is `false` or `null` (invalid token, invalid CSS, or during the 300ms CSS debounce), `current` silently falls back to the last saved `version`, omitting all unsaved font, color, layout, decoration, and motion edits from the copied prompt.

---

## 3. Colors > "AI decides" Toggle & Adding Colors

**Question:** Why does adding a new color when "AI decides" is toggled off still mutate the rest of the defined colors?

### Root Cause

1. **`Palette` appends hardcoded sample hex values instead of reading current theme tokens**
   - In `components/canvas/composer.tsx:83-94`:
     ```ts
     const samples = ['#545f43', '#faf7f1', '#292820', '#d9d4c7'];
     // ...
     const add = () => change([...value, samples[value.length]]);
     ```
   - Toggling **AI decides** off (`onChange={(auto) => (auto ? change([]) : add())}`) or clicking **Add color** appends `samples[value.length]` — a hardcoded default color — rather than seeding from the design's current color tokens.

2. **`EditorPanel.handlePaletteChange` unconditionally overwrites live theme tokens by positional index**
   - In `components/canvas/editor.tsx:58-63` and `305-313`:
     ```ts
     const PALETTE_TOKENS = [
       '--tw-accent',
       '--tw-bg',
       '--tw-ink',
       '--tw-border',
     ] as const;

     function handlePaletteChange(next: string[]) {
       onPaletteChange?.(next);
       const patch: Record<string, string> = {};
       for (let i = 0; i < next.length && i < PALETTE_TOKENS.length; i++) {
         const token = PALETTE_TOKENS[i];
         if (tokens[token] !== next[i]) patch[token] = next[i];
       }
       if (Object.keys(patch).length > 0) updateMany(patch);
     }
     ```
   - Every time a palette slot is added (`Color 1` → `--tw-accent`, `Color 2` → `--tw-bg`, `Color 3` → `--tw-ink`, `Color 4` → `--tw-border`), `handlePaletteChange` writes the hardcoded `samples[i]` value directly into the corresponding live theme token via `updateMany(patch)`, clobbering the design's existing defined colors.
   - Because `Palette` serves double duty as the AI generation palette constraint (`composer.tsx:251`) and a live-synced proxy for `--tw-accent` / `--tw-bg` / `--tw-ink` / `--tw-border` (`editor.tsx:305-327`), adding a color slot mutates the live color tokens instead of keeping them intact.
