'use client';

import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { Pencil, Plus, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Empty, EmptyDescription } from '@/components/ui/empty';
import { toast } from '@/components/ui/toast';
import {
  CompactReorderArrows,
  CompactReorderHandle,
  CompactReorderHelp,
  CompactReorderItem,
  CompactReorderRoot,
  compactReorderStyles,
} from '@/components/compact-reorder';
import { useSerializedOrder } from '@/components/content/use-serialized-order';
import { sections, type RundownItem } from '@/lib/events/schema';
import { cn } from '@/lib/utils';
import type { Occasion } from './types';
import {
  deleteRundownItem,
  reorderRundownItems,
  saveRundownItem,
} from './rundown-actions';
import {
  RundownDiscardAlert,
  RundownItemSheet,
  RundownRemoveAlert,
  draftFromRundownItem,
  draftToRundownPayload,
  emptyRundownDraft,
  isRundownDraftEqual,
  validateRundownDraft,
  type RundownConflict,
  type RundownDraft,
  type RundownFieldErrors,
} from './rundown-sheet';

const NOTICE_ID = 'event-editor';

function formatTimeRange(item: RundownItem): string {
  return [item.start_time, item.end_time].filter(Boolean).join(' – ');
}

function RundownRow({
  item,
  index,
  total,
  active,
  helpId,
  onEdit,
}: {
  item: RundownItem;
  index: number;
  total: number;
  active: boolean;
  helpId: string;
  onEdit: (item: RundownItem, trigger: HTMLElement) => void;
}) {
  return (
    <CompactReorderItem
      value={item.id}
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
          value={item.id}
          name={item.title}
          describedBy={helpId}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-4">
          <span className="text-muted-foreground text-xs tabular-nums sm:w-28 sm:shrink-0 sm:text-sm">
            {formatTimeRange(item)}
          </span>
          <div className="min-w-0">
            <p className="font-medium wrap-anywhere">{item.title}</p>
            {item.description && (
              <p className="text-muted-foreground truncate text-xs">
                {item.description}
              </p>
            )}
          </div>
        </div>
        <div className={cn(compactReorderStyles.controls, 'flex items-center')}>
          <CompactReorderArrows
            value={item.id}
            name={item.title}
            index={index}
            total={total}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Edit ${item.title}`}
            onClick={(e) => onEdit(item, e.currentTarget)}>
            <Pencil aria-hidden="true" />
          </Button>
        </div>
      </motion.div>
    </CompactReorderItem>
  );
}

function RundownList({
  items,
  weddingId,
  occasionId,
  onItemsSync,
  onEdit,
}: {
  items: RundownItem[];
  weddingId: string;
  occasionId: string;
  onItemsSync: (next: RundownItem[]) => void;
  onEdit: (item: RundownItem, trigger: HTMLElement) => void;
}) {
  const helpId = useId();
  const byId = new Map(items.map((item) => [item.id, item]));
  const ids = items.map((item) => item.id);

  const persist = useCallback(
    async (nextIds: string[]) => {
      const res = await reorderRundownItems(weddingId, occasionId, nextIds);
      if (!res.ok) return res.message;
      onItemsSync(res.items);
      return null;
    },
    [weddingId, occasionId, onItemsSync],
  );

  const { order, change, undo, message, failed } = useSerializedOrder(
    ids,
    persist,
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col gap-3 has-data-moving:**:data-rundown-order-status:invisible">
        <CompactReorderHelp id={helpId} />
        <CompactReorderRoot
          aria-label="Rundown"
          value={order}
          onValueChange={change}
          getLabel={(key) => byId.get(key)?.title ?? key}>
          {({ order: currentOrder, active }) => (
            <ol
              aria-label="Rundown"
              className="bg-card divide-y overflow-clip rounded-xl border">
              {currentOrder.map((id, index) => {
                const item = byId.get(id);
                if (!item) return null;
                return (
                  <RundownRow
                    key={id}
                    item={item}
                    index={index}
                    total={currentOrder.length}
                    active={active === id}
                    helpId={helpId}
                    onEdit={onEdit}
                  />
                );
              })}
            </ol>
          )}
        </CompactReorderRoot>

        <div
          data-rundown-order-status
          className="flex min-h-8 flex-wrap items-center justify-between gap-2 text-sm">
          <span
            role="status"
            className={cn(
              'text-muted-foreground text-xs',
              failed && 'text-destructive',
            )}>
            {message}
          </span>
          {undo && (
            <Button type="button" variant="outline" size="sm" onClick={undo}>
              <Undo2 data-icon="inline-start" />
              Undo
            </Button>
          )}
        </div>
      </div>
    </MotionConfig>
  );
}

function RundownEditor({
  weddingId,
  event,
  initialItems,
}: {
  weddingId: string;
  event: Occasion;
  initialItems: RundownItem[];
}) {
  const [items, setItems] = useState<RundownItem[]>(() => initialItems);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<RundownItem | null>(null);
  const [baseline, setBaseline] = useState<RundownDraft>(emptyRundownDraft);
  const [draft, setDraft] = useState<RundownDraft>(emptyRundownDraft);
  const [errors, setErrors] = useState<RundownFieldErrors>({});
  const [errorBanner, setErrorBanner] = useState('');
  const [conflict, setConflict] = useState<RundownConflict | null>(null);
  const [busy, setBusy] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removeError, setRemoveError] = useState('');

  const addButtonRef = useRef<HTMLButtonElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(
    () => () => {
      setSheetOpen(false);
      setDiscardOpen(false);
      setRemoveOpen(false);
    },
    [],
  );

  function restoreFocus(fallbackToAdd = false) {
    const target = fallbackToAdd
      ? addButtonRef.current
      : (returnFocusRef.current ?? addButtonRef.current);
    returnFocusRef.current = null;
    if (target?.isConnected) target.focus();
    else addButtonRef.current?.focus();
  }

  function openSheet(item: RundownItem | null, trigger: HTMLElement) {
    returnFocusRef.current = trigger;
    const nextDraft = item ? draftFromRundownItem(item) : emptyRundownDraft();
    setEditing(item);
    setBaseline(nextDraft);
    setDraft(nextDraft);
    setErrors({});
    setErrorBanner('');
    setConflict(null);
    setRemoveError('');
    setSheetOpen(true);
  }

  function closeSheet(fallbackToAdd = false) {
    setSheetOpen(false);
    setDiscardOpen(false);
    setRemoveOpen(false);
    setConflict(null);
    setErrorBanner('');
    setErrors({});
    queueMicrotask(() => restoreFocus(fallbackToAdd));
  }

  function handleSheetOpenChange(next: boolean) {
    if (next) return;
    if (!isRundownDraftEqual(draft, baseline)) {
      setDiscardOpen(true);
      return;
    }
    closeSheet(false);
  }

  function handleFieldChange(patch: Partial<RundownDraft>) {
    setDraft((prev) => ({ ...prev, ...patch }));
    setErrors((prev) => ({
      ...prev,
      ...(patch.title !== undefined ? { title: undefined } : {}),
      ...(patch.start_time !== undefined ? { start_time: undefined } : {}),
      ...(patch.end_time !== undefined ? { end_time: undefined } : {}),
    }));
    setErrorBanner('');
  }

  async function submitWithExpected(expected: RundownItem | null) {
    const fieldErrors = validateRundownDraft(draft);
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      return;
    }
    setBusy(true);
    setErrorBanner('');
    const payload = draftToRundownPayload(draft);
    const res = await saveRundownItem(weddingId, event.id, payload, expected);
    setBusy(false);

    if (res.ok) {
      setItems(res.items);
      toast.success(`${payload.title} saved.`, {
        id: NOTICE_ID,
        duration: 3000,
      });
      closeSheet(false);
      return;
    }
    if (res.code === 'conflict') {
      if (res.items) setItems(res.items);
      setConflict({ message: res.message, latest: res.latest ?? null });
      return;
    }
    setErrorBanner(res.message);
  }

  async function handleConfirmRemove() {
    if (!editing) return;
    setBusy(true);
    setRemoveError('');
    const res = await deleteRundownItem(
      weddingId,
      event.id,
      editing.id,
      editing,
    );
    setBusy(false);

    if (res.ok) {
      setItems(res.items);
      toast.success(`${editing.title} removed.`, {
        id: NOTICE_ID,
        duration: 3000,
      });
      closeSheet(true);
      return;
    }
    if (res.code === 'conflict') {
      if (res.items) setItems(res.items);
      setRemoveOpen(false);
      setConflict({ message: res.message, latest: res.latest ?? null });
      return;
    }
    setRemoveError(res.message);
  }

  function handleLoadLatest() {
    if (!conflict?.latest) return;
    const latestDraft = draftFromRundownItem(conflict.latest);
    setEditing(conflict.latest);
    setBaseline(latestDraft);
    setDraft(latestDraft);
    setConflict(null);
    setErrors({});
    setErrorBanner('');
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-muted-foreground min-w-44 flex-1 text-sm">
          {event.title} only · {items.length} saved
        </span>
        <Button
          ref={addButtonRef}
          type="button"
          variant="outline"
          size="sm"
          onClick={(e) => openSheet(null, e.currentTarget)}>
          <Plus data-icon="inline-start" />
          Add rundown item
        </Button>
      </div>

      {items.length === 0 ? (
        <Empty className="border">
          <EmptyDescription>
            No rundown activities yet. Add the first activity to build the
            schedule for {event.title}.
          </EmptyDescription>
        </Empty>
      ) : (
        <RundownList
          key={items
            .map((item) => item.id)
            .sort()
            .join(',')}
          items={items}
          weddingId={weddingId}
          occasionId={event.id}
          onItemsSync={setItems}
          onEdit={(item, trigger) => openSheet(item, trigger)}
        />
      )}

      <RundownItemSheet
        open={sheetOpen}
        isEditing={Boolean(editing)}
        eventTitle={event.title}
        draft={draft}
        errors={errors}
        errorBanner={errorBanner}
        conflict={conflict}
        busy={busy}
        onOpenChange={handleSheetOpenChange}
        onChange={handleFieldChange}
        onSubmit={() => void submitWithExpected(editing)}
        onRequestRemove={() => {
          setRemoveError('');
          setRemoveOpen(true);
        }}
        onLoadLatest={handleLoadLatest}
        onOverwrite={() => void submitWithExpected(conflict?.latest ?? null)}
      />

      <RundownDiscardAlert
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        onConfirm={() => closeSheet(false)}
      />

      <RundownRemoveAlert
        open={removeOpen}
        title={editing?.title ?? 'activity'}
        busy={busy}
        error={removeError}
        onOpenChange={setRemoveOpen}
        onConfirm={() => void handleConfirmRemove()}
      />
    </div>
  );
}

export function Rundown({
  weddingId,
  event,
}: {
  weddingId: string;
  event: Occasion;
}) {
  const parsed = sections.rundown_items.safeParse(event.rundown_items);
  if (!parsed.success) {
    return <p role="alert">Invalid rundown data. Editing disabled.</p>;
  }
  return (
    <RundownEditor
      weddingId={weddingId}
      event={event}
      initialItems={parsed.data}
    />
  );
}
