'use client';

/**
 * THROWAWAY UI PROTOTYPE — Issue #161 (AI Design Canvas Layout & Controls Redesign)
 * Locked-in Variant C (Segmented + Floating Dock), archived on `prototype/ai-design-canvas`.
 */

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  ArrowLeft,
  Copy,
  ExternalLink,
  Flame,
  History as HistoryIcon,
  ImagePlus,
  Layers,
  Monitor,
  RotateCcw,
  Save,
  Smartphone,
  Sparkles,
  Upload,
  Wand2,
  Wind,
  Zap,
} from 'lucide-react';
import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from '@/components/ui/field';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/components/ui/toast';
import { fontFamilies } from '@/components/invitation/fonts';
import { vibePresets } from '@/lib/designs/generation';
import { previewLink } from '@/lib/designs/preview-link';
import type { StudioModel } from '@/lib/designs/studio';
import {
  resolveThemeConfig,
  type ThemeConfig,
} from '@/lib/designs/theme-config';
import { defaultTokens } from '@/lib/designs/tokens';
import type { Page } from '@/lib/invitation/model';
import { Swatch } from './swatch';
import { DecorationControls, LayoutControls } from './theme-controls';

const Frame = dynamic(() => import('./frame').then((m) => m.CanvasFrame), {
  ssr: false,
});

type CanvasMode = 'ai' | 'manual' | 'css';
type MotionStyle = 'subtle' | 'editorial' | 'expressive' | 'dramatic';

const MOTION_STYLES: {
  value: MotionStyle;
  label: string;
  hint: string;
  icon: typeof Wind;
}[] = [
  {
    value: 'subtle',
    label: 'Subtle',
    hint: 'Soft fades & gentle lifts',
    icon: Wind,
  },
  {
    value: 'editorial',
    label: 'Editorial',
    hint: 'Measured magazine reveals',
    icon: Layers,
  },
  {
    value: 'expressive',
    label: 'Expressive',
    hint: 'Pronounced glides & scale',
    icon: Sparkles,
  },
  {
    value: 'dramatic',
    label: 'Dramatic',
    hint: 'Bold theatrical entrances',
    icon: Flame,
  },
];

const COLOR_TOKENS: { key: string; label: string }[] = [
  { key: '--tw-bg', label: 'Background' },
  { key: '--tw-surface', label: 'Surface' },
  { key: '--tw-ink', label: 'Ink' },
  { key: '--tw-ink-muted', label: 'Muted ink' },
  { key: '--tw-accent', label: 'Accent' },
  { key: '--tw-accent-ink', label: 'Accent ink' },
  { key: '--tw-border', label: 'Border' },
];

const PAGES: { value: Page; label: string }[] = [
  { value: 'home', label: 'Home' },
  { value: 'events', label: 'Events' },
  { value: 'rsvp', label: 'RSVP' },
  { value: 'gifts', label: 'Gifts' },
  { value: 'faq', label: 'FAQ' },
];

const MODE_TABS: { id: CanvasMode; label: string }[] = [
  { id: 'ai', label: 'AI Generate' },
  { id: 'manual', label: 'Customize' },
  { id: 'css', label: 'External CSS' },
];

const SAMPLE_AI_PALETTE = ['#545f43', '#faf7f1', '#292820', '#d9d4c7'];

function resolveMotionVariant(style: MotionStyle): ThemeConfig['motion'] {
  return style === 'dramatic' ? 'expressive' : style;
}

