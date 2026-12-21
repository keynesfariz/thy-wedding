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
import { Progress, ProgressLabel } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Toggle as SwitchField } from '@/components/content/fields';
import { MediaUpload, DeleteMedia } from '@/components/media-upload';
import { vibePresets } from '@/lib/designs/generation';
import { Swatch } from './swatch';
import type { useGeneration } from './generate';

type Props = {
  weddingId: string | null;
  parent: string;
  usage: number;
  credits: number | null;
  full: boolean;
  generation: ReturnType<typeof useGeneration>;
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
type Reference = { id: string; url: string };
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
    <Field>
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
        Customize, Advanced CSS, Copy Prompt for External AI, Version Rollback
        and free Remixes remain unlimited without AI Credits.
      </AlertDescription>
    </Alert>
  );
}

export function Composer({
  parent,
  weddingId,
  usage,
  credits,
  full,
  generation,
}: Props) {
  const [prompt, setPrompt] = useState('');
  const [vibes, setVibes] = useState<string[]>([]);
  const [palette, setPalette] = useState<string[]>([]);
  const [images, setImages] = useState<Reference[]>([]);
  const submit = () =>
    generation.generate({
      parentVersionId: parent,
      prompt,
      palette,
      vibes,
      referenceIds: images.map((image) => image.id),
    });
  return (
    <>
      <Field>
        <FieldTitle>Vibes</FieldTitle>
        <ToggleGroup
          multiple
          aria-label="Vibes"
          value={vibes}
          onValueChange={setVibes}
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
      <Field>
        <FieldLabel htmlFor="prompt">Creative prompt</FieldLabel>
        <Textarea
          id="prompt"
          maxLength={500}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Soft morning light, olive branches and ivory paper…"
        />
        <FieldDescription>
          {prompt.length} / 500 · Leave out names and private details.
        </FieldDescription>
      </Field>
      <Field>
        <FieldTitle>Color palette</FieldTitle>
        <Palette value={palette} change={setPalette} />
      </Field>
      <References
        weddingId={weddingId}
        usage={usage}
        images={images}
        change={setImages}
      />
      {weddingId && credits === 0 && !generation.busy && (
        <TopUp weddingId={weddingId} />
      )}
      {full && <p>This Design has reached the 50-version limit.</p>}
      <Button
        data-agent-confirm="Sends prompt and references to Gemini to generate a new Design Version"
        disabled={generation.busy || full || credits === 0}
        onClick={submit}>
        {credits === null ? 'Generate (Studio)' : 'Generate (1 AI Credit)'}
      </Button>
      <p role="status" className="text-sm">
        {generation.message}
      </p>
    </>
  );
}
