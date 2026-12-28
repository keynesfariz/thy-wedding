import { useState } from 'react';
import Link from 'next/link';
import { ImagePlus, Palette as PaletteIcon } from 'lucide-react';
import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle';
import {
  Field,
  FieldLabel,
  FieldTitle,
  FieldDescription,
} from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { Progress, ProgressLabel } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Toggle as SwitchField } from '@/components/content/fields';
import { MediaUpload, DeleteMedia } from '@/components/media-upload';
import { vibePresets } from '@/lib/designs/generation';
import { Swatch } from './swatch';
import type { useGeneration } from './generate';

type Reference = { id: string; url: string };

type ComposerState = {
  prompt: string;
  vibes: string[];
  palette: string[];
  images: Reference[];
  referencesOpen: boolean;
  setPrompt: (value: string) => void;
  setVibes: (value: string[]) => void;
  setPalette: (value: string[]) => void;
  setImages: (value: Reference[]) => void;
  setReferencesOpen: (open: boolean) => void;
};

export function useComposerState(): ComposerState {
  const [prompt, setPrompt] = useState('');
  const [vibes, setVibes] = useState<string[]>([]);
  const [palette, setPalette] = useState<string[]>([]);
  const [images, setImages] = useState<Reference[]>([]);
  const [referencesOpen, setReferencesOpen] = useState(false);
  return {
    prompt,
    vibes,
    palette,
    images,
    referencesOpen,
    setPrompt,
    setVibes,
    setPalette,
    setImages,
    setReferencesOpen,
  };
}

type Props = {
  weddingId: string | null;
  parent: string;
  usage: number;
  credits: number | null;
  full: boolean;
  generation: ReturnType<typeof useGeneration>;
  state?: ComposerState;
  onOpenPalette?: () => void;
};

const samples = ['#545f43', '#faf7f1', '#292820', '#d9d4c7'];

export function Palette({
  value,
  change,
}: {
  value: string[];
  change: (value: string[]) => void;
}) {
  const add = () => change([...value, samples[value.length]]);
  return (
    <Field>
      <SwitchField
        label="AI decides"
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

function References({
  weddingId,
  usage,
  images,
  change,
}: Pick<Props, 'weddingId' | 'usage'> & {
  images: Reference[];
  change: (images: Reference[]) => void;
}) {
  if (!weddingId) return null;
  return (
    <Field className="rounded-lg border p-3">
      <FieldTitle>Private references · {images.length} / 3</FieldTitle>
      {images.map((image, i) => (
        <div className="flex items-center gap-3" key={image.id}>
          <picture>
            <img
              src={image.url}
              alt={'Reference ' + (i + 1)}
              className="size-14 object-cover"
            />
          </picture>
          <DeleteMedia
            weddingId={weddingId}
            id={image.id}
            label={'reference ' + (i + 1)}
            onDeleted={() =>
              change(images.filter((item) => item.id !== image.id))
            }
          />
        </div>
      ))}
      {images.length < 3 && (
        <MediaUpload
          label="Add reference"
          weddingId={weddingId}
          category="ai_reference"
          onUploaded={(asset) => change([...images, asset])}
        />
      )}
      <Progress value={usage * 2}>
        <ProgressLabel>{usage.toFixed(1)} / 50 MB used</ProgressLabel>
      </Progress>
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
        Customize, Save version, Advanced CSS, Copy Prompt for External AI,
        Version Rollback and free Remixes remain unlimited without AI Credits.
      </AlertDescription>
    </Alert>
  );
}

function QuickAccess({
  weddingId,
  state,
  onOpenPalette,
}: {
  weddingId: string | null;
  state: ComposerState;
  onOpenPalette?: () => void;
}) {
  const refCount = state.images.length ? ` (${state.images.length}/3)` : '';
  const paletteCount = state.palette.length ? ` (${state.palette.length})` : '';
  return (
    <div className="flex flex-wrap items-center gap-2">
      {weddingId && (
        <Button
          size="sm"
          variant="outline"
          aria-expanded={state.referencesOpen}
          onClick={() => state.setReferencesOpen(!state.referencesOpen)}>
          <ImagePlus data-icon="inline-start" />
          References{refCount}
        </Button>
      )}
      <Button
        size="sm"
        variant="outline"
        onClick={onOpenPalette}
        disabled={!onOpenPalette}>
        <PaletteIcon data-icon="inline-start" />
        Palette{paletteCount}
      </Button>
    </div>
  );
}

const generationCopy = {
  studio: {
    cost: '0 AI Credits per generation (Studio)',
    submit: 'Generate (0 AI Credits)',
  },
  wedding: {
    cost: '1 AI Credit per generation',
    submit: 'Generate (1 AI Credit)',
  },
} as const;

function GenerateAction({
  weddingId,
  credits,
  full,
  generation,
  onSubmit,
}: Pick<Props, 'weddingId' | 'credits' | 'full' | 'generation'> & {
  onSubmit: () => void;
}) {
  const copy =
    credits === null ? generationCopy.studio : generationCopy.wedding;
  const depleted = credits === 0;
  return (
    <>
      {weddingId && depleted && !generation.busy && (
        <TopUp weddingId={weddingId} />
      )}
      {full && <p>This Design has reached the 50-version limit.</p>}
      <div className="flex flex-col gap-1.5">
        <p className="text-muted-foreground text-xs">{copy.cost}</p>
        <Button
          data-agent-confirm="Sends prompt and references to Gemini to generate a new Design Version"
          disabled={generation.busy || full || depleted}
          onClick={onSubmit}>
          {copy.submit}
        </Button>
      </div>
      <p role="status" className="text-sm">
        {generation.message}
      </p>
    </>
  );
}

export function Composer({
  parent,
  weddingId,
  usage,
  credits,
  full,
  generation,
  state: externalState,
  onOpenPalette,
}: Props) {
  const internalState = useComposerState();
  const state = externalState ?? internalState;
  const submit = () =>
    generation.generate({
      parentVersionId: parent,
      prompt: state.prompt,
      palette: state.palette,
      vibes: state.vibes,
      referenceIds: state.images.map((image) => image.id),
    });
  return (
    <section aria-label="AI Prompt" className="flex flex-col gap-4">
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
      <QuickAccess
        weddingId={weddingId}
        state={state}
        onOpenPalette={onOpenPalette}
      />
      {weddingId && state.referencesOpen && (
        <References
          weddingId={weddingId}
          usage={usage}
          images={state.images}
          change={state.setImages}
        />
      )}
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
      <GenerateAction
        weddingId={weddingId}
        credits={credits}
        full={full}
        generation={generation}
        onSubmit={submit}
      />
    </section>
  );
}
