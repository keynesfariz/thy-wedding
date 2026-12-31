import {
  useMemo,
  useState,
  useEffect,
  useTransition,
  type ReactNode,
  type RefObject,
} from 'react';
import { Textarea as TextareaPrimitive } from '@ui-sdk/react/textarea';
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
  composer?: Parameters<typeof buildExternalPrompt>[2];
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
  result: EditorDraft['result'];
}) {
  return (
    <div
      id="css-status"
      role="status"
      className="text-muted-foreground text-sm">
      {!result && styleCopy(locale).checking}
      {result && !result.ok && (
        <p className="text-destructive">
          {diagnostic(result, locale)} {styleCopy(locale).fallback}
        </p>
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
  composer,
}: {
  composer?: Props['composer'];
  draft: EditorDraft;
  structure: Props['structure'];
  current: Parameters<typeof buildExternalPrompt>[1];
}) {
  const copy = styleCopy(structure.locale);
  const { raw, changeCss, result } = draft;
  const invalid = result?.ok === false;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => copyPrompt(structure, current, composer)}>
          {copy.copy}
        </Button>
      </div>
      <Field data-invalid={invalid}>
        <FieldLabel htmlFor="css">{copy.css}</FieldLabel>
        <TextareaPrimitive
          render={<Textarea />}
          id="css"
          aria-describedby="css-help css-status"
          aria-invalid={invalid}
          spellCheck={false}
          className="field-sizing-fixed h-52 resize-y font-mono"
          value={raw}
          onValueChange={changeCss}
        />
        <p id="css-help" className="text-muted-foreground text-sm">
          {copy.instructions}
        </p>
        <Diagnostics locale={structure.locale} result={result} />
      </Field>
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
  composer,
  palette,
  onPaletteChange,
  colorsOpen,
  onColorsOpenChange,
  colorsRef,
}: Omit<Props, 'preview'> & { draft: EditorDraft }) {
  const { tokens, update, themeConfig, updateTheme, result, dirty } = draft;
  const current = draft.current;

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
          update={update}
          palette={palette}
          onPaletteChange={onPaletteChange}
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
          composer={composer}
        />
      </CanvasSection>
      <Save
        pending={draft.saving}
        start={draft.startSaving}
        disabled={!result?.ok}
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

function initialDraft(version: EditableVersion) {
  return {
    id: version.id,
    tokens: editableTokens(version),
    themeConfig: resolveThemeConfig(version.themeConfig),
    cssOverrides: editableCss(version),
    edited: false,
    manualFonts: false,
    manualVariants: false,
  };
}

export function useDraft(version: EditableVersion, preview: Props['preview']) {
  const [draft, setDraft] = useState(() => initialDraft(version));
  const {
    tokens,
    themeConfig,
    cssOverrides,
    edited,
    manualFonts,
    manualVariants,
  } = draft;
  const [raw, changeCss] = useState(cssOverrides);
  const [checked, setChecked] = useDebouncedCss(raw);
  const [saving, startSaving] = useTransition();

  const active = useMemo(
    () => validateManualStyle({ tokens, cssOverrides }),
    [tokens, cssOverrides],
  );
  const candidate = useMemo(
    () =>
      checked === null || checked === cssOverrides
        ? null
        : validateExternalOutput(checked, { tokens, themeConfig }),
    [checked, cssOverrides, tokens, themeConfig],
  );
  const result = checked === cssOverrides ? active : candidate;

  if (draft.id !== version.id) {
    const next = initialDraft(version);
    setDraft(next);
    changeCss(next.cssOverrides);
    setChecked(next.cssOverrides);
  } else if (candidate?.ok) {
    setDraft({
      ...draft,
      edited: true,
      tokens: candidate.tokens,
      themeConfig: candidate.themeConfig,
      cssOverrides: candidate.cssOverrides,
    });
    changeCss(candidate.cssOverrides);
    setChecked(candidate.cssOverrides);
  }

  const current = useMemo(() => {
    if (active.ok) return { ...active, themeConfig };
    const compiled = compileTokens(tokens, [], []);
    if (!compiled) return { ...version, themeConfig };
    return {
      tokens: compiled.tokens,
      googleFonts: compiled.googleFonts,
      themeConfig,
      sanitizedCss: version.sanitizedCss + compiled.css,
    };
  }, [active, themeConfig, tokens, version]);
  useEffect(() => {
    if (edited) preview({ ...current, manualFonts, manualVariants });
  }, [edited, current, preview, manualFonts, manualVariants]);

  return {
    current,
    saving,
    startSaving,
    tokens,
    update(key: string, value: string) {
      setDraft((d) => ({
        ...d,
        edited: true,
        manualFonts: d.manualFonts || key.startsWith('--tw-font-'),
        tokens: { ...d.tokens, [key]: value },
      }));
    },
    themeConfig,
    updateTheme<K extends keyof ThemeConfig>(axis: K, value: ThemeConfig[K]) {
      setDraft((d) => ({
        ...d,
        edited: true,
        manualVariants: d.manualVariants || axis !== 'motion',
        themeConfig: { ...d.themeConfig, [axis]: value },
      }));
    },
    raw,
    changeCss,
    snapshot: {
      tokens,
      googleFonts: slots.map((slot) => tokens['--tw-font-' + slot]),
      themeConfig,
      cssOverrides,
    },
    result,
    dirty: edited || raw !== cssOverrides,
  };
}
