import { useState } from 'react';
import Link from 'next/link';
import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle';
import {
  Field,
  FieldLabel,
  FieldTitle,
  FieldDescription,
} from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Toggle as SwitchField } from '@/components/content/fields';
import { vibePresets } from '@/lib/designs/generation';
import { References } from './references';
import { Swatch } from './swatch';
import type { GenerationBrief, useGeneration } from './generate';

type ComposerState = {
  prompt: string;
  vibes: string[];
  palette: string[];
  images: string[];
  referenceNumbers: number[];
  mediaBusy: boolean;
  setMediaBusy: (busy: boolean) => void;
  setPrompt: (value: string) => void;
  setVibes: (value: string[]) => void;
  setPalette: (value: string[]) => void;
  setImages: React.Dispatch<React.SetStateAction<string[]>>;
};

export function useComposerState(references: string[]): ComposerState {
  const [prompt, setPrompt] = useState('');
  const [vibes, setVibes] = useState<string[]>([]);
  const [palette, setPalette] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [previous, remember] = useState(references);
  if (previous !== references) {
    remember(references);
    // Keep freshly uploaded selections until their first server refresh arrives.
    setImages((selected) =>
      selected.filter(
        (id) => !previous.includes(id) || references.includes(id),
      ),
    );
  }
  const library = [...new Set([...references, ...images])];
  return {
    referenceNumbers: images.map((id) => library.indexOf(id) + 1),
    prompt,
    vibes,
    palette,
    images,
    mediaBusy,
    setMediaBusy,
    setPrompt,
    setVibes,
    setPalette,
    setImages,
  };
}

type Props = {
  locale?: string;
  designId: string;
  references: string[];
  weddingId: string | null;
  parent: string;
  preview?: GenerationBrief['preview'];
  usage: number;
  credits: number | null;
  full: boolean;
  generation: Pick<
    ReturnType<typeof useGeneration>,
    'message' | 'busy' | 'generate'
  >;
  blocked?: boolean;
  state: ComposerState;
};

const samples = ['#545f43', '#faf7f1', '#292820', '#d9d4c7'];

function Palette({
  value,
  change,
}: {
  value: string[];
  change: (value: string[]) => void;
}) {
  const add = () => change([...value, samples[value.length]]);
  return (
    <Field>
      <FieldTitle>Generation palette</FieldTitle>
      <SwitchField
        label="Let AI decide"
        checked={!value.length}
        onChange={(auto) => (auto ? change([]) : add())}
      />
      {!!value.length && (
        <>
          <div className="grid grid-cols-2 gap-3">
            {value.map((color, index) => (
              <Swatch
                key={samples[index]}
                label={'Color ' + (index + 1)}
                value={color}
                change={(next) => change(value.with(index, next.slice(0, 7)))}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-1">
            {value.length < 4 && (
              <Button size="sm" variant="outline" onClick={add}>
                Add color
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => change(value.slice(0, -1))}>
              Remove color
            </Button>
          </div>
        </>
      )}
    </Field>
  );
}

function TopUp({ weddingId }: { weddingId: string }) {
  return (
    <Alert>
      <AlertTitle>
        <Link href={'/dashboard/weddings/' + weddingId + '/billing'}>
          Top Up AI Credits
        </Link>
      </AlertTitle>
      <AlertDescription>
        Customize, Save Version, Advanced CSS, Copy Prompt for External AI,
        Version Rollback and free Remixes remain unlimited without AI Credits.
      </AlertDescription>
    </Alert>
  );
}

function GenerateAction({
  weddingId,
  credits,
  full,
  generation,
  onSubmit,
  mediaBusy,
}: Pick<Props, 'weddingId' | 'credits' | 'full' | 'generation'> & {
  onSubmit: () => void;
  mediaBusy: boolean;
}) {
  const cost =
    credits === null
      ? '0 AI Credits per generation (Studio)'
      : '1 AI Credit per generation';
  const depleted = credits === 0;
  return (
    <div className="flex flex-col gap-2">
      {weddingId && depleted && !generation.busy && (
        <TopUp weddingId={weddingId} />
      )}
      {full && <p>This Design has reached the 50-version limit.</p>}
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs">{cost}</p>
        <Button
          data-agent-confirm="Sends prompt and references to Gemini to generate a new Design Version"
          disabled={generation.busy || full || depleted || mediaBusy}
          onClick={onSubmit}>
          Generate Design
        </Button>
      </div>
    </div>
  );
}

export function Composer({
  locale = 'en',
  designId,
  references,
  parent,
  preview,
  weddingId,
  usage,
  credits,
  full,
  generation,
  blocked = false,
  state,
}: Props) {
  const submit = () =>
    generation.generate({
      parentVersionId: parent,
      preview,
      prompt: state.prompt,
      palette: state.palette,
      vibes: state.vibes,
      referenceIds: state.images,
    });
  return (
    <section aria-label="AI Prompt" className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-6">
        <Field>
          <FieldLabel htmlFor="prompt">Creative prompt</FieldLabel>
          <Textarea
            id="prompt"
            maxLength={500}
            value={state.prompt}
            onChange={(e) => state.setPrompt(e.target.value)}
            placeholder="Soft morning light, olive branches and ivory paper…"
          />
          <FieldDescription>
            {state.prompt.length} / 500 · Leave out names and private details.
          </FieldDescription>
        </Field>
        <References
          locale={locale}
          designId={designId}
          references={references}
          busy={generation.busy || state.mediaBusy}
          onBusyChange={state.setMediaBusy}
          weddingId={weddingId}
          usage={usage}
          images={state.images}
          change={state.setImages}
        />
        <Palette value={state.palette} change={state.setPalette} />
        <Field>
          <FieldTitle>Vibes</FieldTitle>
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
                className="hover:bg-muted focus-visible:ring-ring data-pressed:bg-primary data-pressed:text-primary-foreground h-9 rounded-full border px-3 text-sm capitalize focus-visible:ring-2">
                {vibe}
              </Toggle>
            ))}
          </ToggleGroup>
        </Field>
      </div>
      <footer className="bg-background sticky bottom-0 border-t px-6 py-3">
        <GenerateAction
          weddingId={weddingId}
          credits={credits}
          full={full}
          generation={generation}
          onSubmit={submit}
          mediaBusy={state.mediaBusy || blocked}
        />
      </footer>
    </section>
  );
}
