type SaveJob = { order: string[]; previous: string[] | null };

type OrderState = {
  sourceKey: string;
  saved: string[];
  previous: string[] | null;
  queue: SaveJob[];
  message: string;
  failed: boolean;
};

function sameOrder(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((key, i) => key === b[i]);
}

export function createOrderState(initialOrder: string[]): OrderState {
  return {
    sourceKey: initialOrder.join(','),
    saved: initialOrder,
    previous: null,
    queue: [],
    message: '',
    failed: false,
  };
}

export function currentOrderView(state: OrderState, initialOrder: string[]) {
  const sourceKey = initialOrder.join(',');
  const saved =
    state.queue.length === 0 && state.sourceKey !== sourceKey
      ? initialOrder
      : state.saved;
  const head = state.queue[0];
  const latest = state.queue.at(-1);
  return {
    sourceKey,
    head,
    order: latest?.order ?? saved,
    undoTarget: latest ? latest.previous : state.previous,
    message: head ? 'Saving…' : state.message,
    failed: !head && state.failed,
  };
}

export function enqueueOrder(
  state: OrderState,
  initialOrder: string[],
  nextOrder: string[],
  previous: string[] | null,
): OrderState {
  const { order } = currentOrderView(state, initialOrder);
  if (sameOrder(nextOrder, order)) return state;
  return {
    ...state,
    failed: false,
    queue: [...state.queue, { order: nextOrder, previous }],
  };
}

export async function runOrderPersist(
  persist: (order: string[]) => Promise<string | null>,
  order: string[],
): Promise<string | null> {
  try {
    return await persist(order);
  } catch {
    return 'Save failed.';
  }
}

export function settleOrderJob(
  state: OrderState,
  sourceKey: string,
  job: SaveJob,
  error: string | null,
): OrderState {
  if (error) {
    return {
      ...state,
      failed: true,
      message: 'Save failed. Last saved order restored.',
      queue: [],
    };
  }
  return {
    sourceKey,
    saved: job.order,
    previous: job.previous,
    queue: state.queue.slice(1),
    failed: false,
    message: job.previous ? 'Order saved' : 'Move undone',
  };
}
