import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertCircleIcon,
  GlobeIcon,
  LockIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  Undo2,
  Redo2,
} from 'lucide-react';
import { deleteFaqItem, saveFaqItem } from '@/lib/content/faq-actions';
import {
  faqItemInputSchema,
  type FaqFieldErrors,
  type FaqFieldKey,
} from '@/lib/content/faq-schema';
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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { useFaqHistory } from './faq-history';
import { FaqTopics } from './faq-topics';

export type FaqItem = {
  id: string;
  question: string;
  answer: string;
  category: string | null;
  occasion_id: string | null;
  sort_order: number;
  updated_at?: string;
};

export type FaqOccasion = {
  id: string;
  title: string;
  visibility: string;
};

type FaqDraft = {
  id?: string;
  question: string;
  answer: string;
  category: string;
  occasion_id: string | null;
  expectedUpdatedAt: string | null;
};

type AudienceSummary = {
  badgeLabel: string;
  badgeVariant: 'default' | 'secondary' | 'outline' | 'destructive';
  isInviteOnly: boolean;
  helperText: string;
};

function describeAudience(
  occasionId: string | null,
  occasionMap: Map<string, FaqOccasion>,
): AudienceSummary {
  if (!occasionId) {
    return {
      badgeLabel: 'All guests',
      badgeVariant: 'secondary',
      isInviteOnly: false,
      helperText: 'Visible to everyone who can open the invitation.',
    };
  }
  const occasion = occasionMap.get(occasionId);
  if (!occasion) {
    return {
      badgeLabel: 'Event unavailable',
      badgeVariant: 'destructive',
      isInviteOnly: false,
      helperText:
        'The previously linked Event is unavailable. Choose another audience before saving.',
    };
  }
  if (occasion.visibility === 'invite_only') {
    return {
      badgeLabel: `${occasion.title} · Invite-only`,
      badgeVariant: 'default',
      isInviteOnly: true,
      helperText: `Visible only to Guests invited to ${occasion.title}. Never shown in the public shell.`,
    };
  }
  return {
    badgeLabel: `${occasion.title} · Public`,
    badgeVariant: 'outline',
    isInviteOnly: false,
    helperText: `Visible to all Guests because ${occasion.title} is a public Event.`,
  };
}

function createDraft(item?: FaqItem): FaqDraft {
  if (!item) {
    return {
      question: '',
      answer: '',
      category: '',
      occasion_id: null,
      expectedUpdatedAt: null,
    };
  }
  return {
    id: item.id,
    question: item.question,
    answer: item.answer,
    category: item.category ?? '',
    occasion_id: item.occasion_id,
    expectedUpdatedAt: item.updated_at ?? null,
  };
}

function isDraftDirty(draft: FaqDraft, baseline: FaqDraft): boolean {
  return (
    draft.question !== baseline.question ||
    draft.answer !== baseline.answer ||
    draft.category !== baseline.category ||
    draft.occasion_id !== baseline.occasion_id
  );
}

function validateDraft(draft: FaqDraft): FaqFieldErrors {
  const result = faqItemInputSchema.safeParse({
    ...(draft.id ? { id: draft.id } : {}),
    question: draft.question,
    answer: draft.answer,
    category: draft.category,
    occasion_id: draft.occasion_id,
    expectedUpdatedAt: draft.expectedUpdatedAt,
  });
  if (result.success) return {};
  const errors: FaqFieldErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0];
    if (
      key === 'question' ||
      key === 'answer' ||
      key === 'category' ||
      key === 'occasion_id'
    ) {
      errors[key] ??= issue.message;
    }
  }
  return errors;
}

const FIELD_ORDER: FaqFieldKey[] = [
  'question',
  'answer',
  'category',
  'occasion_id',
];