function usePrototypeState(studio: StudioModel) {
  const [designName, setDesignName] = useState(studio.name);
  const [savedName, setSavedName] = useState(studio.name);
  const [mode, setMode] = useState<CanvasMode>('ai');
  const [mobile, setMobile] = useState(false);
  const [demo, setDemo] = useState(!studio.weddingId);
  const [page, setPage] = useState<Page>('home');
  const [replayKey, setReplayKey] = useState(0);
  const [prompt, setPrompt] = useState('');
  const [vibes, setVibes] = useState<string[]>(['editorial']);
  const [aiDecidesPalette, setAiDecidesPalette] = useState(true);
  const [aiPalette, setAiPalette] = useState<string[]>(['#545f43', '#faf7f1']);
  const [refFiles, setRefFiles] = useState<string[]>(['moodboard-floral.jpg']);
  const [tokens, setTokens] = useState<Record<string, string>>(() => ({
    ...defaultTokens,
    ...studio.working.tokens,
  }));
  const [themeConfig, setThemeConfig] = useState<ThemeConfig>(() =>
    resolveThemeConfig(studio.working.themeConfig),
  );
  const [motionStyle, setMotionStyle] = useState<MotionStyle>('editorial');
  const [motionDuration, setMotionDuration] = useState(800);
  const [cssText, setCssText] = useState(
    studio.working.rawCss ||
      '/* Optional CSS overrides or pasted External AI output */\n#tw-hero {\n  letter-spacing: 0.02em;\n}',
  );
  const [unsaved, setUnsaved] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const nameDirty =
    designName.trim() !== savedName.trim() && designName.trim().length > 0;

  const updateToken = useCallback((key: string, value: string) => {
    setTokens((prev) => ({ ...prev, [key]: value }));
    setUnsaved(true);
  }, []);

  const updateTheme = useCallback(
    <K extends keyof ThemeConfig>(axis: K, value: ThemeConfig[K]) => {
      setThemeConfig((prev) => ({ ...prev, [axis]: value }));
      setUnsaved(true);
    },
    [],
  );

  const handleSaveName = useCallback(() => {
    const trimmed = designName.trim();
    if (!trimmed) return;
    setSavedName(trimmed);
    toast.success(`Renamed design to "${trimmed}" (prototype)`);
  }, [designName]);

  const handleSaveVersion = useCallback(() => {
    setUnsaved(false);
    toast.success('Saved as a new Design Version (prototype)');
  }, []);

  const handleGenerate = useCallback(() => {
    toast.success(
      'Queued AI Generation with expressive motion & AI-decided fonts (prototype)',
    );
  }, []);

  const handleCopyPrompt = useCallback(() => {
    toast.success(
      'Copied External AI prompt including AI Generation + Manual settings (prototype)',
    );
  }, []);

  const liveStyle = useMemo(
    () => ({
      ...studio.working,
      sanitizedCss: studio.working.sanitizedCss,
      googleFonts: [
        tokens['--tw-font-display'] ?? 'Cormorant Garamond',
        tokens['--tw-font-body'] ?? 'Plus Jakarta Sans',
        tokens['--tw-font-script'] ?? 'Great Vibes',
      ],
      themeConfig: {
        ...themeConfig,
        motion: resolveMotionVariant(motionStyle),
      },
    }),
    [studio.working, tokens, themeConfig, motionStyle],
  );

  const previewHref = previewLink(
    studio.weddingId,
    studio.working.id,
    demo,
    page,
  );

  return {
    designName,
    setDesignName,
    nameDirty,
    handleSaveName,
    mode,
    setMode,
    mobile,
    setMobile,
    demo,
    setDemo,
    page,
    setPage,
    replayKey,
    replayMotion: () => setReplayKey((k) => k + 1),
    prompt,
    setPrompt,
    vibes,
    setVibes,
    aiDecidesPalette,
    setAiDecidesPalette,
    aiPalette,
    setAiPalette,
    refFiles,
    setRefFiles,
    tokens,
    updateToken,
    themeConfig,
    updateTheme,
    motionStyle,
    setMotionStyle: (m: MotionStyle) => {
      setMotionStyle(m);
      setUnsaved(true);
    },
    motionDuration,
    setMotionDuration: (d: number) => {
      setMotionDuration(d);
      setUnsaved(true);
    },
    cssText,
    setCssText: (v: string) => {
      setCssText(v);
      setUnsaved(true);
    },
    unsaved,
    handleSaveVersion,
    handleGenerate,
    handleCopyPrompt,
    historyOpen,
    setHistoryOpen,
    liveStyle,
    previewHref,
  };
}

