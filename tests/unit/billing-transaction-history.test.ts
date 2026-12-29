import { describe, expect, it } from 'vitest';
import {
  buildBillingOrderHref,
  reconcileTransactionHistory,
  resolveBillingTab,
} from '@/lib/billing/transaction-history';
import type {
  BillingOrderView,
  PaymentHistoryView,
} from '@/lib/billing/wedding-data';

const WEDDING_ID = '01900000-0000-7000-8000-000000000001';

function makeOrder(
  overrides: Partial<BillingOrderView> & { id: string },
): BillingOrderView {
  return {
    orderKind: 'initial_publish',
    status: 'paid',
    totalIdr: 178000,
    transferReference: 'BCA-001',
    coupleNote: null,
    submittedAt: '2026-12-20T10:00:00Z',
    paidAt: '2026-12-20T11:00:00Z',
    createdAt: '2026-12-20T10:00:00Z',
    items: [
      {
        id: `${overrides.id}-item-1`,
        itemType: 'base_wedding',
        labelSnapshot: 'Base Wedding Invitation',
        unitPriceIdr: 99000,
        creditsGranted: 0,
      },
      {
        id: `${overrides.id}-item-2`,
        itemType: 'feature',
        labelSnapshot: 'Smart RSVP',
        unitPriceIdr: 79000,
        creditsGranted: 0,
      },
    ],
    ...overrides,
  };
}

function makeReceipt(
  overrides: Partial<PaymentHistoryView> & { id: string },
): PaymentHistoryView {
  return {
    billingOrderId: null,
    entryType: 'payment',
    amountIdr: 178000,
    paymentMethod: 'bank_transfer',
    referenceCode: 'MUTASI-001',
    adminNotes: 'Verified BCA',
    recordedAt: '2026-12-20T11:00:00Z',
    ...overrides,
  };
}

describe('billing tab and order destination helpers', () => {
  it('routes directly to history when an order param is present and supports legacy orders tab', () => {
    expect(resolveBillingTab(undefined, undefined)).toBe('features');
    expect(resolveBillingTab('checkout', undefined)).toBe('checkout');
    expect(resolveBillingTab('history', undefined)).toBe('history');
    expect(resolveBillingTab('orders', undefined)).toBe('history');
    expect(resolveBillingTab('features', 'ord-123')).toBe('history');
    expect(resolveBillingTab(undefined, 'ord-123')).toBe('history');
    expect(buildBillingOrderHref(WEDDING_ID, 'ord-123')).toBe(
      `/dashboard/weddings/${WEDDING_ID}/billing?tab=history&order=ord-123`,
    );
  });
});

describe('reconcileTransactionHistory', () => {
  it('groups receipts by billing order ID, sorts newest-first, and counts each purchase once', () => {
    const initialOrder = makeOrder({
      id: 'ord-initial',
      orderKind: 'initial_publish',
      status: 'paid',
      totalIdr: 178000,
      submittedAt: '2026-12-20T10:00:00Z',
    });
    const deltaOrder = makeOrder({
      id: 'ord-delta',
      orderKind: 'delta_upgrade',
      status: 'pending_verification',
      totalIdr: 29000,
      submittedAt: '2026-12-22T09:00:00Z',
      paidAt: null,
      items: [
        {
          id: 'item-wishes',
          itemType: 'feature',
          labelSnapshot: 'Wedding Wishes',
          unitPriceIdr: 29000,
          creditsGranted: 0,
        },
      ],
    });
    const creditTopup = makeOrder({
      id: 'ord-credit',
      orderKind: 'credit_topup',
      status: 'paid',
      totalIdr: 49000,
      submittedAt: '2026-12-23T09:00:00Z',
    });
    const paymentReceipt = makeReceipt({
      id: 'rcpt-1',
      billingOrderId: 'ord-initial',
      amountIdr: 178000,
      recordedAt: '2026-12-20T11:00:00Z',
    });

    const result = reconcileTransactionHistory(
      [initialOrder, deltaOrder, creditTopup],
      [paymentReceipt],
    );

    expect(result.entries.map((entry) => entry.id)).toEqual([
      'ord-delta',
      'ord-initial',
    ]);
    expect(result.reconciledNetPaidIdr).toBe(178000);
    expect(result.pendingTotalIdr).toBe(29000);

    const initialEntry = result.entries[1];
    expect(initialEntry?.kind).toBe('order');
    if (initialEntry?.kind === 'order') {
      expect(initialEntry.summaryAmountIdr).toBe(178000);
      expect(initialEntry.receiptsNetIdr).toBe(178000);
      expect(initialEntry.receipts).toHaveLength(1);
    }
  });

  it('preserves missing receipts, multiple receipts, refunds, adjustments, and standalone signed records', () => {
    const orderWithoutReceipt = makeOrder({
      id: 'ord-no-receipt',
      status: 'paid',
      totalIdr: 99000,
      submittedAt: '2026-12-18T10:00:00Z',
    });
    const orderWithRefund = makeOrder({
      id: 'ord-refunded',
      status: 'refunded',
      totalIdr: 178000,
      submittedAt: '2026-12-20T10:00:00Z',
    });
    const splitPaymentA = makeReceipt({
      id: 'rcpt-a',
      billingOrderId: 'ord-refunded',
      entryType: 'payment',
      amountIdr: 100000,
      recordedAt: '2026-12-20T11:00:00Z',
    });
    const splitPaymentB = makeReceipt({
      id: 'rcpt-b',
      billingOrderId: 'ord-refunded',
      entryType: 'payment',
      amountIdr: 78000,
      recordedAt: '2026-12-20T11:30:00Z',
    });
    const partialRefund = makeReceipt({
      id: 'rcpt-refund',
      billingOrderId: 'ord-refunded',
      entryType: 'refund',
      amountIdr: -29000,
      adminNotes: 'Partial feature refund',
      recordedAt: '2026-12-21T12:00:00Z',
    });
    const standaloneAdjustment = makeReceipt({
      id: 'rcpt-standalone',
      billingOrderId: null,
      entryType: 'adjustment',
      amountIdr: -15000,
      paymentMethod: 'bank_transfer',
      adminNotes: 'Goodwill fee waiver',
      recordedAt: '2026-12-22T08:00:00Z',
    });

    const result = reconcileTransactionHistory(
      [orderWithoutReceipt, orderWithRefund],
      [splitPaymentA, splitPaymentB, partialRefund, standaloneAdjustment],
    );

    expect(result.entries.map((entry) => entry.id)).toEqual([
      'rcpt-standalone',
      'ord-refunded',
      'ord-no-receipt',
    ]);
    // 99,000 (paid without receipt) + (100,000 + 78,000 - 29,000) + (-15,000) = 233,000
    expect(result.reconciledNetPaidIdr).toBe(233000);

    expect(result.entries[0]).toMatchObject({
      kind: 'standalone',
      id: 'rcpt-standalone',
      amountIdr: -15000,
    });
    expect(result.entries[1]).toMatchObject({
      kind: 'order',
      id: 'ord-refunded',
      orderTotalIdr: 178000,
      summaryAmountIdr: 149000,
      hasAdjustments: true,
      receipts: [partialRefund, splitPaymentB, splitPaymentA],
    });
    expect(result.entries[2]).toMatchObject({
      kind: 'order',
      id: 'ord-no-receipt',
      receipts: [],
      receiptsNetIdr: null,
      summaryAmountIdr: 99000,
    });
  });
});
