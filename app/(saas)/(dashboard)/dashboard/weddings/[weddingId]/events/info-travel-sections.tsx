'use client';

import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import dynamic from 'next/dynamic';
import { Plus } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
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
import { toast } from '@/components/ui/toast';
import { LucideIcon } from '@/components/lucide-icon';
import {
  sections,
  type InformationItem,
  type TravelBlock,
} from '@/lib/events/schema';
import {
  deleteOccasionInformationItem,
  deleteOccasionTravelBlock,
  saveOccasionInformationItem,
  saveOccasionTravelBlock,
  type OccasionSectionResult,
} from './section-actions';
import type { Occasion } from './types';

const NOTICE_ID = 'event-editor';

const LucideIconPicker = dynamic(
  () =>
    import('@/components/lucide-icon-picker').then((m) => m.LucideIconPicker),
  {
    loading: () => (
      <p className="text-muted-foreground text-xs">Loading icons…</p>
    ),
  },
);

const TRAVEL_CATEGORIES = [
  'Parking',
  'Shuttle',
  'Public Transit',
  'Airport/Flight',
  'Nearby Stay',
];

type SummaryRow = {
  id: string;
  title: string;
  icon?: string;
  summary: string;
};

function RequiredLabel({
  htmlFor,
  label,
  required,
}: {
  htmlFor: string;
  label: string;
  required?: boolean;
}) {
  return (
    <FieldLabel htmlFor={htmlFor} className="gap-1">
      {label}
      {required && (
        <span aria-hidden="true" className="text-destructive">
          *
        </span>
      )}
    </FieldLabel>
  );
}

