import {
  useMemo,
  useState,
  useEffect,
  useTransition,
  type ReactNode,
} from 'react';
import { Textarea as TextareaPrimitive } from '@ui-sdk/react/textarea';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import type { PreviewStyle } from './frame';
import { saveManualVersion, preparePrompt } from './save';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { FieldGroup, Field, FieldLabel } from '@/components/ui/field';
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
  SelectGroup,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { fontFamilies, fontStylesheet } from '@/components/invitation/fonts';
import { compileTokens, defaultTokens } from '@/lib/designs/tokens';
import {
  validateManualStyle,
  validateExternalOutput,
} from '@/lib/designs/manual';
import { manualOverrides } from '@/lib/designs/manual-overrides';
import { sanitizeDesign } from '@/lib/designs/sanitize';
import { starterCss } from '@/lib/designs/starter';
import { buildExternalPrompt, promptBrief } from '@/lib/designs/prompt';
import {
  motionTiming,
  resolveThemeConfig,
  type ThemeConfig,
} from '@/lib/designs/theme-config';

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

function ColorControls({
  tokens,
  update,
}: Pick<EditorDraft, 'tokens' | 'update'>) {
  return (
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
  );
}

function TypographyControls({
  tokens,
  update,
}: Pick<EditorDraft, 'tokens' | 'update'>) {
  return (
    <FieldGroup className="flex flex-col gap-3">
      <link
        rel="stylesheet"
        href={
          fontStylesheet(slots.map((slot) => tokens['--tw-font-' + slot])) ??
          undefined
        }
      />
      {slots.map((slot) => (
        <Field key={slot} orientation="horizontal">
          <FieldLabel htmlFor={slot}>
            {slot[0].toUpperCase() + slot.slice(1)} font
          </FieldLabel>
          <Select
            items={fontFamilies}
            value={tokens['--tw-font-' + slot]}
            onValueChange={(value) => {
              if (value) update('--tw-font-' + slot, value);
            }}>
            <SelectTrigger
              id={slot}
              className="ml-auto max-w-3/5 min-w-0"
              style={{ fontFamily: tokens['--tw-font-' + slot] }}>
              <SelectValue className="truncate" />
            </SelectTrigger>
            <SelectContent className="w-60">
              <SelectGroup>
                {fontFamilies.map((f) => (
                  <SelectItem key={f} value={f} style={{ fontFamily: f }}>
                    {f}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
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
      className="text-muted-foreground max-h-24 overflow-y-auto text-sm">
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

function PromptContext({
  composer,
  draft,
}: {
  composer: NonNullable<Props['composer']>;
  draft: EditorDraft;
}) {
  const brief = promptBrief(composer);
  const theme = draft.themeConfig;
  const tokens = draft.current.tokens;
  const rows = {
    Prompt: brief.prompt || 'No prompt',
    Vibes: brief.vibes.join(', ') || 'No vibes selected',
    References: brief.images.length
      ? brief.images.join(', ') + ' (attach separately)'
      : 'None',
    Palette: Array.isArray(brief.palette)
      ? brief.palette.join(', ')
      : brief.palette,
    Layout: [theme.hero, theme.header, theme.cards, theme.nav].join(' · '),
    Motif: theme.motif,
    Colors: Object.entries(colors)
      .map(([key, label]) => label + ' ' + tokens['--tw-' + key])
      .join(' · '),
    Radius: tokens['--tw-radius'],
    Typography: slots.map((slot) => tokens['--tw-font-' + slot]).join(' · '),
    Motion:
      theme.motion +
      (theme.motion !== 'none' ? ' · ' + motionTiming(theme) + 'ms' : ''),
  };
  return (
    <section
      aria-labelledby="prompt-context"
      className="bg-muted rounded-xl p-4">
      <h3 id="prompt-context" className="font-medium">
        Prompt Context Summary
      </h3>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-2 text-xs">
        {Object.entries(rows).map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
function useSafePrompt(designId: string, raw: string) {
  const [safe, setSafe] = useState<{
    designId: string;
    raw: string;
    prompt: string | null;
  }>();
  useEffect(() => {
    if (!raw) return;
    let active = true;
    preparePrompt(designId, raw)
      .catch(() => null)
      .then((prompt) => {
        if (active) setSafe({ designId, raw, prompt });
      });
    return () => {
      active = false;
    };
  }, [designId, raw]);
  if (!raw) return '';
  if (safe?.designId === designId && safe.raw === raw) return safe.prompt;
}

function AdvancedCssControls({
  designId,
  draft,
  structure,
  composer: input,
}: {
  designId: string;
  composer?: Props['composer'];
  draft: EditorDraft;
  structure: Props['structure'];
}) {
  const prompt = useSafePrompt(designId, input?.prompt ?? '');
  const composer = input && { ...input, prompt: prompt ?? '' };
  const copy = styleCopy(structure.locale);
  const { raw, changeCss, result } = draft;
  const invalid = result?.ok === false;
  return (
    <div className="flex flex-col gap-3">
      {prompt == null ? (
        <p role="status">
          {prompt === null ? copy.unavailable : copy.preparing}
        </p>
      ) : (
        composer && <PromptContext composer={composer} draft={draft} />
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={prompt == null}
          onClick={() => copyPrompt(structure, draft.current, composer)}>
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
  generate,
}: Omit<Props, 'preview'> & { draft: EditorDraft; generate?: ReactNode }) {
  const { tokens, update, themeConfig, updateTheme, result, dirty } = draft;
  const [mode, setMode] = useState(generate ? 'ai' : 'manual');
  return (
    <Tabs
      value={mode}
      onValueChange={(value) => {
        if (value) setMode(value);
      }}
      className="h-full min-h-0 gap-0">
      <div className="border-b px-3 py-4">
        <TabsList
          aria-label="Design controls"
          variant="default"
          className="w-full">
          {generate && <TabsTrigger value="ai">AI Generate</TabsTrigger>}
          <TabsTrigger value="manual">Customize</TabsTrigger>
          <TabsTrigger value="css">
            {styleCopy(structure.locale).section}
          </TabsTrigger>
        </TabsList>
      </div>
      {generate && (
        <TabsContent keepMounted value="ai" className="min-h-0">
          {generate}
        </TabsContent>
      )}
      <TabsContent
        value="manual"
        className="min-h-0 divide-y overflow-y-auto p-6 *:flex *:flex-col *:gap-4 *:py-6 *:first:pt-0 *:last:pb-0 [&_h3]:font-semibold">
        <section>
          <h3>Layout</h3>
          <LayoutControls theme={themeConfig} onChange={updateTheme} />
        </section>
        <section>
          <h3 className="sr-only">Motif</h3>
          <DecorationControls theme={themeConfig} onChange={updateTheme} />
        </section>
        <section>
          <h3>Colors</h3>
          <ColorControls tokens={tokens} update={update} />
        </section>
        <section>
          <h3>Typography</h3>
          <TypographyControls tokens={tokens} update={update} />
        </section>
        <section>
          <h3>Motion</h3>
          <MotionControls
            theme={themeConfig}
            onChange={(motion, duration) => {
              updateTheme('motion', motion);
              updateTheme('motionDuration', duration);
            }}
          />
        </section>
      </TabsContent>
      <TabsContent value="css" className="min-h-0 overflow-y-auto p-6">
        <AdvancedCssControls
          designId={designId}
          draft={draft}
          structure={structure}
          composer={composer}
        />
      </TabsContent>
      {mode !== 'ai' && (
        <footer className="bg-background sticky bottom-0 border-t px-6 py-3">
          {!generate && dirty && (
            <Badge variant="secondary">Unsaved changes</Badge>
          )}
          {mode === 'manual' && (
            <Diagnostics locale={structure.locale} result={result} />
          )}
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
        </footer>
      )}
    </Tabs>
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
    <div className="flex flex-wrap items-center justify-between gap-2">
      {full && (
        <p role="status">This Design has reached the 50-version limit.</p>
      )}
      <p className="text-muted-foreground text-xs">0 AI Credits</p>
      <Button disabled={disabled || pending || full} onClick={save}>
        Save Version
      </Button>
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
  if (!rawCss && !sanitizedCss)
    return { cssOverrides: starterCss, validSource: true };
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
  if (!legacy.ok || !legacy.warnings.length)
    return { cssOverrides, validSource: legacy.ok };
  return {
    cssOverrides: legacy.sanitizedCss.slice(
      legacy.sanitizedCss.indexOf('}') + 1,
    ),
    validSource: true,
  };
}

function initialDraft(version: EditableVersion) {
  return {
    id: version.id,
    tokens: editableTokens(version),
    themeConfig: resolveThemeConfig(version.themeConfig),
    ...editableCss(version),
    edited: false,
    edits: new Set<string>(),
  };
}

export function useDraft(version: EditableVersion, preview: Props['preview']) {
  const [draft, setDraft] = useState(() => initialDraft(version));
  const { tokens, themeConfig, cssOverrides, edited, edits } = draft;
  const [raw, changeCss] = useState(cssOverrides);
  const [checked, setChecked] = useDebouncedCss(raw);
  const [saving, startSaving] = useTransition();

  const effective = useMemo(
    () =>
      draft.validSource ? manualOverrides(cssOverrides, edits) : cssOverrides,
    [cssOverrides, edits, draft.validSource],
  );
  const active = useMemo(
    () => validateManualStyle({ tokens, cssOverrides: effective }),
    [tokens, effective],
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
      validSource: true,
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
      sanitizedCss: manualOverrides(version.sanitizedCss, edits) + compiled.css,
    };
  }, [active, themeConfig, tokens, version, edits]);
  useEffect(() => {
    if (edited) preview(current);
  }, [edited, current, preview]);

  return {
    current,
    saving,
    startSaving,
    tokens,
    update(key: string, value: string) {
      setDraft((d) => ({
        ...d,
        edited: true,
        edits: key.startsWith('--tw-font-')
          ? new Set(d.edits).add(key)
          : d.edits,
        tokens: { ...d.tokens, [key]: value },
      }));
    },
    themeConfig,
    updateTheme<K extends keyof ThemeConfig>(axis: K, value: ThemeConfig[K]) {
      setDraft((d) => ({
        ...d,
        edited: true,
        edits: axis.startsWith('motion') ? d.edits : new Set(d.edits).add(axis),
        themeConfig: { ...d.themeConfig, [axis]: value },
      }));
    },
    raw,
    changeCss,
    snapshot: {
      tokens,
      googleFonts: slots.map((slot) => tokens['--tw-font-' + slot]),
      themeConfig,
      cssOverrides: effective,
    },
    result,
    dirty: edited || raw !== cssOverrides,
  };
}
