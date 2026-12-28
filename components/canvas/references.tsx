import { useState } from 'react';
import { styleCopy } from './style-copy';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldTitle } from '@/components/ui/field';
import { Progress, ProgressLabel } from '@/components/ui/progress';
import {
  MediaUpload,
  mediaCopy,
  mediaFeedback,
  mediaScope,
  type MediaControl,
} from '@/components/media-upload';
import { deleteMedia } from '@/lib/media/client';

function DeleteReference(
  props: MediaControl & {
    id: string;
    label: string;
    onDeleted?: () => void;
  },
) {
  const { id, label, onDeleted, disabled } = props;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const copy = mediaCopy[props.locale === 'id' ? 'id' : 'en'];
  const prompt = copy.confirm + label + copy.warning;
  return (
    <>
      <Button
        disabled={disabled || busy}
        variant="destructive"
        data-agent-confirm={prompt}
        size="sm"
        type="button"
        className="h-auto min-h-9 max-w-full whitespace-normal"
        onClick={async () => {
          if (!confirm(prompt)) return;
          setBusy(true);
          props.onBusyChange?.(true);
          try {
            await deleteMedia(mediaScope(props), id, []);
            onDeleted?.();
          } catch (err) {
            setError(mediaFeedback(props.locale, err, false));
            setBusy(false);
            window.dispatchEvent(new Event('media-change'));
          } finally {
            props.onBusyChange?.(false);
          }
        }}>
        {copy.remove}
        {label}
      </Button>
      {error && <span role="alert">{error}</span>}
    </>
  );
}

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
            <DeleteReference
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
