import {
  useMemo,
  useState,
  useEffect,
  useTransition,
  type ReactNode,
  type RefObject,
} from 'react';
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
import { sanitizeDesign } from '@/lib/designs/sanitize';
import { starterCss } from '@/lib/designs/starter';
import { buildExternalPrompt } from '@/lib/designs/prompt';
import {
  resolveThemeConfig,
  type ThemeConfig,
} from '@/lib/designs/theme-config';
import { Palette } from './composer';
import { MotionControls } from './motion-controls';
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

function useCss(css: string, tokens: Record<string, string>) {
  const [checked, setChecked] = useState(css);
  useEffect(() => {
    if (checked === css) return;
    const timer = setTimeout(() => setChecked(css), 300);
    return () => clearTimeout(timer);
  }, [checked, css]);
  const result = useMemo(
    () => sanitizeDesign({ tokens, cssOverrides: checked }),
    [tokens, checked],
  );
  return checked === css ? result : null;
}

function Diagnostics({ result }: { result: ReturnType<typeof useCss> }) {
  return (
    <div role="status" className="text-muted-foreground text-sm">
      {!result && 'Checking CSS…'}
      {result && !result.ok && (
        <p className="text-destructive">{result.message}</p>
      )}
      {Array.from(new Set(result?.warnings.map((w) => w.message))).map(
        (message) => (
          <p key={message}>{message}</p>
        ),
      )}
    </div>
  );
}

function AdvancedCssControls({
  draft,
  structure,
  current,
}: {
  draft: EditorDraft;
  structure: Props['structure'];
  current: Parameters<typeof buildExternalPrompt>[1];
}) {
  const { raw, paste, apply, changeCss, result, pasting } = draft;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => copyPrompt(structure, current)}>
          Copy Prompt for External AI
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => paste(pasting ? null : '')}>
          {pasting ? 'Cancel paste' : 'BYO-AI Paste-Back'}
        </Button>
      </div>
      <Field data-invalid={result?.ok === false}>
        <FieldLabel htmlFor="css">
          {pasting ? 'External AI CSS' : 'Advanced CSS'}
        </FieldLabel>
        <Textarea
          id="css"
          aria-invalid={result?.ok === false}
          spellCheck={false}
          className="field-sizing-fixed h-52 resize-y font-mono"
          value={raw}
          onChange={(e) => changeCss(e.target.value)}
        />
        <Diagnostics result={result} />
      </Field>
      {pasting && (
        <Button variant="outline" disabled={!result?.ok} onClick={apply}>
          Apply to preview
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
    raw,
    result,
    dirty,
  } = draft;
  const current = result?.ok ? result : version;

  function handlePaletteChange(next: string[]) {
    onPaletteChange?.(next);
    const patch: Record<string, string> = {};
    for (let i = 0; i < next.length && i < PALETTE_TOKENS.length; i++) {
      const token = PALETTE_TOKENS[i];
      if (tokens[token] !== next[i]) patch[token] = next[i];
    }
    if (Object.keys(patch).length > 0) updateMany(patch);
  }

  function handleColorUpdate(token: string, value: string) {
    update(token, value);
    if (!palette || !onPaletteChange) return;
    const index = PALETTE_TOKENS.indexOf(
      token as (typeof PALETTE_TOKENS)[number],
    );
    if (index !== -1 && index < palette.length && palette[index] !== value) {
      onPaletteChange(palette.with(index, value.slice(0, 7)));
    }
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
      <CanvasSection title="Advanced CSS & External AI">
        <AdvancedCssControls
          draft={draft}
          structure={structure}
          current={current}
        />
      </CanvasSection>
      <Save
        disabled={!result?.ok}
        full={full}
        draft={{
          designId,
          parentVersionId: version.id,
          tokens,
          googleFonts: slots.map((slot) => tokens['--tw-font-' + slot]),
          cssOverrides: raw,
          themeConfig,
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
    toast.success('Prompt copied');
  } catch {
    toast.error('Clipboard unavailable. Allow clipboard access to copy.');
  }
}

function Save({
  draft,
  full,
  disabled,
}: {
  draft: Parameters<typeof saveManualVersion>[0];
  full: boolean;
  disabled: boolean;
}) {
  const [pending, start] = useTransition();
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
  if (rawCss) return rawCss;
  if (!sanitizedCss) return starterCss;
  return sanitizedCss
    .replace(/\.tw-hero(?=\s*\{)/g, '#tw-hero')
    .replaceAll('var(--tw-background-color)', 'var(--tw-bg)')
    .replaceAll('var(--tw-color)', 'var(--tw-ink)')
    .replaceAll('var(--tw-font-family)', 'var(--tw-font-body)');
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

  if (versionId !== version.id) {
    setVersionId(version.id);
    setTokens(editableTokens(version));
    setThemeConfig(resolveThemeConfig(version.themeConfig));
    setCss(editableCss(version));
    paste(null);
    edit(false);
  }

  const pasting = external !== null;
  const raw = external ?? css;
  function apply(value: string) {
    edit(true);
    setCss(value);
    paste(null);
  }
  const result = useCss(raw, tokens);
  useEffect(() => {
    if (edited && result?.ok && external === null) {
      preview({ ...result, themeConfig });
    }
  }, [edited, result, preview, external, themeConfig]);
  return {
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
    raw,
    paste,
    apply: () => apply(raw),
    changeCss: pasting ? paste : apply,
    result,
    pasting,
    dirty: edited,
  };
}