function TextControl({
  label,
  value,
  onChange,
  required,
  type = 'text',
  placeholder,
  list,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: string;
  placeholder?: string;
  list?: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <Field data-disabled={disabled || undefined}>
      <RequiredLabel htmlFor={id} label={label} required={required} />
      <Input
        id={id}
        type={type}
        value={value}
        required={required}
        placeholder={placeholder}
        list={list}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

function TextareaControl({
  label,
  value,
  onChange,
  required,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <Field data-disabled={disabled || undefined}>
      <RequiredLabel htmlFor={id} label={label} required={required} />
      <Textarea
        id={id}
        value={value}
        required={required}
        disabled={disabled}
        rows={4}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

function SummaryList({
  rows,
  onEdit,
}: {
  rows: SummaryRow[];
  onEdit: (id: string) => void;
}) {
  if (rows.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      {rows.map((row) => (
        <div key={row.id} className="grid gap-2 border-b pb-3">
          <strong className="flex items-center gap-2 text-sm font-medium wrap-anywhere">
            <LucideIcon name={row.icon} />
            <span>{row.title}</span>
          </strong>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-muted-foreground min-w-28 flex-1 text-sm wrap-anywhere">
              {row.summary}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={'Edit ' + row.title}
              onClick={() => onEdit(row.id)}>
              Edit
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

type SectionEditorProps<T extends { id: string; title: string }, Draft> = {
  items: T[];
  source: unknown;
  invalid: boolean;
  invalidLabel: string;
  scope: string;
  description: string;
  itemLabel: string;
  guestLinks?: ReactNode;
  toSummary: (item: T) => SummaryRow;
  emptyDraft: () => Draft;
  toDraft: (item: T) => Draft;
  toPayload: (draft: Draft, existingId?: string) => unknown;
  isDirty: (draft: Draft, original: Draft) => boolean;
  onSave: (
    payload: unknown,
    expected: T | null,
  ) => Promise<OccasionSectionResult<T>>;
  onDelete: (itemId: string, expected: T) => Promise<OccasionSectionResult<T>>;
  renderFields: (
    draft: Draft,
    onChange: (next: Draft) => void,
    disabled: boolean,
  ) => ReactNode;
};

function SectionEditor<T extends { id: string; title: string }, Draft>({
  items: initialItems,
  source,
  invalid,
  invalidLabel,
  scope,
  description,
  itemLabel,
  guestLinks,
  toSummary,
  emptyDraft,
  toDraft,
  toPayload,
  isDirty,
  onSave,
  onDelete,
  renderFields,
}: SectionEditorProps<T, Draft>) {
  const [items, setItems] = useState<T[]>(initialItems);
  const [lastSource, setLastSource] = useState<unknown>(source);
  if (lastSource !== source) {
    setLastSource(source);
    setItems(initialItems);
  }
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<T | null>(null);
  const [initialDraft, setInitialDraft] = useState<Draft>(() => emptyDraft());
  const [draft, setDraft] = useState<Draft>(() => emptyDraft());
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const triggerRef = useRef<HTMLElement | null>(null);
  const addButtonRef = useRef<HTMLButtonElement | null>(null);

  useLayoutEffect(() => () => setOpen(false), []);

  if (invalid) {
    return <p role="alert">Invalid {invalidLabel} data. Editing disabled.</p>;
  }

  function restoreFocus(preferAdd = false) {
    const target =
      !preferAdd && triggerRef.current?.isConnected
        ? triggerRef.current
        : addButtonRef.current;
    queueMicrotask(() => target?.focus());
  }

  function openNew() {
    triggerRef.current = document.activeElement as HTMLElement | null;
    const blank = emptyDraft();
    setEditing(null);
    setInitialDraft(blank);
    setDraft(blank);
    setError(null);
    setOpen(true);
  }

  function openEdit(id: string) {
    const found = items.find((item) => item.id === id);
    if (!found) return;
    triggerRef.current = document.activeElement as HTMLElement | null;
    const next = toDraft(found);
    setEditing(found);
    setInitialDraft(next);
    setDraft(next);
    setError(null);
    setOpen(true);
  }

  function requestClose() {
    if (pending) return false;
    if (isDirty(draft, initialDraft) && !confirm('Discard your changes?')) {
      return false;
    }
    setOpen(false);
    setError(null);
    restoreFocus();
    return true;
  }

  function handleOpenChange(next: boolean, details: { cancel: () => void }) {
    if (next) return;
    if (!requestClose()) {
      details.cancel();
    }
  }

  async function handleSubmit() {
    if (pending) return;
    setError(null);
    setPending(true);
    const payload = toPayload(draft, editing?.id);
    try {
      const result = await onSave(payload, editing);
      if (!result.ok) {
        if (result.items) setItems(result.items);
        setError(result.message);
        return;
      }
      setItems(result.items);
      setOpen(false);
      toast.success(`${scope} ${itemLabel} saved.`, {
        id: NOTICE_ID,
        duration: 3000,
      });
      restoreFocus();
    } finally {
      setPending(false);
    }
  }

  async function handleRemove() {
    if (!editing || pending) return;
    if (!confirm(`Remove ${editing.title}?`)) return;
    setError(null);
    setPending(true);
    try {
      const result = await onDelete(editing.id, editing);
      if (!result.ok) {
        if (result.items) setItems(result.items);
        setError(result.message);
        return;
      }
      setItems(result.items);
      setOpen(false);
      toast.success(`${editing.title} removed.`, {
        id: NOTICE_ID,
        duration: 3000,
      });
      restoreFocus(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-muted-foreground min-w-44 flex-1 text-sm">
          {description}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {guestLinks}
          <Button
            ref={addButtonRef}
            type="button"
            variant={guestLinks ? 'default' : 'outline'}
            onClick={openNew}>
            <Plus data-icon="inline-start" />
            Add {itemLabel}
          </Button>
        </div>
      </div>

      <SummaryList rows={items.map(toSummary)} onEdit={openEdit} />

      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent className="data-[side=right]:w-full motion-reduce:transition-none">
          <SheetHeader>
            <SheetTitle>
              {editing ? 'Edit' : 'Add'} {itemLabel}
            </SheetTitle>
            <SheetDescription>{scope} only</SheetDescription>
          </SheetHeader>
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSubmit();
            }}>
            <FieldGroup className="gap-4 overflow-y-auto px-6 pb-4">
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              {renderFields(draft, setDraft, pending)}
            </FieldGroup>
            <SheetFooter>
              <Button type="submit" disabled={pending}>
                Save changes
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => requestClose()}>
                Cancel
              </Button>
              {editing && (
                <Button
                  type="button"
                  variant="destructive"
                  disabled={pending}
                  onClick={() => void handleRemove()}>
                  Remove item
                </Button>
              )}
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}

type InfoDraft = { title: string; body: string; icon: string };

const EMPTY_INFO: InfoDraft = { title: '', body: '', icon: '' };

function isInfoDirty(a: InfoDraft, b: InfoDraft) {
  return a.title !== b.title || a.body !== b.body || a.icon !== b.icon;
}

export function GuestInformationSection({
  weddingId,
  event,
  guestLinks,
}: {
  weddingId: string;
  event: Occasion;
  guestLinks?: ReactNode;
}) {
  const parsed = sections.information_items.safeParse(event.information_items);
  const items = parsed.success ? parsed.data : [];

  return (
    <SectionEditor<InformationItem, InfoDraft>
      items={items}
      source={event.information_items}
      invalid={!parsed.success}
      invalidLabel="information"
      scope={event.title}
      description={`Information shown on the invitation for ${event.title}.`}
      itemLabel="guest information"
      guestLinks={guestLinks}
      toSummary={(item) => ({
        id: item.id,
        title: item.title,
        icon: item.icon,
        summary: item.body,
      })}
      emptyDraft={() => ({ ...EMPTY_INFO })}
      toDraft={(item) => ({
        title: item.title,
        body: item.body,
        icon: item.icon ?? '',
      })}
      toPayload={(draft, existingId) => ({
        id: existingId ?? crypto.randomUUID(),
        title: draft.title,
        body: draft.body,
        icon: draft.icon,
      })}
      isDirty={isInfoDirty}
      onSave={(payload, expected) =>
        saveOccasionInformationItem(weddingId, event.id, payload, expected)
      }
      onDelete={(itemId, expected) =>
        deleteOccasionInformationItem(weddingId, event.id, itemId, expected)
      }
      renderFields={(draft, onChange, disabled) => (
        <>
          <TextControl
            label="Title"
            required
            disabled={disabled}
            value={draft.title}
            onChange={(title) => onChange({ ...draft, title })}
          />
          <TextareaControl
            label="Body"
            required
            disabled={disabled}
            value={draft.body}
            onChange={(body) => onChange({ ...draft, body })}
          />
          <LucideIconPicker
            value={draft.icon}
            disabled={disabled}
            onChange={(icon) => onChange({ ...draft, icon })}
          />
        </>
      )}
    />
  );
}

type TravelDraft = {
  category: string;
  title: string;
  description: string;
  link_url: string;
  link_label: string;
  icon: string;
};

const EMPTY_TRAVEL: TravelDraft = {
  category: '',
  title: '',
  description: '',
  link_url: '',
  link_label: '',
  icon: '',
};

function isTravelDirty(a: TravelDraft, b: TravelDraft) {
  return (
    a.category !== b.category ||
    a.title !== b.title ||
    a.description !== b.description ||
    a.link_url !== b.link_url ||
    a.link_label !== b.link_label ||
    a.icon !== b.icon
  );
}

export function TravelSection({
  weddingId,
  event,
}: {
  weddingId: string;
  event: Occasion;
}) {
  const datalistId = useId();
  const parsed = sections.travel_blocks.safeParse(event.travel_blocks);
  const items = parsed.success ? parsed.data : [];

  return (
    <SectionEditor<TravelBlock, TravelDraft>
      items={items}
      source={event.travel_blocks}
      invalid={!parsed.success}
      invalidLabel="travel"
      scope={event.title}
      description={`${event.title} only · ${items.length} saved`}
      itemLabel="travel tip"
      toSummary={(item) => ({
        id: item.id,
        title: item.title,
        icon: item.icon,
        summary: [item.category, item.description].filter(Boolean).join(' · '),
      })}
      emptyDraft={() => ({ ...EMPTY_TRAVEL })}
      toDraft={(item) => ({
        category: item.category,
        title: item.title,
        description: item.description,
        link_url: item.link_url ?? '',
        link_label: item.link_label ?? '',
        icon: item.icon ?? '',
      })}
      toPayload={(draft, existingId) => ({
        id: existingId ?? crypto.randomUUID(),
        category: draft.category,
        title: draft.title,
        description: draft.description,
        link_url: draft.link_url,
        link_label: draft.link_label,
        icon: draft.icon,
      })}
      isDirty={isTravelDirty}
      onSave={(payload, expected) =>
        saveOccasionTravelBlock(weddingId, event.id, payload, expected)
      }
      onDelete={(itemId, expected) =>
        deleteOccasionTravelBlock(weddingId, event.id, itemId, expected)
      }
      renderFields={(draft, onChange, disabled) => (
        <>
          <TextControl
            label="Category"
            required
            disabled={disabled}
            list={datalistId}
            value={draft.category}
            onChange={(category) => onChange({ ...draft, category })}
          />
          <datalist id={datalistId}>
            {TRAVEL_CATEGORIES.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
          <TextControl
            label="Title"
            required
            disabled={disabled}
            value={draft.title}
            onChange={(title) => onChange({ ...draft, title })}
          />
          <TextareaControl
            label="Description"
            required
            disabled={disabled}
            value={draft.description}
            onChange={(description) => onChange({ ...draft, description })}
          />
          <TextControl
            label="Link"
            type="url"
            placeholder="https://…"
            disabled={disabled}
            value={draft.link_url}
            onChange={(link_url) => onChange({ ...draft, link_url })}
          />
          <TextControl
            label="Link label"
            disabled={disabled}
            value={draft.link_label}
            onChange={(link_label) => onChange({ ...draft, link_label })}
          />
          <LucideIconPicker
            value={draft.icon}
            disabled={disabled}
            onChange={(icon) => onChange({ ...draft, icon })}
          />
        </>
      )}
    />
  );
}
