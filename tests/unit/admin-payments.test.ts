import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cacheTags } from '@/lib/cache/tags';

const mocks = vi.hoisted(() => ({
  requireSaasAdmin: vi.fn(),
  invalidateImmediate: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('next/cache', () => ({
  refresh: mocks.refresh,
}));

vi.mock('@/lib/admin/auth', () => ({
  requireSaasAdmin: mocks.requireSaasAdmin,
}));

vi.mock('@/lib/cache/tags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/cache/tags')>();
  return {
    ...actual,
    invalidateImmediate: mocks.invalidateImmediate,
  };
});

import {
  markBillingOrderPaidAction,
  rejectBillingOrderAction,
} from '@/app/(saas)/(admin)/admin/payments/actions';
import { collectOrderInvalidationTags } from '@/lib/admin/payment-tags';
import { normalizeAdminOrder } from '@/lib/admin/payments';

const ORDER_ID = '019c0000-0000-7000-8000-000000000101';
const WEDDING_ID = '019c0000-0000-7000-8000-000000000202';
const VERSION_ID = '019c0000-0000-7000-8000-000000000303';
const DESIGN_ID = '019c0000-0000-7000-8000-000000000404';
const ADMIN_ID = '019c0000-0000-7000-8000-000000000999';

function createSupabaseMock({
  rpcResult,
  publishedVersionId = null,
  orderItems = [],
}: {
  rpcResult: { data: unknown; error: { message: string } | null };
  publishedVersionId?: string | null;
  orderItems?: Array<{ item_type: string; design_id: string | null }>;
}) {
  return {
    rpc: vi.fn().mockResolvedValue(rpcResult),
    from: vi.fn((table: string) => {
      if (table === 'weddings') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: publishedVersionId
                  ? { published_design_version_id: publishedVersionId }
                  : null,
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === 'billing_order_items') {
        return {
          select: () => ({
            eq: vi.fn().mockResolvedValue({
              data: orderItems,
              error: null,
            }),
          }),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    }),
  };
}

describe('normalizeAdminOrder', () => {
  it('attaches buyer display name and resolved buyer email from auth email map', () => {
    const buyerId = '019c0000-0000-7000-8000-000000000777';
    const order = normalizeAdminOrder(
      {
        id: ORDER_ID,
        order_kind: 'initial_publish',
        status: 'pending_verification',
        total_idr: 99000,
        transfer_reference: 'BCA-01',
        couple_note: null,
        submitted_at: '2026-04-10T10:00:00Z',
        paid_at: null,
        created_at: '2026-04-10T10:00:00Z',
        updated_at: '2026-04-10T10:00:00Z',
        buyer_user_id: buyerId,
        wedding_id: WEDDING_ID,
        weddings: { slug: 'rina-budi' },
        profiles: { display_name: 'Rina & Budi' },
        billing_order_items: [],
      },
      new Map([[buyerId, 'rina@example.com']]),
    );

    expect(order.buyer_name).toBe('Rina & Budi');
    expect(order.buyer_email).toBe('rina@example.com');
    expect(order.wedding_slug).toBe('rina-budi');
  });
});

describe('collectOrderInvalidationTags', () => {
  it('returns empty list for credit top-up orders without a wedding', () => {
    expect(
      collectOrderInvalidationTags({
        weddingId: null,
        weddingSlug: null,
        publishedDesignVersionId: null,
        galleryDesignIds: [],
      }),
    ).toEqual([]);
  });

  it('collects wedding, hyphenated wedding-slug, design-version, and gallery tags', () => {
    expect(
      collectOrderInvalidationTags({
        weddingId: WEDDING_ID,
        weddingSlug: 'rina-budi',
        publishedDesignVersionId: VERSION_ID,
        galleryDesignIds: [DESIGN_ID],
      }),
    ).toEqual([
      cacheTags.wedding(WEDDING_ID),
      cacheTags.weddingSlug('rina-budi'),
      cacheTags.designVersion(VERSION_ID),
      cacheTags.gallery(),
      cacheTags.galleryDesign(DESIGN_ID),
    ]);
  });
});

describe('Payment Verification Queue Server Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects non-admin callers on markBillingOrderPaidAction', async () => {
    mocks.requireSaasAdmin.mockRejectedValue(
      new Error('Forbidden: SaaS Admin access required'),
    );

    const result = await markBillingOrderPaidAction({
      orderId: ORDER_ID,
      paymentMethod: 'bank_transfer',
      referenceCode: 'BCA-001',
    });

    expect(result).toEqual({
      ok: false,
      error: 'Forbidden: SaaS Admin access required',
    });
    expect(mocks.invalidateImmediate).not.toHaveBeenCalled();
  });

  it('approves a wedding order via mark_billing_order_paid and invalidates affected cache tags immediately', async () => {
    const supabase = createSupabaseMock({
      rpcResult: {
        data: [
          {
            order_id: ORDER_ID,
            wedding_id: WEDDING_ID,
            wedding_slug: 'rina-budi',
            buyer_user_id: '019c0000-0000-7000-8000-000000000505',
            total_idr: 178000,
            payment_history_id: '019c0000-0000-7000-8000-000000000606',
          },
        ],
        error: null,
      },
      publishedVersionId: VERSION_ID,
      orderItems: [
        { item_type: 'base_wedding', design_id: null },
        { item_type: 'exclusive_upgrade', design_id: DESIGN_ID },
      ],
    });
    mocks.requireSaasAdmin.mockResolvedValue({
      user: { id: ADMIN_ID, app_metadata: { is_saas_admin: true } },
      supabase,
    });

    const result = await markBillingOrderPaidAction({
      orderId: ORDER_ID,
      paymentMethod: 'bank_transfer',
      referenceCode: 'BCA-2026-001',
      adminNotes: 'Verified against BCA statement',
    });

    expect(result).toEqual({ ok: true });
    expect(supabase.rpc).toHaveBeenCalledWith('mark_billing_order_paid', {
      p_order_id: ORDER_ID,
      p_payment_method: 'bank_transfer',
      p_reference_code: 'BCA-2026-001',
      p_admin_notes: 'Verified against BCA statement',
      p_recorded_by: ADMIN_ID,
    });
    expect(mocks.invalidateImmediate).toHaveBeenCalledWith([
      cacheTags.wedding(WEDDING_ID),
      cacheTags.weddingSlug('rina-budi'),
      cacheTags.designVersion(VERSION_ID),
      cacheTags.gallery(),
      cacheTags.galleryDesign(DESIGN_ID),
    ]);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid payment methods on markBillingOrderPaidAction', async () => {
    const supabase = createSupabaseMock({
      rpcResult: { data: [], error: null },
    });
    mocks.requireSaasAdmin.mockResolvedValue({
      user: { id: ADMIN_ID, app_metadata: { is_saas_admin: true } },
      supabase,
    });

    const result = await markBillingOrderPaidAction({
      orderId: ORDER_ID,
      paymentMethod: 'crypto' as 'bank_transfer',
    });

    expect(result.ok).toBe(false);
    expect(supabase.rpc).not.toHaveBeenCalled();
  });

  it('requires an audit reason on rejectBillingOrderAction', async () => {
    const supabase = createSupabaseMock({
      rpcResult: { data: [], error: null },
    });
    mocks.requireSaasAdmin.mockResolvedValue({
      user: { id: ADMIN_ID, app_metadata: { is_saas_admin: true } },
      supabase,
    });

    const result = await rejectBillingOrderAction({
      orderId: ORDER_ID,
      reason: '   ',
    });

    expect(result).toEqual({
      ok: false,
      error: 'An audit reason is required to reject or cancel an order.',
    });
    expect(supabase.rpc).not.toHaveBeenCalled();
  });

  it('rejects a pending order via cancel_or_reject_billing_order and invalidates wedding cache tag', async () => {
    const supabase = createSupabaseMock({
      rpcResult: {
        data: [
          {
            order_id: ORDER_ID,
            wedding_id: WEDDING_ID,
            buyer_user_id: '019c0000-0000-7000-8000-000000000505',
          },
        ],
        error: null,
      },
    });
    mocks.requireSaasAdmin.mockResolvedValue({
      user: { id: ADMIN_ID, app_metadata: { is_saas_admin: true } },
      supabase,
    });

    const result = await rejectBillingOrderAction({
      orderId: ORDER_ID,
      reason: 'Transfer amount did not match order total',
    });

    expect(result).toEqual({ ok: true });
    expect(supabase.rpc).toHaveBeenCalledWith(
      'cancel_or_reject_billing_order',
      {
        p_order_id: ORDER_ID,
        p_reason: 'Transfer amount did not match order total',
      },
    );
    expect(mocks.invalidateImmediate).toHaveBeenCalledWith([
      cacheTags.wedding(WEDDING_ID),
    ]);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });
});