function FaqDiscardDialog({
  open,
  onKeepEditing,
  onDiscard,
}: {
  open: boolean;
  onKeepEditing: () => void;
  onDiscard: () => void;
}) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onKeepEditing();
      }}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
          <AlertDialogDescription>
            Your edits to this FAQ have not been saved yet. Discarding will
            restore the last saved version.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onKeepEditing}>
            Keep editing
          </AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onDiscard}>
            Discard changes
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function FaqDeleteDialog({
  item,
  pending,
  onCancel,
  onConfirm,
}: {
  item: FaqItem | null;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog
      open={item !== null}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !pending) onCancel();
      }}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete question?</AlertDialogTitle>
          <AlertDialogDescription>
            {item ? `Remove “${item.question}” from your wedding FAQs.` : ''}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending} onClick={onCancel}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={onConfirm}>
            {pending ? 'Deleting…' : 'Delete question'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function FaqRowSummary({
  pending,
  arrows,
  item,
  audience,
  onEdit,
  onDelete,
  registerEditButton,
}: {
  item: FaqItem;
  audience: AudienceSummary;
  arrows: React.ReactNode;
  pending: boolean;
  onEdit: (trigger: HTMLElement) => void;
  onDelete: (trigger: HTMLElement) => void;
  registerEditButton: (id: string, node: HTMLButtonElement | null) => void;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm/snug font-medium wrap-anywhere">
            {item.question}
          </p>
          <Badge
            variant={audience.badgeVariant}
            className="h-auto max-w-full wrap-anywhere whitespace-normal">
            {audience.isInviteOnly ? (
              <LockIcon data-icon="inline-start" aria-hidden="true" />
            ) : (
              <GlobeIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {audience.badgeLabel}
          </Badge>
        </div>
        <p className="text-muted-foreground line-clamp-2 text-xs/relaxed wrap-anywhere">
          {item.answer}
        </p>
      </div>
      <div className="flex shrink-0 items-center self-end sm:self-start">
        {arrows}
        <Button
          ref={(node) => registerEditButton(item.id, node)}
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={pending}
          aria-label={`Edit ${item.question}`}
          onClick={(event) => onEdit(event.currentTarget)}>
          <PencilIcon data-icon="inline-start" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={pending}
          aria-label={`Delete ${item.question}`}
          onClick={(event) => onDelete(event.currentTarget)}>
          <Trash2Icon data-icon="inline-start" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

function FaqFieldShell({
  id,
  label,
  required,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <Field data-invalid={error ? true : undefined}>
      <div className="flex items-center gap-1">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {required && (
          <span
            aria-hidden="true"
            className="text-destructive text-sm font-medium">
            *
          </span>
        )}
      </div>
      {children}
      {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  );
}

function fieldDescribedBy(id: string, error?: string, hint?: string) {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

function FaqTextField({
  label,
  required,
  value,
  error,
  hint,
  maxLength,
  placeholder,
  multiline,
  inputRef,
  onChange,
}: {
  label: string;
  required?: boolean;
  value: string;
  error?: string;
  hint?: string;
  maxLength: number;
  placeholder?: string;
  multiline?: boolean;
  inputRef: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const common = {
    id,
    required,
    'aria-required': required,
    'aria-invalid': Boolean(error),
    'aria-describedby': fieldDescribedBy(id, error, hint),
    maxLength,
    placeholder,
    value,
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => onChange(event.target.value),
  };

  return (
    <FaqFieldShell
      id={id}
      label={label}
      required={required}
      hint={hint}
      error={error}>
      {multiline ? (
        <Textarea
          ref={inputRef as React.RefObject<HTMLTextAreaElement | null>}
          rows={5}
          {...common}
        />
      ) : (
        <Input
          ref={inputRef as React.RefObject<HTMLInputElement | null>}
          {...common}
        />
      )}
    </FaqFieldShell>
  );
}

function FaqAudienceField({
  value,
  error,
  helperText,
  occasions,
  selectRef,
  onChange,
}: {
  value: string | null;
  error?: string;
  helperText: string;
  occasions: FaqOccasion[];
  selectRef: React.RefObject<HTMLSelectElement | null>;
  onChange: (value: string | null) => void;
}) {
  const id = useId();
  return (
    <FaqFieldShell id={id} label="Audience" hint={helperText} error={error}>
      <NativeSelect
        ref={selectRef}
        id={id}
        className="max-w-full"
        aria-invalid={Boolean(error)}
        aria-describedby={fieldDescribedBy(id, error, helperText)}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value || null)}>
        <NativeSelectOption value="">All guests</NativeSelectOption>
        {occasions.map((item) => (
          <NativeSelectOption key={item.id} value={item.id}>
            {item.title}
            {item.visibility === 'invite_only' ? ' · Invite-only' : ' · Public'}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </FaqFieldShell>
  );
}

function FaqEditorSheet({
  weddingId,
  baseline,
  occasions,
  occasionMap,
  onSaved,
  onClose,
}: {
  weddingId: string;
  baseline: FaqDraft;
  occasions: FaqOccasion[];
  occasionMap: Map<string, FaqOccasion>;
  onSaved: (item: FaqItem, isNew: boolean) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<FaqDraft>(baseline);
  const [fieldErrors, setFieldErrors] = useState<FaqFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const submittingRef = useRef(false);
  const errorAlertRef = useRef<HTMLDivElement | null>(null);
  const questionRef = useRef<HTMLInputElement | null>(null);
  const answerRef = useRef<HTMLTextAreaElement | null>(null);
  const categoryRef = useRef<HTMLInputElement | null>(null);
  const audienceRef = useRef<HTMLSelectElement | null>(null);

  const isEditing = Boolean(baseline.id);
  const audience = describeAudience(draft.occasion_id, occasionMap);

  const focusFirstInvalid = useCallback((errors: FaqFieldErrors) => {
    const refs: Record<FaqFieldKey, HTMLElement | null> = {
      question: questionRef.current,
      answer: answerRef.current,
      category: categoryRef.current,
      occasion_id: audienceRef.current,
    };
    const firstKey = FIELD_ORDER.find((key) => Boolean(errors[key]));
    const target = firstKey ? refs[firstKey] : errorAlertRef.current;
    target?.focus();
  }, []);

  function updateField<K extends keyof FaqDraft>(key: K, value: FaqDraft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) =>
      key in prev ? { ...prev, [key]: undefined } : prev,
    );
  }

  function requestClose() {
    if (saving) return;
    if (isDraftDirty(draft, baseline)) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }

  async function submitValidated() {
    submittingRef.current = true;
    setSaving(true);
    setFormError(null);
    setFieldErrors({});
    try {
      const payload = {
        question: draft.question,
        answer: draft.answer,
        category: draft.category,
        occasion_id: draft.occasion_id,
        expectedUpdatedAt: draft.expectedUpdatedAt,
        ...(draft.id ? { id: draft.id } : {}),
      };
      const result = await saveFaqItem(weddingId, payload);
      if (!result.ok) {
        setFormError(result.message);
        const nextErrors = result.fieldErrors ?? {};
        setFieldErrors(nextErrors);
        queueMicrotask(() => focusFirstInvalid(nextErrors));
        return;
      }
      onSaved(result.item, !isEditing);
    } catch {
      setFormError(
        'Unable to save this FAQ. Your draft is still here — check your connection and try again.',
      );
      queueMicrotask(() => errorAlertRef.current?.focus());
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;
    const errors = validateDraft(draft);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError(null);
      focusFirstInvalid(errors);
      return;
    }
    void submitValidated();
  }

  return (
    <>
      <Sheet
        open
        onOpenChange={(nextOpen) => {
          if (!nextOpen) requestClose();
        }}>
        <SheetContent
          side="right"
          className="max-h-dvh w-full overflow-hidden p-0 sm:w-3/4 sm:max-w-lg">
          <SheetHeader className="border-b pr-12">
            <SheetTitle>
              {isEditing ? 'Edit question' : 'Add question'}
            </SheetTitle>
            <SheetDescription>
              Fields marked with * are required. Audience controls which Guests
              can read this answer.
            </SheetDescription>
          </SheetHeader>

          <form
            noValidate
            onSubmit={handleSubmit}
            className="flex min-h-0 flex-1 flex-col">
            <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-4">
              {formError && (
                <Alert ref={errorAlertRef} tabIndex={-1} variant="destructive">
                  <AlertCircleIcon aria-hidden="true" />
                  <AlertTitle>Could not save FAQ</AlertTitle>
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}

              <FieldGroup className="gap-5">
                <FaqTextField
                  label="Question"
                  required
                  value={draft.question}
                  error={fieldErrors.question}
                  maxLength={300}
                  inputRef={questionRef}
                  onChange={(value) => updateField('question', value)}
                />
                <FaqTextField
                  label="Answer"
                  required
                  multiline
                  value={draft.answer}
                  error={fieldErrors.answer}
                  maxLength={2000}
                  inputRef={answerRef}
                  onChange={(value) => updateField('answer', value)}
                />
                <FaqTextField
                  label="Category"
                  value={draft.category}
                  error={fieldErrors.category}
                  hint="Optional label used to group related questions."
                  placeholder="e.g. Dress code, Parking, Travel"
                  maxLength={80}
                  inputRef={categoryRef}
                  onChange={(value) => updateField('category', value)}
                />
                <FaqAudienceField
                  value={draft.occasion_id}
                  error={fieldErrors.occasion_id}
                  helperText={audience.helperText}
                  occasions={occasions}
                  selectRef={audienceRef}
                  onChange={(value) => updateField('occasion_id', value)}
                />
              </FieldGroup>
            </div>

            <SheetFooter className="flex-row justify-end border-t">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={requestClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save changes'}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <FaqDiscardDialog
        open={confirmDiscard}
        onKeepEditing={() => setConfirmDiscard(false)}
        onDiscard={() => {
          setConfirmDiscard(false);
          onClose();
        }}
      />
    </>
  );
}

export function FAQ({
  weddingId,
  questions,
  occasions,
  renderHeader = (button) => button,
}: {
  weddingId: string;
  questions: FaqItem[];
  renderHeader?: (button: React.ReactNode) => React.ReactNode;
  occasions: FaqOccasion[];
}) {
  const [query, setQuery] = useState('');
  const {
    rows,
    pending,
    needsRefresh,
    busy,
    listError,
    setListError,
    statusMessage,
    setStatusMessage,
    record,
    reorder,
    undo,
    redo,
  } = useFaqHistory(weddingId, questions);
  const [editorDraft, setEditorDraft] = useState<FaqDraft | null>(null);
  const [deletingItem, setDeletingItem] = useState<FaqItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const triggerRef = useRef<HTMLElement | null>(null);
  const addButtonRef = useRef<HTMLButtonElement | null>(null);
  const editButtonsRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const pendingFocusIdRef = useRef<string | null>(null);

  const occasionMap = useMemo(
    () => new Map(occasions.map((item) => [item.id, item])),
    [occasions],
  );

  useLayoutEffect(() => {
    const id = pendingFocusIdRef.current;
    if (!id || editorDraft !== null) return;
    pendingFocusIdRef.current = null;
    const target = editButtonsRef.current.get(id) ?? addButtonRef.current;
    target?.focus();
  }, [editorDraft, rows]);

  // Reset transient overlays when the route hides under Next.js <Activity>.
  useLayoutEffect(() => {
    return () => {
      setEditorDraft(null);
      setDeletingItem(null);
    };
  }, []);

  const registerEditButton = useCallback(
    (id: string, node: HTMLButtonElement | null) => {
      if (node) {
        editButtonsRef.current.set(id, node);
      } else {
        editButtonsRef.current.delete(id);
      }
    },
    [],
  );

  function focusElement(node: HTMLElement | null | undefined) {
    queueMicrotask(() => {
      node?.focus();
    });
  }

  function openNew(trigger: HTMLElement, category = '') {
    triggerRef.current = trigger;
    setListError(null);
    setEditorDraft({ ...createDraft(), category });
  }

  function openEdit(item: FaqItem, trigger: HTMLElement) {
    triggerRef.current = trigger;
    setListError(null);
    setEditorDraft(createDraft(item));
  }

  function handleSaved(saved: FaqItem, isNew: boolean) {
    setQuery('');
    pendingFocusIdRef.current = saved.id;
    record(
      isNew
        ? [...rows, saved]
        : rows.map((item) => (item.id === saved.id ? saved : item)),
      saved.id,
    );
    setEditorDraft(null);
    setListError(null);
    setStatusMessage(isNew ? 'FAQ added.' : 'FAQ saved.');
  }

  function handleCloseEditor() {
    setEditorDraft(null);
    focusElement(triggerRef.current ?? addButtonRef.current);
  }

  async function handleConfirmDelete() {
    if (!deletingItem || deleting) return;
    const target = deletingItem;
    setDeleting(true);
    setListError(null);

    try {
      const result = await deleteFaqItem(weddingId, {
        id: target.id,
        expectedUpdatedAt: target.updated_at ?? null,
      });

      if (!result.ok) {
        setListError(result.message);
        setDeletingItem(null);
        focusElement(triggerRef.current ?? addButtonRef.current);
        return;
      }

      record(
        rows.filter((item) => item.id !== target.id),
        target.id,
      );
      setDeletingItem(null);
      setStatusMessage('FAQ deleted.');
      focusElement(addButtonRef.current);
    } catch {
      setListError('Unable to delete this FAQ. Try again or refresh.');
      setDeletingItem(null);
    } finally {
      setDeleting(false);
    }
  }

  const filter = query.trim().toLowerCase();
  return (
    <section className="flex min-w-0 flex-col gap-5">
      {renderHeader(
        <Button
          ref={addButtonRef}
          disabled={pending}
          type="button"
          size="sm"
          onClick={(event) => openNew(event.currentTarget)}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          Add question
        </Button>,
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-nowrap items-center gap-2">
          <Input
            type="search"
            className="flex-1 sm:max-w-xs"
            aria-label="Filter questions"
            placeholder="Filter questions…"
            value={query}
            onValueChange={setQuery}
          />
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Undo"
            title="Undo"
            focusableWhenDisabled
            disabled={pending || !undo}
            onClick={undo}>
            <Undo2 aria-hidden />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Redo"
            title="Redo"
            focusableWhenDisabled
            disabled={pending || !redo}
            onClick={redo}>
            <Redo2 aria-hidden />
          </Button>
        </div>
        <p className="text-muted-foreground text-xs sm:max-w-xs">
          {filter
            ? 'Clear search to reorder questions.'
            : 'Drag questions to reorder within a topic or move to another topic.'}
        </p>
      </div>

      {listError && (
        <Alert variant="destructive">
          <AlertCircleIcon aria-hidden="true" />
          <AlertTitle>Action could not be completed</AlertTitle>
          <AlertDescription>{listError}</AlertDescription>
          {needsRefresh && (
            <AlertDescription>
              Refresh to load the latest questions before editing.
              <Button
                type="button"
                variant="outline"
                onClick={() => window.location.reload()}>
                Refresh FAQ
              </Button>
            </AlertDescription>
          )}
        </Alert>
      )}

      <div aria-busy={busy}>
        {rows.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>No FAQs yet</EmptyTitle>
              <EmptyDescription>
                Add answers for all Guests or scope them to a specific Event.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button
                disabled={pending}
                type="button"
                onClick={(event) => openNew(event.currentTarget)}>
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                Add first question
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <FaqTopics
            pending={pending}
            rows={rows}
            filter={filter}
            onAdd={openNew}
            onReorder={reorder}
            empty={
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>No matching questions</EmptyTitle>
                </EmptyHeader>
                <EmptyContent>
                  <Button variant="link" onClick={() => setQuery('')}>
                    Clear search
                  </Button>
                </EmptyContent>
              </Empty>
            }>
            {(row, arrows) => (
              <FaqRowSummary
                pending={pending}
                arrows={arrows}
                item={row}
                audience={describeAudience(row.occasion_id, occasionMap)}
                onEdit={(trigger) => openEdit(row, trigger)}
                onDelete={(trigger) => {
                  triggerRef.current = trigger;
                  setListError(null);
                  setDeletingItem(row);
                }}
                registerEditButton={registerEditButton}
              />
            )}
          </FaqTopics>
        )}
      </div>
      <span role="status" className="sr-only">
        {statusMessage}
      </span>

      {editorDraft && (
        <FaqEditorSheet
          key={editorDraft.id ?? 'new'}
          weddingId={weddingId}
          baseline={editorDraft}
          occasions={occasions}
          occasionMap={occasionMap}
          onSaved={handleSaved}
          onClose={handleCloseEditor}
        />
      )}

      <FaqDeleteDialog
        item={deletingItem}
        pending={deleting}
        onCancel={() => {
          setDeletingItem(null);
          focusElement(triggerRef.current ?? addButtonRef.current);
        }}
        onConfirm={handleConfirmDelete}
      />
    </section>
  );
}
