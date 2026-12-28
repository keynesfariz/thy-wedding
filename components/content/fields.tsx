'use client';
import { useId, useState, useTransition, type Ref } from 'react';
import { ImagePlusIcon, RefreshCwIcon, XIcon } from 'lucide-react';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { MediaPickerDialog } from '@/components/media-picker';
import { useStorage } from '@/components/media-storage';
import type { MediaCategory } from '@/lib/media/common';

export function TextField({
  label,
  value,
  onChange,
  multiline,
  maxLength,
  list,
  required,
  error,
  inputRef,
}: {
  label: string;
  value?: string | null;
  onChange: (text: string) => void;
  multiline?: boolean;
  maxLength?: number;
  list?: string;
  required?: boolean;
  error?: string;
  inputRef?: Ref<HTMLInputElement & HTMLTextAreaElement>;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const props = {
    id,
    value: value ?? '',
    maxLength,
    required,
    'aria-required': required || undefined,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? errorId : undefined,
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => onChange(event.target.value),
  };
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel
        htmlFor={id}
        data-required={required || undefined}
        className="data-required:after:text-destructive gap-1 data-required:after:content-['*']">
        {label}
      </FieldLabel>
      {multiline ? (
        <Textarea ref={inputRef} {...props} />
      ) : (
        <Input ref={inputRef} list={list} {...props} />
      )}
      {error && <FieldError id={errorId}>{error}</FieldError>}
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
  category: MediaCategory;
  label: string;
  onChange: (id: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const { images } = useStorage();
  const url = id
    ? (media.urls[id] ?? images.find((image) => image.id === id)?.url)
    : undefined;

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium capitalize">{label}</span>
      {id ? (
        <div className="bg-card flex flex-wrap items-center gap-3 rounded-xl border p-3">
          {url ? (
            <a
              target="_blank"
              rel="noreferrer"
              href={url}
              className="bg-muted block size-16 shrink-0 overflow-hidden rounded-lg border">
              <picture>
                <img
                  src={url}
                  alt={label}
                  className="size-full object-contain"
                />
              </picture>
            </a>
          ) : (
            <div className="bg-muted text-muted-foreground flex size-16 shrink-0 items-center justify-center rounded-lg border text-xs">
              Selected
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={'Replace ' + label}
              onClick={() => setOpen(true)}>
              <RefreshCwIcon data-icon="inline-start" />
              Replace
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={'Remove ' + label}
              onClick={() => onChange(null)}>
              <XIcon data-icon="inline-start" />
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          aria-label={'Choose or upload ' + label}
          className="h-auto min-h-16 w-full justify-start gap-3 rounded-xl border-dashed p-4 whitespace-normal"
          onClick={() => setOpen(true)}>
          <ImagePlusIcon data-icon="inline-start" />
          <span>Choose or upload {label}</span>
        </Button>
      )}
      <MediaPickerDialog
        open={open}
        onOpenChange={setOpen}
        title={'Select ' + label}
        weddingId={media.weddingId}
        category={category}
        exclude={id ? [id] : []}
        onConfirm={(selected) => {
          if (selected[0]) onChange(selected[0].id);
        }}
      />
    </div>
  );
}
