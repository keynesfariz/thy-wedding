import type { OrderStatus } from './types';
import type { BillingOrderView, PaymentHistoryView } from './wedding-data';

export type BillingTab = 'features' | 'checkout' | 'history';

export type ReconciledOrderEntry = {
  kind: 'order';
  id: string;
  billingOrderId: string;
  occurredAt: string;
  orderKind: 'initial_publish' | 'delta_upgrade';
  status: OrderStatus;
  orderTotalIdr: number;
  summaryAmountIdr: number;
  receiptsNetIdr: number | null;
  hasAdjustments: boolean;
  items: BillingOrderView['items'];
  transferReference: string | null;
  coupleNote: string | null;
  submittedAt: string | null;
  paidAt: string | null;
  createdAt: string;
  receipts: PaymentHistoryView[];
  canCancel: boolean;
};

export type StandaloneReceiptEntry = {
  kind: 'standalone';
  id: string;
  billingOrderId: string | null;
  occurredAt: string;
  entryType: string;
  amountIdr: number;
  paymentMethod: string;
  referenceCode: string | null;
  adminNotes: string | null;
  recordedAt: string;
};

type TransactionHistoryEntry = ReconciledOrderEntry | StandaloneReceiptEntry;

export type TransactionHistorySummary = {
  entries: TransactionHistoryEntry[];
  reconciledNetPaidIdr: number;
  pendingTotalIdr: number;
};

export function resolveBillingTab(
  tabParam: string | undefined,
  orderParam: string | undefined,
): BillingTab {
  if (orderParam && orderParam.trim().length > 0) return 'history';
  if (tabParam === 'checkout') return 'checkout';
  if (tabParam === 'history' || tabParam === 'orders') return 'history';
  return 'features';
}

export function buildBillingOrderHref(
  weddingId: string,
  orderId: string,
): string {
  return `/dashboard/weddings/${weddingId}/billing?tab=history&order=${encodeURIComponent(orderId)}`;
}

function compareNewestFirst(
  aTime: string,
  aId: string,
  bTime: string,
  bId: string,
): number {
  const aMs = Date.parse(aTime);
  const bMs = Date.parse(bTime);
  if (!Number.isNaN(aMs) && !Number.isNaN(bMs) && aMs !== bMs) {
    return bMs - aMs;
  }
  if (aTime !== bTime) return bTime.localeCompare(aTime);
  return bId.localeCompare(aId);
}

function buildOrderEntry(
  order: BillingOrderView,
  linkedReceipts: PaymentHistoryView[],
): ReconciledOrderEntry {
  const receipts = [...linkedReceipts].sort((a, b) =>
    compareNewestFirst(a.recordedAt, a.id, b.recordedAt, b.id),
  );
  const receiptsNetIdr =
    receipts.length > 0
      ? receipts.reduce((sum, entry) => sum + entry.amountIdr, 0)
      : null;
  const hasAdjustments = receipts.some(
    (entry) => entry.entryType !== 'payment',
  );
  const summaryAmountIdr =
    hasAdjustments && receiptsNetIdr !== null ? receiptsNetIdr : order.totalIdr;

  return {
    kind: 'order',
    id: order.id,
    billingOrderId: order.id,
    occurredAt: order.submittedAt ?? order.createdAt,
    orderKind:
      order.orderKind === 'delta_upgrade' ? 'delta_upgrade' : 'initial_publish',
    status: order.status,
    orderTotalIdr: order.totalIdr,
    summaryAmountIdr,
    receiptsNetIdr,
    hasAdjustments,
    items: order.items,
    transferReference: order.transferReference,
    coupleNote: order.coupleNote,
    submittedAt: order.submittedAt,
    paidAt: order.paidAt,
    createdAt: order.createdAt,
    receipts,
    canCancel: order.status === 'pending_verification',
  };
}

function buildStandaloneEntry(
  receipt: PaymentHistoryView,
): StandaloneReceiptEntry {
  return {
    kind: 'standalone',
    id: receipt.id,
    billingOrderId: receipt.billingOrderId,
    occurredAt: receipt.recordedAt,
    entryType: receipt.entryType,
    amountIdr: receipt.amountIdr,
    paymentMethod: receipt.paymentMethod,
    referenceCode: receipt.referenceCode,
    adminNotes: receipt.adminNotes,
    recordedAt: receipt.recordedAt,
  };
}

export function reconcileTransactionHistory(
  orders: BillingOrderView[],
  receipts: PaymentHistoryView[],
): TransactionHistorySummary {
  const weddingOrders = orders.filter(
    (order) => order.orderKind !== 'credit_topup',
  );
  const orderIds = new Set(weddingOrders.map((order) => order.id));
  const receiptsByOrder = new Map<string, PaymentHistoryView[]>();
  const standaloneReceipts: PaymentHistoryView[] = [];

  for (const receipt of receipts) {
    if (receipt.billingOrderId && orderIds.has(receipt.billingOrderId)) {
      const list = receiptsByOrder.get(receipt.billingOrderId) ?? [];
      list.push(receipt);
      receiptsByOrder.set(receipt.billingOrderId, list);
    } else {
      standaloneReceipts.push(receipt);
    }
  }

  let reconciledNetPaidIdr = 0;
  let pendingTotalIdr = 0;

  const orderEntries = weddingOrders.map((order) => {
    const entry = buildOrderEntry(order, receiptsByOrder.get(order.id) ?? []);
    if (entry.receiptsNetIdr !== null) {
      reconciledNetPaidIdr += entry.receiptsNetIdr;
    } else if (entry.status === 'paid') {
      reconciledNetPaidIdr += entry.orderTotalIdr;
    }
    if (entry.status === 'pending_verification') {
      pendingTotalIdr += entry.orderTotalIdr;
    }
    return entry;
  });

  const standaloneEntries = standaloneReceipts.map((receipt) => {
    reconciledNetPaidIdr += receipt.amountIdr;
    return buildStandaloneEntry(receipt);
  });

  const entries: TransactionHistoryEntry[] = [
    ...orderEntries,
    ...standaloneEntries,
  ].sort((a, b) => compareNewestFirst(a.occurredAt, a.id, b.occurredAt, b.id));

  return { entries, reconciledNetPaidIdr, pendingTotalIdr };
}
