'use client';

import { useEffect, useRef, useState } from 'react';
import {
  createOrderState,
  currentOrderView,
  enqueueOrder,
  runOrderPersist,
  settleOrderJob,
} from './serialized-order-state';

export function useSerializedOrder(
  initialOrder: string[],
  persist: (order: string[]) => Promise<string | null>,
) {
  const [state, setState] = useState(() => createOrderState(initialOrder));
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

  const { sourceKey, head, order, undoTarget, message, failed } =
    currentOrderView(state, initialOrder);

  useEffect(() => {
    if (!head || inFlightRef.current) return;
    inFlightRef.current = true;
    void runOrderPersist(persistRef.current, head.order).then((error) => {
      if (!mountedRef.current) return;
      inFlightRef.current = false;
      setState((curr) => settleOrderJob(curr, sourceKey, head, error));
    });
  }, [head, sourceKey]);

  return {
    order,
    change: (nextOrder: string[]) =>
      setState((curr) => enqueueOrder(curr, initialOrder, nextOrder, order)),
    undo: undoTarget
      ? () =>
          setState((curr) => enqueueOrder(curr, initialOrder, undoTarget, null))
      : null,
    message,
    failed,
  };
}
