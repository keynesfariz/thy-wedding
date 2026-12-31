'use client';
import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeftIcon,
  ImageIcon,
  ImagePlusIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription } from '@/components/ui/empty';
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
import { IntegratedPortraitAvatar } from './integrated-portrait-avatar';
import { MediaPickerPanel } from '@/components/media-picker';
import { useStorage } from '@/components/media-storage';
import { prunePortraits, useMediaDraft } from '@/components/media-upload';
import { ReorderList } from '@/components/reorder-list';
import type { CollectionResult } from '@/lib/content/collection-actions';
import type { MediaCategory } from '@/lib/media/common';
import type { Media } from './fields';

type CollectionEntry = {
  id: string;
  photo_media_id?: string | null;
};

export type CollectionFieldConfig<T extends CollectionEntry> = {
  name: keyof T & string;
  label: string;
  required?: boolean;
  multiline?: boolean;
  placeholder?: string;
};

export type CollectionListProps<T> = {
  items: T[];
  photoUrl: (item: T) => string | undefined;
  onChange: (items: T[]) => void;
  onEdit: (item: T, trigger: HTMLElement) => void;
  onRemove: (item: T) => void;
};

type CollectionEditorProps<T extends CollectionEntry> = {
  renderHeader?: (add: React.ReactNode) => React.ReactNode;
  List?: React.ComponentType<CollectionListProps<T>>;

  title: string;
  listTitle: string;
  noun: string;
  emptyText: string;
  media: Media;
  category: MediaCategory;
  initial: T[];
  fields: readonly CollectionFieldConfig<T>[];
  createEmpty: () => T;
  getTitle: (item: T) => string;
  getSecondary: (item: T) => string;
  onSaveItem: (
    weddingId: string,
    item: T,
    expected: T | null,
  ) => Promise<CollectionResult<T>>;
  onDeleteItem: (
    weddingId: string,
    itemId: string,
    expected: T,
  ) => Promise<CollectionResult<T>>;
  onReorderItems: (
    weddingId: string,
    ids: string[],
  ) => Promise<CollectionResult<T>>;
};

function resolvePhotoUrl(
  photoId: string | null | undefined,
  urls: Record<string, string>,
  images: { id: string; url: string }[],
) {
  if (!photoId) return undefined;
  return urls[photoId] ?? images.find((img) => img.id === photoId)?.url;
}

function isDraftEqual<T extends CollectionEntry>(
  a: T,
  b: T,
  fields: readonly CollectionFieldConfig<T>[],
) {
  if ((a.photo_media_id ?? null) !== (b.photo_media_id ?? null)) return false;
  return fields.every(
    (field) => String(a[field.name] ?? '') === String(b[field.name] ?? ''),
  );
}

function validateDraft<T extends CollectionEntry>(
  draft: T,
  fields: readonly CollectionFieldConfig<T>[],
) {
  const errors: Record<string, string> = {};
  for (const field of fields) {
    if (field.required && !String(draft[field.name] ?? '').trim()) {
      errors[field.name] = `${field.label} is required.`;
    }
  }
  return errors;
}

