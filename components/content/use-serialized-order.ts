'use client';

import { useEffect, useRef, useState } from 'react';

type SaveJob = {
  order: string[];
  previous: string[] | null;
};

function sameOrder(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((key, index) => key === b[index]);
}

export function useSerializedOrder(
  initialOrder: string[],
  persist: (order: string[]) => Promise<string | null>,
) {
  const initialKey = initialOrder.join(',');
  const [savedState, setSavedState] = useState<{
    sourceKey: string;
    order: string[];
  }>(() => ({ sourceKey: initialKey, order: initialOrder }));
  const [previous, setPrevious] = useState<string[] | null>(null);
  const [queue, setQueue] = useState<SaveJob[]>([]);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);

  const persistRef = useRef(persist);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    persistRef.current = persist;
  }, [persist]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const saved =
    queue.length === 0 && savedState.sourceKey !== initialKey
      ? initialOrder
      : savedState.order;
  const head = queue[0];
  const latest = queue.at(-1);
  const order = latest?.order ?? saved;
  const undoTarget = latest ? latest.previous : previous;

  useEffect(() => {
    if (!head || inFlightRef.current) return;
    inFlightRef.current = true;

    async function run(job: SaveJob) {
      let error: string | null;
      try {
        error = await persistRef.current(job.order);
      } catch {
        error = 'Save failed.';
      }
      if (!mountedRef.current) return;
      inFlightRef.current = false;

      if (error) {
        setFailed(true);
        setMessage('Save failed. Last saved order restored.');
        setQueue([]);
        return;
      }

      setSavedState({ sourceKey: initialKey, order: job.order });
      setPrevious(job.previous);
      setFailed(false);
      setMessage(job.previous ? 'Order saved' : 'Move undone');
      setQueue((rest) => rest.slice(1));
    }

    void run(head);
  }, [head, initialKey]);

  function enqueue(nextOrder: string[], before: string[] | null) {
    if (sameOrder(nextOrder, order)) return;
    setFailed(false);
    setQueue((rest) => [...rest, { order: nextOrder, previous: before }]);
  }

  return {
    order,
    change: (nextOrder: string[]) => enqueue(nextOrder, order),
    undo: undoTarget ? () => enqueue(undoTarget, null) : null,
    message: head ? 'Saving…' : message,
    failed: !head && failed,
  };
}
