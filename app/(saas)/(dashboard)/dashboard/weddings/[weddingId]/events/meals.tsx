'use client';

import { MotionConfig, motion } from 'motion/react';
import { Pencil, Plus, Undo2 } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Field,
  FieldDescription,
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
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  CompactReorderArrows,
  CompactReorderHandle,
  CompactReorderHelp,
  CompactReorderItem,
  CompactReorderRoot,
  compactReorderStyles,
} from '@/components/compact-reorder';
import { useSerializedOrder } from '@/components/content/use-serialized-order';
import { cn } from '@/lib/utils';
import type { Tables } from '@/lib/supabase/database.types';
import { saveEvents } from './actions';
import { RequiredLabel } from './event-fields';
import type { Change, MealSnapshot } from './types';

type Meal = Tables<'occasion_meal_options'>;

type MealDraft = {
  label: string;
  description: string;
  is_active: boolean;
};

type EditorSession = {
  mode: 'create' | 'edit';
  optionId?: string;
  clientId: string;
  original: MealDraft;
  expected?: MealSnapshot;
  selections: number;
  returnFocusTo: HTMLElement | null;
};

type CommitMeal = (
  change: Change,
  notice: string,
) => Promise<{ ok: boolean; error?: string }>;

function isMealDirty(draft: MealDraft, original: MealDraft) {
  return (
    draft.label !== original.label ||
    draft.description !== original.description ||
    draft.is_active !== original.is_active
  );
}

function removePrompt(label: string, selections: number) {
  if (selections <= 0) return `Remove ${label}?`;
  const count =
    selections === 1 ? '1 guest selection' : `${selections} guest selections`;
  return `This removes ${count}. Remove ${label}?`;
}

function MealRow({
  row,
  index,
  total,
  active,
  selections,
  helpId,
  onEdit,
}: {
  row: Meal;
  index: number;
  total: number;
  active: boolean;
  selections: number;
  helpId: string;
  onEdit: (row: Meal, trigger: HTMLElement | null) => void;
}) {
  return (
    <CompactReorderItem
      value={row.id}
      data-landing={`Position ${index + 1} of ${total}`}
      className={cn(compactReorderStyles.row, 'bg-card @container rounded-lg')}>
      <motion.div
        layout={active ? false : 'position'}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        className={cn(
          compactReorderStyles.line,
          'flex min-h-14 items-center gap-1 px-1 py-2 text-sm sm:gap-3 sm:px-3',
        )}>
        <CompactReorderHandle
          value={row.id}
          name={row.label}
          describedBy={helpId}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-4">
          <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs tabular-nums sm:w-48 sm:shrink-0">
            <Badge variant={row.is_active ? 'secondary' : 'outline'}>
              {row.is_active ? 'Available' : 'Unavailable'}
            </Badge>
            <span>{selections} selected</span>
          </div>
          <div className="min-w-0">
            <p className="font-medium wrap-anywhere">{row.label}</p>
            {row.description && (
              <p className="text-muted-foreground truncate text-xs">
                {row.description}
              </p>
            )}
          </div>
        </div>
        <div
          className={cn(
            compactReorderStyles.controls,
            'flex shrink-0 items-center',
          )}>
          <CompactReorderArrows
            value={row.id}
            name={row.label}
            index={index}
            total={total}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={'Edit ' + row.label}
            onClick={(e) => onEdit(row, e.currentTarget)}>
            <Pencil aria-hidden />
          </Button>
        </div>
      </motion.div>
    </CompactReorderItem>
  );
}