function SummaryRow({
  title,
  secondary,
  photoUrl,
  onEdit,
  onRemove,
}: {
  title: string;
  secondary: string;
  photoUrl?: string;
  onEdit: (trigger: HTMLElement) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {photoUrl ? (
          <picture className="bg-muted block size-12 shrink-0 overflow-hidden rounded-lg border">
            <img
              src={photoUrl}
              alt=""
              loading="lazy"
              className="size-full object-cover"
            />
          </picture>
        ) : (
          <div
            aria-hidden="true"
            className="bg-muted text-muted-foreground flex size-12 shrink-0 items-center justify-center rounded-lg border">
            <ImageIcon className="size-5" />
          </div>
        )}
        {secondary && (
          <span className="text-muted-foreground min-w-0 flex-1 truncate text-sm">
            {secondary}
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`Edit ${title}`}
          onClick={(event) => onEdit(event.currentTarget)}>
          <PencilIcon data-icon="inline-start" />
          Edit
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Remove ${title}`}
          onClick={onRemove}>
          <Trash2Icon data-icon="inline-start" />
          Remove
        </Button>
      </div>
    </div>
  );
}

function SheetPhotoField({
  label,
  photoId,
  photoUrl,
  triggerRef,
  onOpenPicker,
  onRemove,
}: {
  label: string;
  photoId?: string | null;
  photoUrl?: string;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  onOpenPicker: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium capitalize">{label}</span>
      {photoId ? (
        <div className="bg-card flex flex-wrap items-center gap-3 rounded-xl border p-3">
          {photoUrl ? (
            <picture className="bg-muted block size-16 shrink-0 overflow-hidden rounded-lg border">
              <img
                src={photoUrl}
                alt={label}
                className="size-full object-contain"
              />
            </picture>
          ) : (
            <div className="bg-muted text-muted-foreground flex size-16 shrink-0 items-center justify-center rounded-lg border text-xs">
              Selected
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              ref={triggerRef}
              type="button"
              variant="outline"
              size="sm"
              aria-label={`Replace ${label}`}
              onClick={onOpenPicker}>
              <RefreshCwIcon data-icon="inline-start" />
              Replace
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`Remove ${label}`}
              onClick={onRemove}>
              <XIcon data-icon="inline-start" />
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <Button
          ref={triggerRef}
          type="button"
          variant="outline"
          aria-label={`Choose ${label}`}
          className="h-auto min-h-16 w-full justify-start gap-3 rounded-xl border-dashed p-4 whitespace-normal"
          onClick={onOpenPicker}>
          <ImagePlusIcon data-icon="inline-start" />
          <span>Choose or upload {label}</span>
        </Button>
      )}
    </div>
  );
}

function ConflictAlert<T extends CollectionEntry>({
  message,
  latest,
  submitting,
  onLoadLatest,
  onOverwrite,
}: {
  message: string;
  latest: T | null;
  submitting: boolean;
  onLoadLatest: () => void;
  onOverwrite: () => void;
}) {
  return (
    <Alert variant="destructive">
      <AlertTitle>Entry updated elsewhere</AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <p>{message}</p>
        <div className="flex flex-wrap gap-2">
          {latest && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submitting}
              onClick={onLoadLatest}>
              Load latest
            </Button>
          )}
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={submitting}
            onClick={onOverwrite}>
            Overwrite with my changes
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}

function DiscardAlert({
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
            Your edits to this entry have not been saved.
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

function RemoveAlert({
  title,
  busy,
  error,
  open,
  onOpenChange,
  onConfirm,
}: {
  title: string;
  busy: boolean;
  error: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {title}?</AlertDialogTitle>
          <AlertDialogDescription>
            This removes the entry from your wedding. Any saved photo remains in
            your Media Library.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={busy}
            data-agent-confirm={`Removes ${title} from this wedding.`}
            onClick={onConfirm}>
            {busy ? 'Removing…' : 'Remove'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function DraftFields<T extends CollectionEntry>({
  fields,
  draft,
  errors,
  idPrefix,
  inputRefs,
  onFieldChange,
}: {
  fields: readonly CollectionFieldConfig<T>[];
  draft: T;
  errors: Record<string, string>;
  idPrefix: string;
  inputRefs: React.RefObject<
    Record<string, HTMLInputElement | HTMLTextAreaElement | null>
  >;
  onFieldChange: (name: keyof T & string, value: string) => void;
}) {
  return (
    <FieldGroup className="gap-4">
      {fields.map((field) => {
        const inputId = `${idPrefix}-${field.name}`;
        const errorId = `${inputId}-error`;
        const error = errors[field.name];
        const value = String(draft[field.name] ?? '');
        const sharedProps = {
          id: inputId,
          value,
          required: field.required,
          'aria-required': field.required || undefined,
          'aria-invalid': Boolean(error) || undefined,
          'aria-describedby': error ? errorId : undefined,
          placeholder: field.placeholder,
          onChange: (
            event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
          ) => onFieldChange(field.name, event.target.value),
        };
        return (
          <Field key={field.name} data-invalid={Boolean(error) || undefined}>
            <FieldLabel htmlFor={inputId}>
              <span>{field.label}</span>
              {field.required && (
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              )}
            </FieldLabel>
            {field.multiline ? (
              <Textarea
                ref={(el) => {
                  inputRefs.current[field.name] = el;
                }}
                {...sharedProps}
              />
            ) : (
              <Input
                ref={(el) => {
                  inputRefs.current[field.name] = el;
                }}
                {...sharedProps}
              />
            )}
            {error && <FieldError id={errorId}>{error}</FieldError>}
          </Field>
        );
      })}
    </FieldGroup>
  );
}

type SheetSession<T extends CollectionEntry> = {
  mode: 'create' | 'edit';
  initial: T;
  expected: T | null;
};

function CollectionSheetForm<T extends CollectionEntry>({
  fields,
  draft,
  errors,
  idPrefix,
  inputRefs,
  photo,
  conflict,
  serverError,
  submitting,
  onFieldChange,
  onLoadLatest,
  onOverwrite,
  onCancel,
  onSubmit,
}: {
  fields: readonly CollectionFieldConfig<T>[];
  draft: T;
  errors: Record<string, string>;
  idPrefix: string;
  inputRefs: React.RefObject<
    Record<string, HTMLInputElement | HTMLTextAreaElement | null>
  >;
  photo: React.ReactNode;
  conflict: { message: string; latest: T | null } | null;
  serverError: string;
  submitting: boolean;
  onFieldChange: (name: keyof T & string, value: string) => void;
  onLoadLatest: () => void;
  onOverwrite: () => void;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-4">
        <p className="text-muted-foreground text-xs">
          Fields marked with{' '}
          <span aria-hidden="true" className="text-destructive">
            *
          </span>{' '}
          are required.
        </p>

        {conflict && (
          <ConflictAlert
            message={conflict.message}
            latest={conflict.latest}
            submitting={submitting}
            onLoadLatest={onLoadLatest}
            onOverwrite={onOverwrite}
          />
        )}

        {serverError && (
          <Alert variant="destructive">
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        )}

        <form
          id={idPrefix}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}>
          <DraftFields
            fields={fields}
            draft={draft}
            errors={errors}
            idPrefix={idPrefix}
            inputRefs={inputRefs}
            onFieldChange={onFieldChange}
          />
        </form>
        {photo}
      </div>

      <SheetFooter className="bg-popover shrink-0 flex-row justify-end gap-2 border-t px-6 py-4">
        <Button
          type="button"
          variant="outline"
          disabled={submitting}
          onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" form={idPrefix} disabled={submitting}>
          {submitting ? 'Saving…' : 'Save changes'}
        </Button>
      </SheetFooter>
    </>
  );
}

function CollectionSheet<T extends CollectionEntry>({
  session,
  noun,
  media,
  category,
  fields,
  onSaveItem,
  onSaved,
  onSyncItems,
  onClose,
}: {
  session: SheetSession<T>;
  noun: string;
  media: Media;
  category: MediaCategory;
  fields: readonly CollectionFieldConfig<T>[];
  onSaveItem: (
    weddingId: string,
    item: T,
    expected: T | null,
  ) => Promise<CollectionResult<T>>;
  onSaved: (items: T[], message: string) => void;
  onSyncItems: (items: T[]) => void;
  onClose: () => void;
}) {
  const idPrefix = useId();
  const { images } = useStorage();
  const [draft, setDraft] = useState<T>(session.initial);
  const [expected, setExpected] = useState<T | null>(session.expected);
  const [baseline, setBaseline] = useState<T>(session.initial);
  const [view, setView] = useState<'form' | 'picker'>('form');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [conflict, setConflict] = useState<{
    message: string;
    latest: T | null;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);

  const submittingRef = useRef(false);
  const photoButtonRef = useRef<HTMLButtonElement | null>(null);
  const inputRefs = useRef<
    Record<string, HTMLInputElement | HTMLTextAreaElement | null>
  >({});

  const photoLabel = `${noun} photo`;
  const dirty = useMemo(
    () => !isDraftEqual(draft, baseline, fields),
    [draft, baseline, fields],
  );
  const photoUrl = resolvePhotoUrl(draft.photo_media_id, media.urls, images);

  const returnFromPicker = useCallback(() => {
    setView('form');
    requestAnimationFrame(() => photoButtonRef.current?.focus());
  }, []);

  function requestClose() {
    if (submittingRef.current) return;
    if (dirty) {
      setDiscardOpen(true);
      return;
    }
    onClose();
  }

  function handleFieldChange(name: keyof T & string, value: string) {
    setDraft((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  }

  async function submitWithExpected(expectedSnapshot: T | null) {
    if (submittingRef.current) return;
    const nextErrors = validateDraft(draft, fields);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const firstInvalid = fields.find((f) => nextErrors[f.name]);
      if (firstInvalid) inputRefs.current[firstInvalid.name]?.focus();
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setServerError('');
    setConflict(null);
    try {
      const result = await onSaveItem(media.weddingId, draft, expectedSnapshot);
      if (result.ok) {
        onSaved(
          result.items,
          `${noun.charAt(0).toUpperCase() + noun.slice(1)} saved`,
        );
        return;
      }
      if (result.code === 'conflict') {
        if (result.items) onSyncItems(result.items);
        setConflict({ message: result.message, latest: result.latest ?? null });
        return;
      }
      setServerError(result.message);
    } catch {
      setServerError(
        'Something went wrong while saving. Your draft is still here.',
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  function handleLoadLatest() {
    if (!conflict?.latest) return;
    setDraft(conflict.latest);
    setBaseline(conflict.latest);
    setExpected(conflict.latest);
    setConflict(null);
    setServerError('');
    setErrors({});
  }

  const action = session.mode === 'create' ? 'Add' : 'Edit';
  const sheetTitle =
    view === 'picker' ? `Select ${photoLabel}` : `${action} ${noun}`;

  return (
    <>
      <Sheet
        open
        onOpenChange={(nextOpen) => {
          if (!nextOpen) requestClose();
        }}>
        <SheetContent
          side="right"
          className="flex h-dvh w-full max-w-none flex-col overflow-hidden p-0 sm:max-w-lg">
          <SheetHeader className="shrink-0 border-b px-6 py-4 pr-12">
            {view === 'picker' && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="-ml-2 w-fit"
                onClick={returnFromPicker}>
                <ArrowLeftIcon data-icon="inline-start" />
                Back
              </Button>
            )}
            <SheetTitle>{sheetTitle}</SheetTitle>
            <SheetDescription>
              {view === 'picker'
                ? 'Choose a saved image or upload a new one. Your draft stays intact.'
                : 'Changes apply only to this entry.'}
            </SheetDescription>
          </SheetHeader>

          {view === 'picker' ? (
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
              <MediaPickerPanel
                weddingId={media.weddingId}
                category={category}
                exclude={draft.photo_media_id ? [draft.photo_media_id] : []}
                backLabel="Back"
                onCancel={returnFromPicker}
                onConfirm={(selected) => {
                  if (selected[0]) {
                    setDraft((prev) => ({
                      ...prev,
                      photo_media_id: selected[0].id,
                    }));
                  }
                  returnFromPicker();
                }}
              />
            </div>
          ) : (
            <CollectionSheetForm
              fields={fields}
              draft={draft}
              errors={errors}
              idPrefix={idPrefix}
              inputRefs={inputRefs}
              photo={
                category === 'entourage' ? (
                  <div className="flex justify-center">
                    <IntegratedPortraitAvatar
                      media={media}
                      label={photoLabel}
                      value={draft.photo_media_id}
                      category={category}
                      disabled={submitting}
                      onChange={(id) =>
                        setDraft((prev) => ({ ...prev, photo_media_id: id }))
                      }
                    />
                  </div>
                ) : (
                  <SheetPhotoField
                    label={photoLabel}
                    photoId={draft.photo_media_id}
                    photoUrl={photoUrl}
                    triggerRef={photoButtonRef}
                    onOpenPicker={() => setView('picker')}
                    onRemove={() =>
                      setDraft((prev) => ({ ...prev, photo_media_id: null }))
                    }
                  />
                )
              }
              conflict={conflict}
              serverError={serverError}
              submitting={submitting}
              onFieldChange={handleFieldChange}
              onLoadLatest={handleLoadLatest}
              onOverwrite={() =>
                void submitWithExpected(conflict?.latest ?? null)
              }
              onCancel={requestClose}
              onSubmit={() => void submitWithExpected(expected)}
            />
          )}
        </SheetContent>
      </Sheet>

      {discardOpen && (
        <DiscardAlert
          open={discardOpen}
          onOpenChange={setDiscardOpen}
          onConfirm={() => {
            setDiscardOpen(false);
            onClose();
          }}
        />
      )}
    </>
  );
}

export function CollectionEditor<T extends CollectionEntry>({
  renderHeader,
  List,
  title,
  listTitle,
  noun,
  emptyText,
  media,
  category,
  initial,
  fields,
  createEmpty,
  getTitle,
  getSecondary,
  onSaveItem,
  onDeleteItem,
  onReorderItems,
}: CollectionEditorProps<T>) {
  const router = useRouter();
  const { images } = useStorage();
  const [items, setItems] = useMediaDraft(initial, prunePortraits);
  const [session, setSession] = useState<SheetSession<T> | null>(null);
  const [pendingRemove, setPendingRemove] = useState<T | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState('');
  const [status, setStatus] = useState('');
  const [ordering, setOrdering] = useState(false);
  const [listError, setListError] = useState('');

  const triggerRef = useRef<HTMLElement | null>(null);
  const addButtonRef = useRef<HTMLButtonElement | null>(null);

  useLayoutEffect(
    () => () => {
      setSession(null);
      setPendingRemove(null);
    },
    [],
  );

  const restoreFocus = useCallback(() => {
    requestAnimationFrame(() => {
      const target = triggerRef.current;
      if (target && target.isConnected) {
        target.focus();
      } else {
        addButtonRef.current?.focus();
      }
      triggerRef.current = null;
    });
  }, []);

  function openCreate(trigger: HTMLElement) {
    triggerRef.current = trigger;
    setListError('');
    setSession({ mode: 'create', initial: createEmpty(), expected: null });
  }

  function openEdit(item: T, trigger: HTMLElement) {
    if (ordering) return;
    triggerRef.current = trigger;
    setListError('');
    setSession({ mode: 'edit', initial: item, expected: item });
  }

  function closeSheet() {
    setSession(null);
    restoreFocus();
  }

  async function confirmRemove() {
    if (!pendingRemove || removing) return;
    setRemoving(true);
    setRemoveError('');
    try {
      const result = await onDeleteItem(
        media.weddingId,
        pendingRemove.id,
        pendingRemove,
      );
      if (result.ok) {
        setItems(result.items);
        setPendingRemove(null);
        setStatus(`${noun.charAt(0).toUpperCase() + noun.slice(1)} removed`);
        router.refresh();
        return;
      }
      if (result.items) setItems(result.items);
      setRemoveError(result.message);
    } catch {
      setRemoveError('Unable to remove this entry right now. Try again.');
    } finally {
      setRemoving(false);
    }
  }

  async function handleReorder(nextItems: T[]) {
    if (ordering) return;
    setOrdering(true);
    setStatus('');
    const previous = items;
    setItems(nextItems);
    setListError('');
    try {
      const result = await onReorderItems(
        media.weddingId,
        nextItems.map((entry) => entry.id),
      );
      if (result.ok) {
        setItems(result.items);
        setStatus('Order saved');
        router.refresh();
        return;
      }
      setItems(previous);
      setListError(result.message);
    } catch {
      setItems(previous);
      setListError(
        'Unable to save order right now. Your previous order was restored.',
      );
    } finally {
      setOrdering(false);
    }
  }

  const add = (
    <Button
      ref={addButtonRef}
      type="button"
      variant={renderHeader ? 'default' : 'outline'}
      disabled={ordering}
      onClick={(event) => openCreate(event.currentTarget)}>
      <PlusIcon data-icon="inline-start" />
      Add {noun}
    </Button>
  );
  const content = (
    <>
      {listError && (
        <Alert variant="destructive">
          <AlertDescription>{listError}</AlertDescription>
        </Alert>
      )}

      {items.length === 0 ? (
        <Empty>
          <EmptyDescription>{emptyText}</EmptyDescription>
        </Empty>
      ) : List ? (
        <div aria-busy={ordering}>
          <List
            items={items}
            photoUrl={(item) =>
              resolvePhotoUrl(item.photo_media_id, media.urls, images)
            }
            onChange={handleReorder}
            onEdit={openEdit}
            onRemove={(item) => {
              if (ordering) return;
              setRemoveError('');
              setPendingRemove(item);
            }}
          />
        </div>
      ) : (
        <ReorderList
          title={listTitle}
          items={items}
          label={(item) => getTitle(item) || `New ${noun}`}
          onChange={(next) => void handleReorder(next)}>
          {(item) => (
            <SummaryRow
              title={getTitle(item)}
              secondary={getSecondary(item)}
              photoUrl={resolvePhotoUrl(
                item.photo_media_id,
                media.urls,
                images,
              )}
              onEdit={(trigger) => openEdit(item, trigger)}
              onRemove={() => {
                setRemoveError('');
                setPendingRemove(item);
              }}
            />
          )}
        </ReorderList>
      )}

      <span role="status" className="text-muted-foreground text-sm">
        {status}
      </span>

      {session && (
        <CollectionSheet
          key={`${session.mode}-${session.initial.id}`}
          session={session}
          noun={noun}
          media={media}
          category={category}
          fields={fields}
          onSaveItem={onSaveItem}
          onSyncItems={setItems}
          onSaved={(nextItems, message) => {
            setItems(nextItems);
            setStatus(message);
            closeSheet();
            router.refresh();
          }}
          onClose={closeSheet}
        />
      )}

      {pendingRemove && (
        <RemoveAlert
          open
          title={getTitle(pendingRemove)}
          busy={removing}
          error={removeError}
          onOpenChange={(open) => {
            if (!open && !removing) setPendingRemove(null);
          }}
          onConfirm={() => void confirmRemove()}
        />
      )}
    </>
  );
  if (renderHeader)
    return (
      <>
        {renderHeader(add)}
        {content}
      </>
    );
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle>{title}</CardTitle>
        {add}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{content}</CardContent>
    </Card>
  );
}
