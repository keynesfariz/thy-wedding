import { beforeEach, describe, expect, it, vi } from 'vitest';

const serverFromMock = vi.fn();
const adminFromMock = vi.fn();

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({
    from: (...args: unknown[]) => serverFromMock(...args),
  }),
}));

vi.mock('@/lib/supabase/admin', () => ({
  createSupabaseAdminClient: () => ({
    from: (...args: unknown[]) => adminFromMock(...args),
  }),
}));

import { loadWeddingBillingData } from '@/lib/billing/wedding-data';

const WEDDING_ID = '01900000-0000-7000-8000-000000000001';

const DEFAULT_TABLES: Record<string, unknown[]> = {
  pricing_catalog: [
    {
      code: 'base_wedding',
      item_type: 'base_wedding',
      label: 'Base Wedding Invitation',
      description: null,
      price_idr: 149000,
      credits_granted: 0,
      is_active: true,
    },
    {
      code: 'feature_wishes',
      item_type: 'feature',
      label: 'Wedding Wishes',
      description: null,
      price_idr: 45000,
      credits_granted: 0,
      is_active: true,
    },
  ],
  wedding_features: [
    {
      feature_key: 'wishes',
      is_paid_feature: true,
      enabled: true,
      billing_status: 'pending_verification',
    },
  ],
  designs: [],
  wedding_design_entitlements: [],
  billing_orders: [
    {
      id: 'ord-paid',
      order_kind: 'initial_publish',
      status: 'paid',
      total_idr: 99000,
      transfer_reference: 'BCA-OLD',
      couple_note: null,
      submitted_at: '2026-12-10T10:00:00Z',
      paid_at: '2026-12-10T11:00:00Z',
      created_at: '2026-12-10T10:00:00Z',
      billing_order_items: [
        {
          id: 'item-base',
          item_type: 'base_wedding',
          catalog_code: 'base_wedding',
          feature_key: null,
          design_id: null,
          label_snapshot: 'Base Wedding Invitation',
          unit_price_idr: 99000,
          credits_granted: 0,
        },
      ],
    },
    {
      id: 'ord-pending',
      order_kind: 'delta_upgrade',
      status: 'pending_verification',
      total_idr: 29000,
      transfer_reference: 'QRIS-PEND',
      couple_note: null,
      submitted_at: '2026-12-12T10:00:00Z',
      paid_at: null,
      created_at: '2026-12-12T10:00:00Z',
      billing_order_items: [
        {
          id: 'item-wishes',
          item_type: 'feature',
          catalog_code: 'feature_wishes',
          feature_key: 'wishes',
          design_id: null,
          label_snapshot: 'Wedding Wishes',
          unit_price_idr: 29000,
          credits_granted: 0,
        },
      ],
    },
  ],
  payment_histories: [
    {
      id: 'rcpt-1',
      billing_order_id: 'ord-paid',
      entry_type: 'payment',
      amount_idr: 99000,
      payment_method: 'bank_transfer',
      reference_code: 'MUTASI-1',
      admin_notes: 'Verified',
      recorded_at: '2026-12-10T11:00:00Z',
    },
  ],
};

function queryResult(
  data: unknown,
  record: { eqs: [string, unknown][]; neqs: [string, unknown][] },
) {
  const chain: Record<string, unknown> = {};
  const self = () => chain;
  chain.select = vi.fn(self);
  chain.eq = vi.fn((col: string, val: unknown) => {
    record.eqs.push([col, val]);
    return chain;
  });
  chain.neq = vi.fn((col: string, val: unknown) => {
    record.neqs.push([col, val]);
    return chain;
  });
  chain.in = vi.fn(self);
  chain.gt = vi.fn(self);
  chain.order = vi.fn(self);
  chain.maybeSingle = vi.fn(self);
  chain.throwOnError = vi.fn().mockResolvedValue({ data });
  return chain;
}

function setupTables() {
  const calls: {
    table: string;
    eqs: [string, unknown][];
    neqs: [string, unknown][];
  }[] = [];

  serverFromMock.mockImplementation((table: string) => {
    const record = {
      table,
      eqs: [] as [string, unknown][],
      neqs: [] as [string, unknown][],
    };
    calls.push(record);
    return queryResult(DEFAULT_TABLES[table] ?? [], record);
  });

  return calls;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('loadWeddingBillingData server boundaries', () => {
  it('never queries payment_histories for non-owners and returns empty receipt list', async () => {
    const calls = setupTables();

    const data = await loadWeddingBillingData(
      { id: WEDDING_ID, is_paid: true, status: 'published' },
      'editor',
    );

    expect(data.paymentHistories).toEqual([]);
    expect(calls.some((c) => c.table === 'payment_histories')).toBe(false);
    const ordersCall = calls.find((c) => c.table === 'billing_orders');
    expect(ordersCall?.eqs).toContainEqual(['wedding_id', WEDDING_ID]);
    expect(ordersCall?.neqs).toContainEqual(['order_kind', 'credit_topup']);
  });

  it('loads owner receipts scoped to the wedding with billingOrderId and preserves stored past/pending prices', async () => {
    const calls = setupTables();

    const data = await loadWeddingBillingData(
      { id: WEDDING_ID, is_paid: true, status: 'published' },
      'owner',
    );

    const paymentsCall = calls.find((c) => c.table === 'payment_histories');
    expect(paymentsCall?.eqs).toContainEqual(['wedding_id', WEDDING_ID]);
    expect(data.paymentHistories).toHaveLength(1);
    expect(data.paymentHistories[0]?.billingOrderId).toBe('ord-paid');

    expect(data.checkout.totalPaidIdr).toBe(99000);
    expect(data.checkout.pendingIdr).toBe(29000);
  });
});