function MealSheetForm({
  session,
  eventTitle,
  draft,
  error,
  busy,
  onChange,
  onSubmit,
  onRemove,
}: {
  session: EditorSession;
  eventTitle: string;
  draft: MealDraft;
  error: string | null;
  busy: boolean;
  onChange: (next: MealDraft) => void;
  onSubmit: () => void;
  onRemove: () => void;
}) {
  const labelId = useId();
  const descriptionId = useId();
  const availabilityId = useId();

  return (
    <form
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}>
      <FieldGroup className="gap-4 overflow-y-auto px-6 py-2">
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        <Field data-disabled={busy || undefined}>
          <RequiredLabel htmlFor={labelId} label="Label" required />
          <Input
            id={labelId}
            required
            maxLength={120}
            disabled={busy}
            value={draft.label}
            onChange={(e) => onChange({ ...draft, label: e.target.value })}
          />
        </Field>
        <Field data-disabled={busy || undefined}>
          <FieldLabel htmlFor={descriptionId}>Description</FieldLabel>
          <Textarea
            id={descriptionId}
            rows={3}
            maxLength={240}
            disabled={busy}
            value={draft.description}
            onChange={(e) =>
              onChange({ ...draft, description: e.target.value })
            }
          />
        </Field>
        <Field data-disabled={busy || undefined}>
          <FieldLabel
            htmlFor={availabilityId}
            className="flex min-h-11 w-full items-center justify-between gap-3">
            Available to guests
            <Switch
              id={availabilityId}
              checked={draft.is_active}
              disabled={busy}
              onCheckedChange={(is_active) => onChange({ ...draft, is_active })}
            />
          </FieldLabel>
          <FieldDescription>
            Hiding a meal prevents new RSVP selections while keeping existing
            guest choices intact for {eventTitle}.
          </FieldDescription>
        </Field>
      </FieldGroup>
      <SheetFooter>
        <Button type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Save changes'}
        </Button>
        {session.mode === 'edit' && (
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={onRemove}>
            Remove meal option
          </Button>
        )}
      </SheetFooter>
    </form>
  );
}

function MealsList({
  weddingId,
  eventId,
  rows,
  selectionCounts,
  onEdit,
}: {
  weddingId: string;
  eventId: string;
  rows: Meal[];
  selectionCounts: Record<string, number>;
  onEdit: (row: Meal, trigger: HTMLElement | null) => void;
}) {
  const helpId = useId();
  const byId = new Map(rows.map((row) => [row.id, row]));
  const { order, change, undo, message, failed } = useSerializedOrder(
    rows.map((row) => row.id),
    async (ids) => {
      const result = await saveEvents(weddingId, {
        kind: 'order',
        event: eventId,
        ids,
      });
      return result.error ?? null;
    },
  );

  return (
    <>
      <CompactReorderHelp id={helpId} />
      <CompactReorderRoot
        aria-label="Meal options"
        value={order}
        onValueChange={change}
        getLabel={(id) => byId.get(id)?.label ?? id}>
        {({ order: currentOrder, active }) => (
          <ol
            aria-label="Meal options"
            className="bg-card divide-y overflow-clip rounded-xl border">
            {currentOrder.map((id, index) => {
              const row = byId.get(id);
              if (!row) return null;
              return (
                <MealRow
                  key={id}
                  row={row}
                  index={index}
                  total={currentOrder.length}
                  active={active === id}
                  selections={selectionCounts[id] ?? 0}
                  helpId={helpId}
                  onEdit={onEdit}
                />
              );
            })}
          </ol>
        )}
      </CompactReorderRoot>
      {(message || undo) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span role="status" className={cn(failed && 'text-destructive')}>
            {message}
          </span>
          {undo && (
            <Button type="button" variant="outline" size="sm" onClick={undo}>
              <Undo2 data-icon="inline-start" />
              Undo order
            </Button>
          )}
        </div>
      )}
    </>
  );
}

