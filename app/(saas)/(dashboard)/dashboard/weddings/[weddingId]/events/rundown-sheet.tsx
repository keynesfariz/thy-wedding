'use client';

import { useId } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import type { RundownItem } from '@/lib/events/schema';

export type RundownDraft = {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
  description: string;
};

export type RundownFieldErrors = Partial<
  Record<'title' | 'start_time' | 'end_time', string>
>;

export type RundownConflict = {
  message: string;
  latest: RundownItem | null;
};

export function emptyRundownDraft(): RundownDraft {
  return {
    id: crypto.randomUUID(),
    title: '',
    start_time: '',
    end_time: '',
    description: '',
  };
}

export function draftFromRundownItem(item: RundownItem): RundownDraft {
  return {
    id: item.id,
    title: item.title,
    start_time: item.start_time,
    end_time: item.end_time ?? '',
    description: item.description ?? '',
  };
}

export function draftToRundownPayload(draft: RundownDraft): RundownItem {
  const payload: RundownItem = {
    id: draft.id,
    title: draft.title.trim(),
    start_time: draft.start_time,
  };
  if (draft.end_time) payload.end_time = draft.end_time;
  const desc = draft.description.trim();
  if (desc) payload.description = desc;
  return payload;
}

export function isRundownDraftEqual(a: RundownDraft, b: RundownDraft): boolean {
  return (
    a.title === b.title &&
    a.start_time === b.start_time &&
    a.end_time === b.end_time &&
    a.description === b.description
  );
}

export function validateRundownDraft(draft: RundownDraft): RundownFieldErrors {
  const errors: RundownFieldErrors = {};
  if (!draft.title.trim()) errors.title = 'Title is required.';
  if (!draft.start_time) errors.start_time = 'Start time is required.';
  return errors;
}

function ConflictBanner({
  conflict,
  busy,
  onLoadLatest,
  onOverwrite,
}: {
  conflict: RundownConflict;
  busy: boolean;
  onLoadLatest: () => void;
  onOverwrite: () => void;
}) {
  return (
    <Alert variant="destructive">
      <AlertTitle>Activity updated elsewhere</AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <p>{conflict.message}</p>
        <div className="flex flex-wrap gap-2">
          {conflict.latest && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={onLoadLatest}>
              Load latest
            </Button>
          )}
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={busy}
            onClick={onOverwrite}>
            Overwrite with my changes
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}

function TextInputField({
  label,
  type = 'text',
  required = false,
  value,
  error,
  disabled,
  onChange,
}: {
  label: string;
  type?: 'text' | 'time';
  required?: boolean;
  value: string;
  error?: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const invalid = error ? true : undefined;
  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id} className="gap-1">
        {label}
        {required && (
          <span aria-hidden="true" className="text-destructive">
            *
          </span>
        )}
      </FieldLabel>
      <Input
        id={id}
        type={type}
        required={required}
        disabled={disabled}
        aria-invalid={invalid}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {error && <FieldError>{error}</FieldError>}
    </Field>
  );
}

function RundownFields({
  draft,
  errors,
  busy,
  onChange,
}: {
  draft: RundownDraft;
  errors: RundownFieldErrors;
  busy: boolean;
  onChange: (patch: Partial<RundownDraft>) => void;
}) {
  const descId = useId();

  return (
    <>
      <TextInputField
        label="Title"
        required
        value={draft.title}
        error={errors.title}
        disabled={busy}
        onChange={(title) => onChange({ title })}
      />

      <div className="grid grid-cols-2 gap-3">
        <TextInputField
          label="Start time"
          type="time"
          required
          value={draft.start_time}
          error={errors.start_time}
          disabled={busy}
          onChange={(start_time) => onChange({ start_time })}
        />

        <TextInputField
          label="End time"
          type="time"
          value={draft.end_time}
          error={errors.end_time}
          disabled={busy}
          onChange={(end_time) => onChange({ end_time })}
        />
      </div>

      <Field>
        <FieldLabel htmlFor={descId}>Description</FieldLabel>
        <Textarea
          id={descId}
          rows={3}
          disabled={busy}
          value={draft.description}
          onChange={(e) => onChange({ description: e.target.value })}
        />
      </Field>
    </>
  );
}

export function RundownItemSheet({
  open,
  isEditing,
  eventTitle,
  draft,
  errors,
  errorBanner,
  conflict,
  busy,
  onOpenChange,
  onChange,
  onSubmit,
  onRequestRemove,
  onLoadLatest,
  onOverwrite,
}: {
  open: boolean;
  isEditing: boolean;
  eventTitle: string;
  draft: RundownDraft;
  errors: RundownFieldErrors;
  errorBanner: string;
  conflict: RundownConflict | null;
  busy: boolean;
  onOpenChange: (next: boolean) => void;
  onChange: (patch: Partial<RundownDraft>) => void;
  onSubmit: () => void;
  onRequestRemove: () => void;
  onLoadLatest: () => void;
  onOverwrite: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="data-[side=right]:w-full motion-reduce:transition-none">
        <SheetHeader>
          <SheetTitle>
            {isEditing ? 'Edit rundown item' : 'Add rundown item'}
          </SheetTitle>
          <SheetDescription>{eventTitle} only</SheetDescription>
        </SheetHeader>
        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}>
          <FieldGroup className="gap-4 overflow-y-auto px-4 pb-4">
            {conflict && (
              <ConflictBanner
                conflict={conflict}
                busy={busy}
                onLoadLatest={onLoadLatest}
                onOverwrite={onOverwrite}
              />
            )}
            {errorBanner && (
              <Alert variant="destructive">
                <AlertDescription>{errorBanner}</AlertDescription>
              </Alert>
            )}
            <RundownFields
              draft={draft}
              errors={errors}
              busy={busy}
              onChange={onChange}
            />
          </FieldGroup>
          <SheetFooter>
            <Button type="submit" disabled={busy}>
              Save changes
            </Button>
            {isEditing && (
              <Button
                type="button"
                variant="destructive"
                disabled={busy}
                onClick={onRequestRemove}>
                Remove item
              </Button>
            )}
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

export function RundownDiscardAlert({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
          <AlertDialogDescription>
            Your edits to this activity have not been saved.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            Discard changes
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function RundownRemoveAlert({
  open,
  title,
  busy,
  error,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  title: string;
  busy: boolean;
  error: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {title}?</AlertDialogTitle>
          <AlertDialogDescription>
            This removes the activity from this event&apos;s rundown.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={busy}
            onClick={onConfirm}>
            Confirm remove
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
