import {
  useRef,
  useMemo,
  useState,
  useEffect,
  useTransition,
  type ReactNode,
  type RefObject,
} from 'react';
import { Textarea as TextareaPrimitive } from '@ui-sdk/react/textarea';
import { formatColor, parseColor } from '@ui-sdk/core/color';
import { ChevronDown } from 'lucide-react';
import type { PreviewStyle } from './frame';
import { saveManualVersion } from './save';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { toast } from '@/components/ui/toast';
import { FieldGroup, Field, FieldLabel } from '@/components/ui/field';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { fontFamilies } from '@/components/invitation/fonts';
import { compileTokens, defaultTokens } from '@/lib/designs/tokens';
import {
  validateManualStyle,
  validateExternalOutput,
} from '@/lib/designs/manual';
import { sanitizeDesign } from '@/lib/designs/sanitize';
import { starterCss } from '@/lib/designs/starter';
import { buildExternalPrompt } from '@/lib/designs/prompt';
import {
  resolveThemeConfig,
  type ThemeConfig,
} from '@/lib/designs/theme-config';
import { Palette } from './composer';
import { MotionControls } from './motion-controls';
import { styleCopy, diagnostic } from './style-copy';
import { Swatch } from './swatch';
import { DecorationControls, LayoutControls } from './theme-controls';

const colors = {
  surface: 'Surface',
  ink: 'Ink',
  'ink-muted': 'Muted ink',
  border: 'Border',
  accent: 'Accent',
  'accent-ink': 'Accent ink',
  bg: 'Background',
};
const PALETTE_TOKENS = [
  '--tw-accent',
  '--tw-bg',
  '--tw-ink',
  '--tw-border',
] as const;
const slots = ['display', 'body', 'script'];