export function Meals({
  weddingId,
  eventId,
  eventTitle,
  rows,
  selectionCounts,
  onCommit,
}: {
  weddingId: string;
  eventId: string;
  eventTitle: string;
  rows: Meal[];
  selectionCounts: Record<string, number>;
  onCommit: CommitMeal;
}) {
  const [session, setSession] = useState<EditorSession | null>(null);
  const [draft, setDraft] = useState<MealDraft>({
    label: '',
    description: '',
    is_active: true,
  });
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const addButtonRef = useRef<HTMLButtonElement | null>(null);
  const pendingFocusRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => () => setSession(null), []);

  useEffect(() => {
    if (session !== null || !pendingFocusRef.current) return;
    const target = pendingFocusRef.current.isConnected
      ? pendingFocusRef.current
      : addButtonRef.current;
    if (!target || target.matches(':disabled')) return;
    pendingFocusRef.current = null;
    target.focus();
  });

  function closeSheet(fallbackToAdd = false) {
    const target = fallbackToAdd
      ? addButtonRef.current
      : (session?.returnFocusTo ?? addButtonRef.current);
    pendingFocusRef.current = target?.isConnected
      ? target
      : addButtonRef.current;
    setSession(null);
    setSaveError(null);
  }

  function openCreate(trigger: HTMLElement | null) {
    const empty: MealDraft = { label: '', description: '', is_active: true };
    setSaveError(null);
    setDraft(empty);
    setSession({
      mode: 'create',
      clientId: crypto.randomUUID(),
      original: empty,
      selections: 0,
      returnFocusTo: trigger,
    });
  }

  function openEdit(row: Meal, trigger: HTMLElement | null) {
    const initial: MealDraft = {
      label: row.label,
      description: row.description ?? '',
      is_active: row.is_active,
    };
    setSaveError(null);
    setDraft(initial);
    setSession({
      mode: 'edit',
      optionId: row.id,
      clientId: row.id,
      original: initial,
      expected: {
        label: row.label,
        description: row.description,
        is_active: row.is_active,
      },
      selections: selectionCounts[row.id] ?? 0,
      returnFocusTo: trigger,
    });
  }

  async function runAction(
    payload: Change,
    notice: string,
    fallbackToAdd = false,
  ) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setSaveError(null);
    const res = await onCommit(payload, notice);
    busyRef.current = false;
    setBusy(false);
    if (!res.ok) {
      setSaveError(res.error ?? 'Could not save. Refresh and try again.');
      return;
    }
    closeSheet(fallbackToAdd);
  }

  function handleSubmit() {
    if (!session) return;
    if (!draft.label.trim()) {
      setSaveError('Label is required.');
      return;
    }
    const payload: Change =
      session.mode === 'edit'
        ? {
            kind: 'meal',
            event: eventId,
            option: session.optionId,
            value: draft,
            expected: session.expected,
          }
        : {
            kind: 'meal',
            event: eventId,
            clientId: session.clientId,
            value: draft,
          };
    void runAction(payload, `Meal option saved for ${eventTitle}.`);
  }

  function handleRemove() {
    if (!session || session.mode !== 'edit' || !session.optionId) return;
    if (!confirm(removePrompt(session.original.label, session.selections))) {
      return;
    }
    void runAction(
      {
        kind: 'removeMeal',
        event: eventId,
        option: session.optionId,
        expected: session.expected,
      },
      `Meal option deleted for ${eventTitle}.`,
      true,
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-muted-foreground min-w-44 flex-1 text-sm">
            {eventTitle} only · {rows.length} saved
          </span>
          <Button
            ref={addButtonRef}
            type="button"
            variant="outline"
            onClick={(e) => openCreate(e.currentTarget)}>
            <Plus data-icon="inline-start" />
            Add meal option
          </Button>
        </div>

        {rows.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No meal options yet. Add meal options so guests can choose when they
            RSVP.
          </p>
        ) : (
          <MealsList
            key={rows
              .map((row) => row.id)
              .sort()
              .join(',')}
            weddingId={weddingId}
            eventId={eventId}
            rows={rows}
            selectionCounts={selectionCounts}
            onEdit={openEdit}
          />
        )}

        <Sheet
          open={session !== null}
          onOpenChange={(next, info) => {
            if (next) return;
            if (busyRef.current) {
              info.cancel();
              return;
            }
            if (
              session &&
              isMealDirty(draft, session.original) &&
              !confirm('Discard your changes?')
            ) {
              info.cancel();
              return;
            }
            closeSheet();
          }}>
          <SheetContent
            finalFocus="none"
            className="data-[side=right]:w-full motion-reduce:transition-none">
            <SheetHeader>
              <SheetTitle>
                {session?.mode === 'edit'
                  ? 'Edit meal option'
                  : 'Add meal option'}
              </SheetTitle>
              <SheetDescription>{eventTitle} only</SheetDescription>
            </SheetHeader>
            {session && (
              <MealSheetForm
                session={session}
                eventTitle={eventTitle}
                draft={draft}
                error={saveError}
                busy={busy}
                onChange={setDraft}
                onSubmit={handleSubmit}
                onRemove={handleRemove}
              />
            )}
          </SheetContent>
        </Sheet>
      </div>
    </MotionConfig>
  );
}
