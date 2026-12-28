import { styleCopy } from './style-copy';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldTitle } from '@/components/ui/field';
import { Progress, ProgressLabel } from '@/components/ui/progress';
import { MediaUpload, DeleteMedia } from '@/components/media-upload';

type Props = {
  locale: string;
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
  locale,
  weddingId,
  designId,
  usage,
  references,
  images,
  change,
  busy,
  onBusyChange,
}: Props) {
  const copy = styleCopy(locale);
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
        {copy.private} · {images.length} / 3
      </FieldTitle>
      <FieldDescription>{copy.send}</FieldDescription>
      {library.map((id, index) => {
        const label = copy.reference.toLowerCase() + ' ' + (index + 1);
        const selected = images.includes(id);
        return (
          <div key={id} className="flex flex-wrap items-center gap-2">
            <picture>
              <img
                src={'/api/designs/' + designId + '/references/' + id}
                alt={copy.reference + ' ' + (index + 1)}
                loading="lazy"
                className="bg-muted size-14 rounded-md object-contain"
              />
            </picture>
            <Button
              variant={selected ? 'secondary' : 'outline'}
              size="sm"
              aria-label={(selected ? copy.detach : copy.select) + ' ' + label}
              disabled={busy || (!selected && images.length >= 3)}
              onClick={() => (selected ? detach(id) : add(id))}>
              {selected ? copy.detach : copy.select}
            </Button>
            <DeleteMedia
              {...scope}
              locale={locale}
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
          locale={locale}
          disabled={busy}
          onBusyChange={onBusyChange}
          label={copy.add}
          category="ai_reference"
          onUploaded={(asset) => add(asset.id)}
        />
      )}
      {weddingId && (
        <Progress value={usage * 2}>
          <ProgressLabel>
            {usage.toFixed(1)} / 50 MB {copy.used}
          </ProgressLabel>
        </Progress>
      )}
    </Field>
  );
}