function CanvasSection({
  title,
  defaultOpen = false,
  open,
  onOpenChange,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Collapsible
      defaultOpen={open === undefined ? defaultOpen : undefined}
      open={open}
      onOpenChange={onOpenChange}
      className="rounded-lg border">
      <CollapsibleTrigger className="hover:bg-muted focus-visible:ring-ring flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm font-medium focus-visible:ring-2 [&[data-open]>svg]:rotate-180">
        <span>{title}</span>
        <ChevronDown aria-hidden className="size-4 transition-transform" />
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-4 border-t p-3">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

function ColorControls({
  tokens,
  update,
  palette,
  onPaletteChange,
  containerRef,
}: {
  tokens: Record<string, string>;
  update: (token: string, value: string) => void;
  palette?: string[];
  onPaletteChange?: (value: string[]) => void;
  containerRef?: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      className="flex flex-col gap-4 outline-none">
      {palette && onPaletteChange && (
        <Palette value={palette} change={onPaletteChange} />
      )}
      <FieldGroup className="grid min-w-0 grid-cols-2 gap-4">
        {Object.entries(colors).map(([name, label]) => (
          <Swatch
            key={name}
            label={label}
            value={tokens['--tw-' + name]}
            change={(value) => update('--tw-' + name, value)}
          />
        ))}
        <Field className="min-w-0 gap-1">
          <FieldLabel htmlFor="radius">Corner radius</FieldLabel>
          <Input
            id="radius"
            value={tokens['--tw-radius']}
            onChange={(e) => update('--tw-radius', e.target.value)}
          />
        </Field>
      </FieldGroup>
    </div>
  );
}

function TypographyControls({
  tokens,
  update,
}: {
  tokens: Record<string, string>;
  update: (token: string, value: string) => void;
}) {
  return (
    <FieldGroup className="flex flex-col gap-3">
      {slots.map((slot) => (
        <Field key={slot} orientation="horizontal">
          <FieldLabel htmlFor={slot}>
            {slot[0].toUpperCase() + slot.slice(1)} font
          </FieldLabel>
          <NativeSelect
            className="ml-auto max-w-3/5"
            id={slot}
            value={tokens['--tw-font-' + slot]}
            onChange={(e) => update('--tw-font-' + slot, e.target.value)}>
            {fontFamilies.map((f) => (
              <NativeSelectOption key={f} value={f}>
                {f}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      ))}
    </FieldGroup>
  );
}

type EditableVersion = {
  id: string;
  tokens: Record<string, string>;
  rawCss: string;
} & PreviewStyle;

type Props = {
  designId: string;
  version: EditableVersion;
  structure: Parameters<typeof buildExternalPrompt>[0];
  preview: (style: PreviewStyle) => void;
  full: boolean;
  palette?: string[];
  onPaletteChange?: (value: string[]) => void;
  colorsOpen?: boolean;
  onColorsOpenChange?: (open: boolean) => void;
  colorsRef?: RefObject<HTMLDivElement | null>;
};

function useDebouncedCss(css: string) {
  const [checked, setChecked] = useState(css);
  useEffect(() => {
    if (checked === css) return;
    const timer = setTimeout(() => setChecked(css), 300);
    return () => clearTimeout(timer);
  }, [checked, css]);
  return [checked === css ? checked : null, setChecked] as const;
}

function Diagnostics({
  locale,
  result,
}: {
  locale: string;
  result: EditorDraft['result'] | EditorDraft['importResult'];
}) {
  return (
    <div
      id="css-status"
      role="status"
      className="text-muted-foreground text-sm">
      {!result && styleCopy(locale).checking}
      {result && !result.ok && (
        <p className="text-destructive">{diagnostic(result, locale)}</p>
      )}
      {Array.from(
        new Set(result?.warnings.map((w) => diagnostic(w, locale))),
      ).map((message) => (
        <p key={message}>{message}</p>
      ))}
    </div>
  );
}

function AdvancedCssControls({
  draft,
  structure,
  current,
  syncPalette,
}: {
  syncPalette: (patch: Record<string, string>) => void;
  draft: EditorDraft;
  structure: Props['structure'];
  current: Parameters<typeof buildExternalPrompt>[1];
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const copy = styleCopy(structure.locale);
  const { raw, paste, apply, changeCss, pasting, external } = draft;
  const result = pasting ? draft.importResult : draft.result;
  const invalid = result?.ok === false;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => copyPrompt(structure, current)}>
          {copy.copy}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            paste(pasting ? null : '');
            field.current?.focus();
          }}>
          {pasting ? copy.cancel : copy.paste}
        </Button>
      </div>
      <Field data-invalid={invalid}>
        <FieldLabel htmlFor="css">
          {pasting ? copy.output : copy.css}
        </FieldLabel>
        <TextareaPrimitive
          render={<Textarea />}
          id="css"
          ref={field}
          aria-describedby="css-status"
          aria-invalid={invalid}
          spellCheck={false}
          className="field-sizing-fixed h-52 resize-y font-mono"
          value={external ?? raw}
          onValueChange={changeCss}
        />
        {external === '' ? (
          <p id="css-status" className="text-muted-foreground text-sm">
            {copy.instructions}
          </p>
        ) : (
          <Diagnostics locale={structure.locale} result={result} />
        )}
      </Field>
      {pasting && (
        <Button
          variant="outline"
          disabled={!result?.ok}
          onClick={() => {
            apply(syncPalette);
            field.current?.focus();
          }}>
          {copy.apply}
        </Button>
      )}
    </div>
  );
}

type EditorDraft = ReturnType<typeof useDraft>;

export function EditorPanel({
  version,
  designId,
  structure,
  full,
  draft,
  palette,
  onPaletteChange,
  colorsOpen,
  onColorsOpenChange,
  colorsRef,
}: Omit<Props, 'preview'> & { draft: EditorDraft }) {
  const {
    tokens,
    update,
    updateMany,
    themeConfig,
    updateTheme,
    result,
    dirty,
  } = draft;
  const current = result?.ok ? { ...result, themeConfig } : version;

  function handlePaletteChange(next: string[]) {
    onPaletteChange?.(next);
    const patch: Record<string, string> = {};
    for (let i = 0; i < next.length && i < PALETTE_TOKENS.length; i++) {
      const token = PALETTE_TOKENS[i];
      if (tokens[token] !== next[i]) patch[token] = next[i];
    }
    if (Object.keys(patch).length > 0) updateMany(patch);
  }

  function syncPalette(patch: Record<string, string>) {
    if (!palette?.length || !onPaletteChange) return;
    const next = palette.map((current, i) => {
      const value = patch[PALETTE_TOKENS[i]];
      if (!value || value === tokens[PALETTE_TOKENS[i]]) return current;
      const color = parseColor(value);
      return color ? formatColor(color, 'hex').slice(0, 7) : current;
    });
    if (next.some((value, i) => value !== palette[i])) onPaletteChange(next);
  }

  function handleColorUpdate(token: string, value: string) {
    update(token, value);
    syncPalette({ [token]: value });
  }

  return (
    <section aria-label="Customize" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Customize</h2>
        {dirty && <Badge variant="secondary">Unsaved changes</Badge>}
      </div>
      <CanvasSection title="Layout">
        <LayoutControls theme={themeConfig} onChange={updateTheme} />
      </CanvasSection>
      <CanvasSection title="Decoration">
        <DecorationControls theme={themeConfig} onChange={updateTheme} />
      </CanvasSection>
      <CanvasSection
        title="Colors"
        defaultOpen
        open={colorsOpen}
        onOpenChange={onColorsOpenChange}>
        <ColorControls
          tokens={tokens}
          update={handleColorUpdate}
          palette={palette}
          onPaletteChange={onPaletteChange ? handlePaletteChange : undefined}
          containerRef={colorsRef}
        />
      </CanvasSection>
      <CanvasSection title="Typography">
        <TypographyControls tokens={tokens} update={update} />
      </CanvasSection>
      <CanvasSection title="Motion">
        <MotionControls
          value={themeConfig.motion}
          onChange={(motion) => updateTheme('motion', motion)}
        />
      </CanvasSection>
      <CanvasSection title={styleCopy(structure.locale).section}>
        <AdvancedCssControls
          draft={draft}
          structure={structure}
          current={current}
          syncPalette={syncPalette}
        />
      </CanvasSection>
      <Save
        pending={draft.saving}
        start={draft.startSaving}
        disabled={draft.pasting || !result?.ok}
        full={full}
        draft={{
          designId,
          parentVersionId: version.id,
          ...draft.snapshot,
        }}
      />
    </section>
  );
}

export function Editor({ preview, ...props }: Props) {
  const draft = useDraft(props.version, preview);
  return <EditorPanel {...props} draft={draft} />;
}

async function copyPrompt(...args: Parameters<typeof buildExternalPrompt>) {
  try {
    await navigator.clipboard.writeText(buildExternalPrompt(...args));
    toast.success(styleCopy(args[0].locale).copied);
  } catch {
    toast.error(styleCopy(args[0].locale).clipboard);
  }
}

function Save({
  pending,
  start,
  draft,
  full,
  disabled,
}: {
  pending: boolean;
  start: EditorDraft['startSaving'];
  draft: Parameters<typeof saveManualVersion>[0];
  full: boolean;
  disabled: boolean;
}) {
  function save() {
    start(async () => {
      const error = await saveManualVersion(draft);
      if (error) toast.error(error);
      else toast.success('Saved as a new Design Version');
    });
  }
  return (
    <div className="flex flex-col gap-1.5 pt-1">
      {full && (
        <p role="status">This Design has reached the 50-version limit.</p>
      )}
      <Button disabled={disabled || pending || full} onClick={save}>
        Save version
      </Button>
      <p className="text-muted-foreground text-xs">
        0 AI Credits · Your previous versions stay in History.
      </p>
    </div>
  );
}

function editableTokens({ tokens, googleFonts }: EditableVersion) {
  const aliases: Record<string, string> = {
    background: '--tw-bg',
    foreground: '--tw-ink',
    '--tw-background-color': '--tw-bg',
    '--tw-color': '--tw-ink',
    '--tw-logo-color': '--tw-accent',
  };
  const draft: Record<string, string> = {};
  for (const [key, value] of Object.entries(tokens)) {
    if (Object.hasOwn(aliases, key)) draft[aliases[key]] = value;
    if (Object.hasOwn(defaultTokens, key)) draft[key] = value;
  }
  if (tokens['--tw-font-family'])
    draft['--tw-font-body'] = tokens['--tw-font-family']
      .split(',')[0]
      .replace(/['"]/g, '');
  return compileTokens(draft, googleFonts, [])?.tokens ?? defaultTokens;
}

function editableCss({ rawCss, sanitizedCss }: EditableVersion) {
  if (!rawCss && !sanitizedCss) return starterCss;
  const cssOverrides =
    rawCss ||
    sanitizedCss
      .replace(/\.tw-hero(?=\s*\{)/g, '#tw-hero')
      .replaceAll('var(--tw-background-color)', 'var(--tw-bg)')
      .replaceAll('var(--tw-color)', 'var(--tw-ink)')
      .replaceAll('var(--tw-font-family)', 'var(--tw-font-body)');
  // Legacy snapshots may include obsolete token declarations or rules dropped
  // by the current policy. Start those drafts from their effective overrides.
  const legacy = sanitizeDesign({ cssOverrides });
  if (!legacy.ok || !legacy.warnings.length) return cssOverrides;
  return legacy.sanitizedCss.slice(legacy.sanitizedCss.indexOf('}') + 1);
}

export function useDraft(version: EditableVersion, preview: Props['preview']) {
  const [versionId, setVersionId] = useState(version.id);
  const [tokens, setTokens] = useState(() => editableTokens(version));
  const [themeConfig, setThemeConfig] = useState<ThemeConfig>(() =>
    resolveThemeConfig(version.themeConfig),
  );
  const [css, setCss] = useState(() => editableCss(version));
  const [external, paste] = useState<string | null>(null);
  const [edited, edit] = useState(false);
  const [saving, startSaving] = useTransition();
  const [checked, setChecked] = useDebouncedCss(css);
  const [candidate] = useDebouncedCss(external ?? '');

  if (versionId !== version.id) {
    setVersionId(version.id);
    setTokens(editableTokens(version));
    setThemeConfig(resolveThemeConfig(version.themeConfig));
    setCss(editableCss(version));
    paste(null);
    edit(false);
  }

  const pasting = external !== null;
  const result = useMemo(
    () =>
      checked === null
        ? null
        : validateManualStyle({ tokens, cssOverrides: checked }),
    [tokens, checked],
  );
  const importResult = useMemo(
    () =>
      !candidate
        ? null
        : validateExternalOutput(candidate, { tokens, themeConfig }),
    [tokens, themeConfig, candidate],
  );
  useEffect(() => {
    if (edited && result?.ok) preview({ ...result, themeConfig });
  }, [edited, result, preview, themeConfig]);
  return {
    saving,
    startSaving,
    tokens,
    update(key: string, value: string) {
      edit(true);
      setTokens((current) => ({ ...current, [key]: value }));
    },
    updateMany(patch: Record<string, string>) {
      edit(true);
      setTokens((current) => ({ ...current, ...patch }));
    },
    themeConfig,
    updateTheme<K extends keyof ThemeConfig>(axis: K, value: ThemeConfig[K]) {
      edit(true);
      setThemeConfig((current) => ({ ...current, [axis]: value }));
    },
    raw: css,
    external,
    importResult,
    paste,
    apply(syncPalette: (patch: Record<string, string>) => void) {
      if (!importResult?.ok) return;
      syncPalette(importResult.tokens);
      edit(true);
      setTokens(importResult.tokens);
      setThemeConfig(importResult.themeConfig);
      setCss(importResult.cssOverrides);
      setChecked(importResult.cssOverrides);
      paste(null);
    },
    changeCss(value: string) {
      if (pasting) return paste(value);
      edit(true);
      setCss(value);
    },
    snapshot: {
      tokens,
      googleFonts: slots.map((slot) => tokens['--tw-font-' + slot]),
      themeConfig,
      cssOverrides: css,
    },
    result,
    pasting,
    dirty: edited || Boolean(external),
  };
}
