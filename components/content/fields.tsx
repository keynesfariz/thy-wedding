'use client';
import { useId, useState, useTransition } from 'react';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { MediaUpload } from '@/components/media-upload';

export function TextField({
  label,
  value,
  onChange,
  multiline,
  maxLength,
  list,
}: {
  label: string;
  value?: string | null;
  onChange: (text: string) => void;
  multiline?: boolean;
  maxLength?: number;
  list?: string;
}) {
  const id = useId();
  const props = {
    id,
    value: value ?? '',
    maxLength,
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => onChange(event.target.value),
  };
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {multiline ? <Textarea {...props} /> : <Input list={list} {...props} />}
    </Field>
  );
}
export function Toggle({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <Field data-disabled={disabled || undefined} orientation="horizontal">
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      />
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
    </Field>
  );
}
export function Save({
  label,
  submit,
}: {
  label: string;
  submit: () => Promise<string | null>;
}) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState('');
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        type="button"
        disabled={pending}
        className="h-auto min-h-10 max-w-full whitespace-normal"
        onClick={() =>
          start(async () => {
            setMessage('');
            try {
              setMessage((await submit()) ?? label + ' saved');
            } catch {
              setMessage(
                'Something went wrong. Refresh to check your changes.',
              );
            }
          })
        }>
        {pending ? 'Saving…' : 'Save ' + label}
      </Button>
      <span role="status">{message}</span>
    </div>
  );
}

export type Media = { weddingId: string; urls: Record<string, string> };
export function Photo({
  media,
  id,
  category,
  label,
  onChange,
}: {
  media: Media;
  id?: string | null;
  category: React.ComponentProps<typeof MediaUpload>['category'];
  label: string;
  onChange: (id: string | null) => void;
}) {
  const url = id && media.urls[id];
  return (
    <div className="flex flex-col gap-2">
      {url && (
        <a target="_blank" rel="noreferrer" href={url} className="underline">
          View {label}
        </a>
      )}
      <MediaUpload
        category={category}
        label={'Upload ' + label}
        weddingId={media.weddingId}
        onUploaded={
          category === 'logo' ? undefined : (asset) => onChange(asset.id)
        }
        onPick={(asset) => onChange(asset.id)}
        exclude={id ? [id] : []}
      />
      {id && (
        <Button
          type="button"
          variant="outline"
          className="h-auto min-h-10 whitespace-normal"
          onClick={() => onChange(null)}>
          Detach {label}
        </Button>
      )}
    </div>
  );
}
