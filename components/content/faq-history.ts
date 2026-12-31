import { useState } from 'react';
import {
  deleteFaqItem,
  reorderFaqItems,
  saveFaqItem,
} from '@/lib/content/faq-actions';
import type { FaqItem } from './faqs';

type Snapshot = { rows: FaqItem[]; changedId?: string };
type Direction = 'undo' | 'redo' | 'record';

class ItemRejected extends Error {
  constructor(result: { code: string; message: string }) {
    super(result.message);
    this.uncertain = result.code === 'error';
  }
  readonly uncertain: boolean;
}

async function writeItem(
  weddingId: string,
  id: string,
  target?: FaqItem,
  current?: FaqItem,
) {
  const expectedUpdatedAt = current?.updated_at ?? null;
  if (!target) {
    const result = await deleteFaqItem(weddingId, { id, expectedUpdatedAt });
    if (!result.ok) throw new ItemRejected(result);
    return;
  }
  const { question, answer, category, occasion_id } = target;
  const result = await saveFaqItem(weddingId, {
    id,
    question,
    answer,
    category,
    occasion_id,
    expectedUpdatedAt,
  });
  if (!result.ok) throw new ItemRejected(result);
  return result.item;
}

// A recreated FAQ is appended by the server. Reordering is a separate write.
async function applyItem(weddingId: string, rows: FaqItem[], target: Snapshot) {
  const { changedId } = target;
  if (!changedId) return rows;
  const current = rows.find((row) => row.id === changedId);
  const next = target.rows.find((row) => row.id === changedId);
  const saved = await writeItem(weddingId, changedId, next, current);
  if (!saved) return rows.filter((row) => row.id !== changedId);
  if (!current) return [...rows, saved];
  return rows.map((row) => (row.id === changedId ? saved : row));
}

export function useFaqHistory(weddingId: string, initial: FaqItem[]) {
  const [rows, setRows] = useState(initial);
  const [undo, setUndo] = useState<Snapshot[]>([]);
  const [redo, setRedo] = useState<Snapshot[]>([]);
  const [busy, setBusy] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const pending = busy || needsRefresh;
  const [listError, setListError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');

  function record(
    next: FaqItem[],
    changedId?: string,
    direction: Direction = 'record',
  ) {
    const previous = { rows, changedId };
    setRows(next);
    setUndo(
      direction === 'undo' ? undo.slice(0, -1) : [...undo.slice(-49), previous],
    );
    if (direction === 'undo') setRedo([...redo, previous]);
    else setRedo(direction === 'redo' ? redo.slice(0, -1) : []);
  }

  async function apply(target: Snapshot, direction: Direction) {
    if (pending) return;
    setBusy(true);
    setListError(null);
    setStatusMessage('');
    let rollingBack = false;
    try {
      const written = await applyItem(weddingId, rows, target);
      const latest = new Map(written.map((row) => [row.id, row]));
      const updated = target.rows.map((row) => latest.get(row.id)!);
      if (updated.some((row, index) => row !== written[index])) {
        const result = await reorderFaqItems(
          weddingId,
          updated.map((row) => row.id),
        ).catch(() => ({
          ok: false as const,
          code: 'error',
          message:
            'Unable to confirm the new order. Refresh to check your FAQ.',
        }));
        if (!result.ok) {
          rollingBack = true;
          setRows(
            await applyItem(weddingId, written, {
              rows,
              changedId: target.changedId,
            }),
          );
          setNeedsRefresh(result.code !== 'validation');
          setListError(result.message);
          return;
        }
      }
      record(updated, target.changedId, direction);
      setStatusMessage(
        direction === 'record' ? 'FAQ order saved.' : 'FAQ changes saved.',
      );
    } catch (error) {
      setNeedsRefresh(
        rollingBack || !(error instanceof ItemRejected) || error.uncertain,
      );
      setListError(
        error instanceof Error
          ? error.message
          : 'Unable to save changes. Refresh to check your FAQ.',
      );
    } finally {
      setBusy(false);
    }
  }
  return {
    rows,
    pending,
    needsRefresh,
    busy,
    listError,
    setListError,
    statusMessage,
    setStatusMessage,
    record,
    reorder: (rows: FaqItem[], changedId?: string) =>
      apply({ rows, changedId }, 'record'),
    undo: undo.length ? () => apply(undo.at(-1)!, 'undo') : undefined,
    redo: redo.length ? () => apply(redo.at(-1)!, 'redo') : undefined,
  };
}
