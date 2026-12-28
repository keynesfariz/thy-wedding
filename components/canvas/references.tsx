import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldTitle } from '@/components/ui/field';
import { Progress, ProgressLabel } from '@/components/ui/progress';
import { MediaUpload, DeleteMedia } from '@/components/media-upload';

type Props = {
  weddingId: string | null;
  designId: string;
  references: string[];
  usage: number;
  images: string[];
  change: React.Dispatch<React.SetStateAction<string[]>>;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
};

export function References({
  weddingId,
  designId,
  usage,
  references,
  images,
  change,
  busy,
  onBusyChange,
}: Props) {
  const scope = weddingId ? { weddingId } : { studioDesignId: designId };
  const add = (id: string) =>
    change((current) =>
      current.length >= 3 || current.includes(id) ? current : [...current, id],
    );
  const detach = (id: string) =>
    change((current) => current.filter((item) => item !== id));
  const library = [...new Set([...references, ...images])];
  return (
    <Field className="rounded-lg border p-3">
      <FieldTitle aria-live="polite">
        Private references · {images.length} / 3
      </FieldTitle>
      <FieldDescription>
        Send up to three images to Gemini for this design. Detach to keep a file
        for later.
      </FieldDescription>
      {library.map((id, index) => {
        const label = 'reference ' + (index + 1);
        const selected = images.includes(id);
        return (
          <div key={id} className="flex flex-wrap items-center gap-2">
            <picture>
              <img
                src={'/api/designs/' + designId + '/references/' + id}
                alt={'Reference ' + (index + 1)}
                loading="lazy"
                className="bg-muted size-14 rounded-md object-contain"
              />
            </picture>
            <Button
              variant={selected ? 'secondary' : 'outline'}
              size="sm"
              aria-label={(selected ? 'Detach ' : 'Select ') + label}
              disabled={busy || (!selected && images.length >= 3)}
              onClick={() => (selected ? detach(id) : add(id))}>
              {selected ? 'Detach' : 'Select'}
            </Button>
            <DeleteMedia
              {...scope}
              disabled={busy}
              onBusyChange={onBusyChange}
              id={id}
              label={label}
              onDeleted={() => detach(id)}
            />
          </div>
        );
      })}
      {images.length < 3 && (
        <MediaUpload
          {...scope}
          disabled={busy}
          onBusyChange={onBusyChange}
          label="Add reference"
          category="ai_reference"
          onUploaded={(asset) => add(asset.id)}
        />
      )}
      {weddingId && (
        <Progress value={usage * 2}>
          <ProgressLabel>{usage.toFixed(1)} / 50 MB used</ProgressLabel>
        </Progress>
      )}
    </Field>
  );
}
