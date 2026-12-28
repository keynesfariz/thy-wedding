import type { PreviewStyle } from './frame';
import { saveManualVersion } from './save';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';

import { useMemo, useState, useEffect, useTransition } from 'react';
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
import { Swatch } from './swatch';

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
function Tokens({
  tokens,
  update,
}: {
  tokens: Record<string, string>;
  update: (token: string, value: string) => void;
}) {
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
      {slots.map((slot) => (
        <Field className="col-span-2" key={slot} orientation="horizontal">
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

type Props = {
  designId: string;
  version: {
    id: string;
    tokens: Record<string, string>;
    rawCss: string;
  } & PreviewStyle;
  structure: Parameters<typeof buildExternalPrompt>[0];
  preview: (style: PreviewStyle) => void;
  full: boolean;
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

export function Editor({ version, designId, structure, preview, full }: Props) {
  const { tokens, update, raw, paste, apply, changeCss, result, pasting } =
    useDraft(version, preview);
  const current = result?.ok ? result : version;
  return (
    <>
      <Tokens tokens={tokens} update={update} />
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
      <Save
        disabled={!result?.ok}
        full={full}
        draft={{
          designId,
          parentVersionId: version.id,
          tokens,
          googleFonts: slots.map((slot) => tokens['--tw-font-' + slot]),
          cssOverrides: raw,
          themeConfig: version.themeConfig,
        }}
      />
    </>
  );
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
    <>
      {full && (
        <p role="status">This Design has reached the 50-version limit.</p>
      )}
      <Button disabled={disabled || pending || full} onClick={save}>
        Save as New Version
      </Button>
      <p className="text-muted-foreground text-sm">
        0 AI Credits · Your previous versions stay in History.
      </p>
    </>
  );
}

function editableTokens({ tokens, googleFonts }: Props['version']) {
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

function editableCss({ rawCss, sanitizedCss }: Props['version']) {
  if (rawCss) return rawCss;
  if (!sanitizedCss) return starterCss;
  return sanitizedCss
    .replace(/\.tw-hero(?=\s*\{)/g, '#tw-hero')
    .replaceAll('var(--tw-background-color)', 'var(--tw-bg)')
    .replaceAll('var(--tw-color)', 'var(--tw-ink)')
    .replaceAll('var(--tw-font-family)', 'var(--tw-font-body)');
}

function useDraft(version: Props['version'], preview: Props['preview']) {
  const [tokens, setTokens] = useState(() => editableTokens(version));
  const [css, setCss] = useState(() => editableCss(version));
  const [external, paste] = useState<string | null>(null);
  const [edited, edit] = useState(false);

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
      preview({ ...result, themeConfig: version.themeConfig });
    }
  }, [edited, result, preview, external, version.themeConfig]);
  return {
    tokens,
    update(key: string, value: string) {
      edit(true);
      setTokens({ ...tokens, [key]: value });
    },
    raw,
    paste,
    apply: () => apply(raw),
    changeCss: pasting ? paste : apply,
    result,
    pasting,
  };
}