type ProtoState = ReturnType<typeof usePrototypeState>;

function FontSelectField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <Field className="gap-1.5">
      <FieldLabel className="text-xs font-medium">{label}</FieldLabel>
      <Select
        value={value}
        onValueChange={(next) => {
          if (next) onChange(next);
        }}>
        <SelectTrigger className="border-input bg-background w-full justify-between rounded-lg border px-3">
          <SelectValue>
            <span className="flex items-center gap-2 truncate">
              <span
                className="text-base leading-none"
                style={{ fontFamily: `"${value}", serif` }}>
                Aa
              </span>
              <span className="truncate text-sm">{value}</span>
            </span>
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {fontFamilies.map((font) => (
            <SelectItem key={font} value={font}>
              <span className="flex items-center justify-between gap-3">
                <span
                  className="text-base"
                  style={{ fontFamily: `"${font}", serif` }}>
                  {font}
                </span>
                <span className="text-muted-foreground text-xs font-normal">
                  {font}
                </span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

function durationSpeedLabel(ms: number) {
  if (ms <= 350) return 'Fast';
  if (ms <= 650) return 'Balanced';
  return 'Slow';
}

function MotionPicker({
  style,
  duration,
  onStyleChange,
  onDurationChange,
}: {
  style: MotionStyle;
  duration: number;
  onStyleChange: (m: MotionStyle) => void;
  onDurationChange: (ms: number) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div
        className="grid grid-cols-2 gap-2.5"
        role="radiogroup"
        aria-label="Motion preset">
        {MOTION_STYLES.map((item) => {
          const Icon = item.icon;
          const active = style === item.value;
          return (
            <Button
              key={item.value}
              type="button"
              variant="outline"
              role="radio"
              aria-checked={active}
              onClick={() => onStyleChange(item.value)}
              className={`flex h-auto flex-col items-start gap-1.5 rounded-lg p-3 text-left font-normal whitespace-normal transition-colors ${
                active
                  ? 'border-primary bg-primary/5 text-foreground ring-primary ring-1'
                  : 'border-border bg-background text-muted-foreground hover:bg-muted/60 hover:text-foreground'
              }`}>
              <div className="flex w-full items-center justify-between">
                <Icon className="size-4" />
                {active && <span className="bg-primary size-2 rounded-full" />}
              </div>
              <span className="text-foreground text-xs font-semibold">
                {item.label}
              </span>
              <span className="text-muted-foreground text-xs/snug">
                {item.hint}
              </span>
            </Button>
          );
        })}
      </div>
      <div className="bg-muted/30 flex flex-col gap-2 rounded-lg border p-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium">Animation duration</span>
          <span className="text-muted-foreground font-mono">
            {durationSpeedLabel(duration)} · {(duration / 1000).toFixed(2)}s
          </span>
        </div>
        <Input
          type="range"
          min={200}
          max={1200}
          step={50}
          value={duration}
          onChange={(e) => onDurationChange(Number(e.target.value))}
          aria-label="Animation duration"
          className="accent-primary h-1.5 w-full cursor-pointer border-0 bg-transparent p-0 shadow-none"
        />
        <div className="text-muted-foreground flex justify-between text-xs">
          <span>Fast (0.2s)</span>
          <span>Slow (1.2s)</span>
        </div>
      </div>
    </div>
  );
}

function PrototypeHistorySheet({
  studio,
  open,
  onOpenChange,
}: {
  studio: StudioModel;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger
        render={<Button size="sm" variant="outline" className="gap-1.5" />}>
        <HistoryIcon className="size-3.5" />
        <span>v{studio.working.version_number}</span>
        <span className="text-muted-foreground hidden sm:inline">History</span>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle>Version History</SheetTitle>
          <SheetDescription>
            Preview, work on a saved version, or publish to guests.
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          <ol className="divide-y">
            {studio.versions.slice(0, 8).map((v) => {
              const isWorking = v.id === studio.working.id;
              const isPublished = studio.published === v.id;
              return (
                <li key={v.id} className="flex flex-col gap-2 py-4">
                  <div className="flex items-center gap-2">
                    <strong className="text-sm">v{v.version_number}</strong>
                    <Badge variant="secondary">{v.source}</Badge>
                    {isWorking && <Badge>Working</Badge>}
                    {isPublished && <Badge variant="outline">Published</Badge>}
                  </div>
                  <p className="text-muted-foreground text-xs">
                    {v.summary || 'Manual customization'}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        toast.success(
                          `Previewing v${v.version_number} (prototype)`,
                        )
                      }>
                      Preview
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={isWorking}
                      onClick={() =>
                        toast.success(
                          `Now working on v${v.version_number} (prototype)`,
                        )
                      }>
                      Work on this version
                    </Button>
                    <Button
                      size="sm"
                      onClick={() =>
                        toast.success(
                          `Published v${v.version_number} (prototype)`,
                        )
                      }>
                      Publish
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function AiReferencesField({ state }: { state: ProtoState }) {
  return (
    <Field className="gap-2">
      <FieldTitle className="flex items-center justify-between text-sm">
        <span>Reference images</span>
        <span className="text-muted-foreground text-xs font-normal">
          {state.refFiles.length} / 3
        </span>
      </FieldTitle>
      <div className="border-border bg-muted/20 hover:bg-muted/40 flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-4 text-center transition-colors">
        <Upload className="text-muted-foreground size-5" />
        <div className="text-xs">
          <span className="text-foreground font-medium">
            Upload moodboard or invitation references
          </span>
          <p className="text-muted-foreground mt-0.5">
            PNG, JPG up to 5MB · Always visible to guide AI direction
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          type="button"
          onClick={() => {
            if (state.refFiles.length < 3) {
              state.setRefFiles((f) => [...f, `reference-${f.length + 1}.jpg`]);
            }
          }}>
          <ImagePlus className="size-3.5" />
          Choose image
        </Button>
      </div>
      {state.refFiles.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {state.refFiles.map((file, idx) => (
            <Badge
              key={file + idx}
              variant="secondary"
              className="gap-1.5 pr-1.5">
              <span className="max-w-36 truncate">{file}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="text-muted-foreground hover:text-foreground size-4 p-0 text-xs"
                onClick={() =>
                  state.setRefFiles((f) => f.filter((_, i) => i !== idx))
                }>
                ×
              </Button>
            </Badge>
          ))}
        </div>
      )}
    </Field>
  );
}

function AiPaletteCard({ state }: { state: ProtoState }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">Generation palette</p>
          <p className="text-muted-foreground text-xs">
            Decoupled from live colors until you generate
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs font-medium">
          <span>AI decides</span>
          <Switch
            checked={state.aiDecidesPalette}
            onCheckedChange={state.setAiDecidesPalette}
          />
        </label>
      </div>
      {!state.aiDecidesPalette && (
        <div className="flex flex-col gap-3 pt-1">
          <div className="grid grid-cols-2 gap-3">
            {state.aiPalette.map((hex, i) => (
              <Swatch
                key={i}
                label={`Color ${i + 1}`}
                value={hex}
                change={(next) =>
                  state.setAiPalette(state.aiPalette.with(i, next.slice(0, 7)))
                }
              />
            ))}
          </div>
          <div className="flex gap-2">
            {state.aiPalette.length < 4 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  state.setAiPalette([
                    ...state.aiPalette,
                    SAMPLE_AI_PALETTE[state.aiPalette.length] ?? '#888888',
                  ])
                }>
                Add color
              </Button>
            )}
            {state.aiPalette.length > 1 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  state.setAiPalette(state.aiPalette.slice(0, -1))
                }>
                Remove
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function AiGenerationBody({ state }: { state: ProtoState }) {
  return (
    <div className="flex flex-col gap-6">
      <Field className="gap-2">
        <FieldLabel htmlFor="proto-prompt">Creative prompt</FieldLabel>
        <Textarea
          id="proto-prompt"
          rows={3}
          maxLength={500}
          value={state.prompt}
          onChange={(e) => state.setPrompt(e.target.value)}
          placeholder="Soft morning light, olive branches, warm ivory paper, editorial serif typography..."
        />
        <FieldDescription className="text-xs">
          {state.prompt.length} / 500 · Motion defaults to Expressive and AI
          selects matching fonts.
        </FieldDescription>
      </Field>
      <AiReferencesField state={state} />
      <Field className="gap-2">
        <FieldTitle className="text-sm">Vibes</FieldTitle>
        <ToggleGroup
          multiple
          aria-label="Vibes"
          value={state.vibes}
          onValueChange={state.setVibes}
          className="flex flex-wrap gap-1.5">
          {vibePresets.map((vibe) => (
            <Toggle
              key={vibe}
              value={vibe}
              className="hover:bg-muted data-pressed:bg-primary data-pressed:text-primary-foreground h-8 rounded-full border px-3 text-xs capitalize">
              {vibe}
            </Toggle>
          ))}
        </ToggleGroup>
      </Field>
      <AiPaletteCard state={state} />
    </div>
  );
}

function AdvancedCssBody({ state }: { state: ProtoState }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="bg-muted/40 flex flex-col gap-2 rounded-xl border p-4 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-foreground font-semibold">
            Prompt Context Summary
          </span>
          <Badge variant="outline" className="text-xs">
            Auto-synced
          </Badge>
        </div>
        <p className="text-muted-foreground">
          These values from <strong>AI Generation</strong> and{' '}
          <strong>Manual Customization</strong> are automatically included when
          you copy the External AI prompt.
        </p>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-1 text-xs">
          <div>
            <dt className="text-muted-foreground">Vibes</dt>
            <dd className="font-medium capitalize">
              {state.vibes.length ? state.vibes.join(', ') : 'None'}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Palette</dt>
            <dd className="font-medium">
              {state.aiDecidesPalette
                ? 'AI decides'
                : `${state.aiPalette.length} custom colors`}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Layout & Motif</dt>
            <dd className="font-medium capitalize">
              {state.themeConfig.hero} · {state.themeConfig.motif}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Motion</dt>
            <dd className="font-medium capitalize">
              {state.motionStyle} ({(state.motionDuration / 1000).toFixed(2)}s)
            </dd>
          </div>
        </dl>
      </div>
      <Button
        variant="outline"
        className="w-full justify-center gap-2"
        onClick={state.handleCopyPrompt}>
        <Copy className="size-4" />
        Copy Prompt for External AI
      </Button>
      <Field className="gap-2">
        <FieldLabel htmlFor="proto-css">
          Custom CSS / External AI Output
        </FieldLabel>
        <Textarea
          id="proto-css"
          spellCheck={false}
          value={state.cssText}
          onChange={(e) => state.setCssText(e.target.value)}
          className="h-60 resize-y font-mono text-xs"
        />
        <FieldDescription className="text-xs">
          Edit CSS directly or paste full output from ChatGPT / Claude —{' '}
          <code>:root</code> tokens and overrides are parsed automatically.
        </FieldDescription>
      </Field>
    </div>
  );
}

function ManualTypography({ state }: { state: ProtoState }) {
  return (
    <div className="flex flex-col gap-3.5">
      <FontSelectField
        label="Display font"
        value={state.tokens['--tw-font-display'] ?? 'Cormorant Garamond'}
        onChange={(v) => state.updateToken('--tw-font-display', v)}
      />
      <FontSelectField
        label="Body font"
        value={state.tokens['--tw-font-body'] ?? 'Plus Jakarta Sans'}
        onChange={(v) => state.updateToken('--tw-font-body', v)}
      />
      <FontSelectField
        label="Script font"
        value={state.tokens['--tw-font-script'] ?? 'Great Vibes'}
        onChange={(v) => state.updateToken('--tw-font-script', v)}
      />
    </div>
  );
}

function ManualBody({ state }: { state: ProtoState }) {
  return (
    <div className="divide-y">
      <div className="pb-6">
        <p className="mb-3 text-sm font-semibold">Layout</p>
        <LayoutControls
          theme={state.themeConfig}
          onChange={state.updateTheme}
        />
      </div>
      <div className="py-6">
        <p className="mb-3 text-sm font-semibold">Motif</p>
        <DecorationControls
          theme={state.themeConfig}
          onChange={state.updateTheme}
        />
      </div>
      <div className="py-6">
        <p className="mb-3 text-sm font-semibold">Colors</p>
        <FieldGroup className="grid grid-cols-2 gap-3.5">
          {COLOR_TOKENS.map(({ key, label }) => (
            <Swatch
              key={key}
              label={label}
              value={state.tokens[key] ?? '#000000'}
              change={(next) => state.updateToken(key, next)}
            />
          ))}
          <Field className="gap-1">
            <FieldLabel htmlFor="proto-radius" className="text-xs">
              Corner radius
            </FieldLabel>
            <Input
              id="proto-radius"
              value={state.tokens['--tw-radius'] ?? '0.75rem'}
              onChange={(e) => state.updateToken('--tw-radius', e.target.value)}
            />
          </Field>
        </FieldGroup>
      </div>
      <div className="py-6">
        <p className="mb-3 text-sm font-semibold">Typography</p>
        <ManualTypography state={state} />
      </div>
      <div className="pt-6">
        <p className="mb-3 text-sm font-semibold">Motion</p>
        <MotionPicker
          style={state.motionStyle}
          duration={state.motionDuration}
          onStyleChange={state.setMotionStyle}
          onDurationChange={state.setMotionDuration}
        />
      </div>
    </div>
  );
}

function CanvasHeader({
  studio,
  state,
}: {
  studio: StudioModel;
  state: ProtoState;
}) {
  const backHref = studio.weddingId
    ? `/dashboard/weddings/${studio.weddingId}/designs`
    : '/admin/studio-designs';

  return (
    <header className="flex items-center justify-between gap-3 border-b px-5 py-2.5">
      <div className="flex items-center gap-3">
        <Button
          aria-label="Back to Designs"
          variant="ghost"
          size="icon-sm"
          render={<Link href={backHref} />}>
          <ArrowLeft />
        </Button>
        <div className="flex items-center gap-2">
          <Input
            value={state.designName}
            onChange={(e) => state.setDesignName(e.target.value)}
            aria-label="Design name"
            className="bg-muted/50 hover:border-input focus-visible:border-input focus-visible:bg-background h-8 w-52 border-transparent font-semibold"
          />
          {state.nameDirty && (
            <Button size="sm" onClick={state.handleSaveName} className="h-8">
              Save
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {studio.credits !== null && (
          <Badge variant="outline" className="gap-1 font-normal">
            <Zap className="size-3" />
            {studio.starter + studio.wallet} credits
          </Badge>
        )}
        <PrototypeHistorySheet
          studio={studio}
          open={state.historyOpen}
          onOpenChange={state.setHistoryOpen}
        />
        <Button
          size="sm"
          onClick={() => toast.success('Published Design (prototype)')}>
          Publish Design
        </Button>
      </div>
    </header>
  );
}

function FloatingViewportDock({ state }: { state: ProtoState }) {
  return (
    <div className="bg-background/95 absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border px-2.5 py-1.5 shadow-lg backdrop-blur-sm">
      <Button
        size="icon-sm"
        variant={!state.mobile ? 'secondary' : 'ghost'}
        aria-label="Desktop"
        onClick={() => state.setMobile(false)}
        className="rounded-full">
        <Monitor className="size-4" />
      </Button>
      <Button
        size="icon-sm"
        variant={state.mobile ? 'secondary' : 'ghost'}
        aria-label="Mobile"
        onClick={() => state.setMobile(true)}
        className="rounded-full">
        <Smartphone className="size-4" />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Open full preview in new tab"
        title="Open full preview in new tab"
        className="rounded-full"
        render={
          <a
            href={state.previewHref}
            target="_blank"
            rel="noopener noreferrer"
          />
        }>
        <ExternalLink className="size-4" />
      </Button>
      <Separator orientation="vertical" className="mx-0.5 h-4" />
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Replay motion"
        title="Replay motion"
        onClick={state.replayMotion}
        className="rounded-full">
        <RotateCcw className="size-3.5" />
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => state.setDemo(!state.demo)}
        className="h-7 rounded-full px-2.5 text-xs">
        {state.demo ? 'Demo' : 'My Wedding'}
      </Button>
    </div>
  );
}

function CanvasSidebarFooter({ state }: { state: ProtoState }) {
  const isAi = state.mode === 'ai';
  return (
    <div className="bg-muted/20 flex items-center justify-between gap-3 border-t px-6 py-3.5">
      <span className="text-muted-foreground text-xs">
        {isAi ? '1 AI Credit' : '0 AI Credits'}
      </span>
      {isAi ? (
        <Button onClick={state.handleGenerate} className="gap-2">
          <Wand2 className="size-4" />
          Generate Design
        </Button>
      ) : (
        <Button
          disabled={!state.unsaved}
          onClick={state.handleSaveVersion}
          className="gap-2">
          <Save className="size-4" />
          Save Version
        </Button>
      )}
    </div>
  );
}

function CanvasSidebar({ state }: { state: ProtoState }) {
  const bodyByMode = {
    ai: <AiGenerationBody state={state} />,
    manual: <ManualBody state={state} />,
    css: <AdvancedCssBody state={state} />,
  };

  return (
    <aside className="bg-background flex w-110 shrink-0 flex-col border-r">
      <div className="border-b px-6 py-4">
        <div className="bg-muted grid grid-cols-3 rounded-xl p-1">
          {MODE_TABS.map((tab) => (
            <Button
              key={tab.id}
              type="button"
              variant="ghost"
              onClick={() => state.setMode(tab.id)}
              className={`h-auto rounded-lg py-1.5 text-xs font-medium transition-all ${
                state.mode === tab.id
                  ? 'bg-background text-foreground hover:bg-background shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}>
              {tab.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        {bodyByMode[state.mode]}
      </div>

      <CanvasSidebarFooter state={state} />
    </aside>
  );
}

export function CanvasPrototype({ studio }: { studio: StudioModel }) {
  const state = usePrototypeState(studio);

  return (
    <div className="bg-background flex h-dvh flex-col overflow-hidden">
      <CanvasHeader studio={studio} state={state} />
      <div className="flex min-h-0 flex-1">
        <CanvasSidebar state={state} />

        <main className="bg-muted/70 relative flex min-w-0 flex-1 flex-col">
          <div className="flex items-center justify-center gap-1 py-2.5">
            <div className="bg-background/90 flex items-center gap-1 rounded-full border px-1.5 py-1 shadow-xs backdrop-blur-sm">
              {PAGES.map((p) => (
                <Button
                  key={p.value}
                  type="button"
                  size="xs"
                  variant={state.page === p.value ? 'default' : 'ghost'}
                  onClick={() => state.setPage(p.value)}
                  className="rounded-full px-3 text-xs font-medium">
                  {p.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex min-h-0 flex-1 items-center justify-center px-6 pb-16">
            <div
              data-mobile={state.mobile}
              className="bg-background size-full max-w-6xl overflow-hidden rounded-2xl border shadow-md transition-all data-[mobile=true]:max-w-97.5">
              <Frame
                wedding={studio.wedding}
                style={state.liveStyle}
                baseCss={studio.baseCss}
                page={state.page}
                demo={state.demo}
                replayKey={state.replayKey}
              />
            </div>
          </div>

          <FloatingViewportDock state={state} />
        </main>
      </div>
    </div>
  );
}
