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
  adminAdjustCreditsAction,
  adminOverrideWeddingSlugAction,
  adminRecordPaymentAdjustmentAction,
  adminUpdateWeddingLifecycleAction,
} from '@/app/(saas)/(admin)/admin/weddings/actions';
import {
  collectSlugOverrideTags,
  collectWeddingLifecycleTags,
} from '@/lib/admin/wedding-tags';
import {
  filterAdminUsers,
  filterAdminWeddings,
  type AdminUserRecord,
  type AdminWeddingRecord,
} from '@/lib/admin/weddings';

const ADMIN_ID = '019c0000-0000-7000-8000-000000000999';
const USER_ID = '019c0000-0000-7000-8000-000000000101';
const WEDDING_ID = '019c0000-0000-7000-8000-000000000202';
const ORDER_ID = '019c0000-0000-7000-8000-000000000303';
const VERSION_ID = '019c0000-0000-7000-8000-000000000404';
const DESIGN_ID = '019c0000-0000-7000-8000-000000000505';

describe('Weddings & Users pure helpers', () => {
  it('collects wedding and dual wedding-slug tags on slug override', () => {
    expect(collectSlugOverrideTags(WEDDING_ID, 'old-slug', 'new-slug')).toEqual(
      [
        cacheTags.wedding(WEDDING_ID),
        cacheTags.weddingSlug('old-slug'),
        cacheTags.weddingSlug('new-slug'),
      ],
    );
  });

  it('collects wedding, slug, design-version, and gallery tags on lifecycle changes', () => {
    expect(
      collectWeddingLifecycleTags({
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

  it('filters weddings by query, status, and paid state', () => {
    const weddings: AdminWeddingRecord[] = [
      {
        id: WEDDING_ID,
        slug: 'rina-budi',
        status: 'published',
        is_paid: true,
        starter_credits_remaining: 5,
        published_design_version_id: VERSION_ID,
        published_at: '2026-04-01T10:00:00Z',
        created_at: '2026-03-01T10:00:00Z',
        owner_id: USER_ID,
        owner_name: 'Rina Putri',
        owner_email: 'rina@example.com',
        owner_wallet_credits: 12,
      },
      {
        id: '019c0000-0000-7000-8000-000000000203',
        slug: 'dina-arif',
        status: 'draft',
        is_paid: false,
        starter_credits_remaining: 3,
        published_design_version_id: null,
        published_at: null,
        created_at: '2026-03-02T10:00:00Z',
        owner_id: '019c0000-0000-7000-8000-000000000102',
        owner_name: 'Dina Sari',
        owner_email: 'dina@example.com',
        owner_wallet_credits: 0,
      },
    ];

    expect(
      filterAdminWeddings(weddings, {
        query: 'rina@example',
        status: 'published',
        paid: 'paid',
      }).map((w) => w.slug),
    ).toEqual(['rina-budi']);

    expect(
      filterAdminWeddings(weddings, {
        query: '',
        status: 'all',
        paid: 'unpaid',
      }).map((w) => w.slug),
    ).toEqual(['dina-arif']);
  });

  it('filters users by display name or email', () => {
    const users: AdminUserRecord[] = [
      {
        id: USER_ID,
        display_name: 'Rina Putri',
        email: 'rina@example.com',
        wallet_credits_balance: 12,
        created_at: '2026-03-01T10:00:00Z',
        wedding_count: 1,
      },
      {
        id: '019c0000-0000-7000-8000-000000000102',
        display_name: 'Budi Santoso',
        email: 'budi@example.com',
        wallet_credits_balance: 0,
        created_at: '2026-03-02T10:00:00Z',
        wedding_count: 0,
      },
    ];

    expect(filterAdminUsers(users, 'santoso').map((u) => u.id)).toEqual([
      '019c0000-0000-7000-8000-000000000102',
    ]);
  });
});

describe('Weddings, Users & Credits Admin Server Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects non-admin callers on adminAdjustCreditsAction', async () => {
    mocks.requireSaasAdmin.mockRejectedValue(
      new Error('Forbidden: SaaS Admin access required'),
    );

    const result = await adminAdjustCreditsAction({
      bucket: 'user_wallet',
      delta: 10,
      reason: 'admin_grant',
      note: 'Support goodwill',
      userId: USER_ID,
    });

    expect(result).toEqual({
      ok: false,
      error: 'Forbidden: SaaS Admin access required',
    });
  });

  it('grants AI credits via admin_adjust_user_credits RPC and invalidates wedding cache when scoped', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [
        { transaction_id: 'tx-1', payment_history_id: 'ph-1', new_balance: 15 },
      ],
      error: null,
    });
    mocks.requireSaasAdmin.mockResolvedValue({
      user: { id: ADMIN_ID, app_metadata: { is_saas_admin: true } },
      supabase: { rpc },
    });

    const result = await adminAdjustCreditsAction({
      bucket: 'wedding_starter',
      delta: 5,
      reason: 'admin_grant',
      note: 'Bonus starter credits',
      weddingId: WEDDING_ID,
    });

    expect(result).toEqual({ ok: true, newBalance: 15 });
    expect(rpc).toHaveBeenCalledWith('admin_adjust_user_credits', {
      p_bucket: 'wedding_starter',
      p_delta: 5,
      p_reason: 'admin_grant',
      p_note: 'Bonus starter credits',
      p_user_id: undefined,
      p_wedding_id: WEDDING_ID,
      p_recorded_by: ADMIN_ID,
    });
    expect(mocks.invalidateImmediate).toHaveBeenCalledWith([
      cacheTags.wedding(WEDDING_ID),
    ]);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it('records a payment revert via admin_record_payment_adjustment and invalidates live wedding and gallery tags', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [
        {
          payment_history_id: 'ph-2',
          wedding_id: WEDDING_ID,
          wedding_slug: 'rina-budi',
          billing_order_id: ORDER_ID,
        },
      ],
      error: null,
    });
    const supabase = {
      rpc,
      from: vi.fn((table: string) => {
        if (table === 'weddings') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { published_design_version_id: VERSION_ID },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'designs') {
          return {
            select: () => ({
              eq: vi.fn().mockResolvedValue({
                data: [{ id: DESIGN_ID }],
                error: null,
              }),
            }),
          };
        }
        throw new Error(`Unexpected table: ${table}`);
      }),
    };
    mocks.requireSaasAdmin.mockResolvedValue({
      user: { id: ADMIN_ID, app_metadata: { is_saas_admin: true } },
      supabase,
    });

    const result = await adminRecordPaymentAdjustmentAction({
      entryType: 'refund',
      amountIdr: -99000,
      paymentMethod: 'bank_transfer',
      adminNotes: 'Full refund per WhatsApp ticket #42',
      weddingId: WEDDING_ID,
      billingOrderId: ORDER_ID,
      markOrderRefunded: true,
      revertWeddingUnpaid: true,
    });

    expect(result).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith('admin_record_payment_adjustment', {
      p_entry_type: 'refund',
      p_amount_idr: -99000,
      p_payment_method: 'bank_transfer',
      p_admin_notes: 'Full refund per WhatsApp ticket #42',
      p_wedding_id: WEDDING_ID,
      p_billing_order_id: ORDER_ID,
      p_reference_code: undefined,
      p_mark_order_refunded: true,
      p_revert_wedding_unpaid: true,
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

  it('unpublishes a wedding and immediately invalidates wedding, slug, version, and gallery tags', async () => {
    const updateEq = vi.fn().mockResolvedValue({ error: null });
    const supabase = {
      from: vi.fn((table: string) => {
        if (table === 'weddings') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: WEDDING_ID,
                    slug: 'rina-budi',
                    published_design_version_id: VERSION_ID,
                  },
                  error: null,
                }),
              }),
            }),
            update: vi.fn(() => ({ eq: updateEq })),
          };
        }
        if (table === 'designs') {
          return {
            select: () => ({
              eq: vi.fn().mockResolvedValue({
                data: [{ id: DESIGN_ID }],
                error: null,
              }),
            }),
          };
        }
        throw new Error(`Unexpected table: ${table}`);
      }),
    };
    mocks.requireSaasAdmin.mockResolvedValue({
      user: { id: ADMIN_ID, app_metadata: { is_saas_admin: true } },
      supabase,
    });

    const result = await adminUpdateWeddingLifecycleAction({
      weddingId: WEDDING_ID,
      status: 'unpublished',
    });

    expect(result).toEqual({ ok: true });
    expect(mocks.invalidateImmediate).toHaveBeenCalledWith([
      cacheTags.wedding(WEDDING_ID),
      cacheTags.weddingSlug('rina-budi'),
      cacheTags.designVersion(VERSION_ID),
      cacheTags.gallery(),
      cacheTags.galleryDesign(DESIGN_ID),
    ]);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it('overrides a locked slug and immediately invalidates both old and new wedding-slug tags', async () => {
    const updateFn = vi.fn(() => ({
      eq: vi.fn().mockResolvedValue({ error: null }),
    }));
    const supabase = {
      from: vi.fn(() => ({
        select: () => ({
          eq: () => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: WEDDING_ID, slug: 'rina-budi' },
              error: null,
            }),
          }),
        }),
        update: updateFn,
      })),
    };
    mocks.requireSaasAdmin.mockResolvedValue({
      user: { id: ADMIN_ID, app_metadata: { is_saas_admin: true } },
      supabase,
    });

    const result = await adminOverrideWeddingSlugAction({
      weddingId: WEDDING_ID,
      newSlug: 'rina-and-budi-2026',
    });

    expect(result).toEqual({
      ok: true,
      oldSlug: 'rina-budi',
      newSlug: 'rina-and-budi-2026',
    });
    expect(updateFn).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'rina-and-budi-2026' }),
    );
    expect(mocks.invalidateImmediate).toHaveBeenCalledWith([
      cacheTags.wedding(WEDDING_ID),
      cacheTags.weddingSlug('rina-budi'),
      cacheTags.weddingSlug('rina-and-budi-2026'),
    ]);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it('returns a clear error when overriding a slug to a duplicate slug', async () => {
    const supabase = {
      from: vi.fn(() => ({
        select: () => ({
          eq: () => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: WEDDING_ID, slug: 'rina-budi' },
              error: null,
            }),
          }),
        }),
        update: vi.fn(() => ({
          eq: vi.fn().mockResolvedValue({
            error: { code: '23505', message: 'duplicate key value' },
          }),
        })),
      })),
    };
    mocks.requireSaasAdmin.mockResolvedValue({
      user: { id: ADMIN_ID, app_metadata: { is_saas_admin: true } },
      supabase,
    });

    const result = await adminOverrideWeddingSlugAction({
      weddingId: WEDDING_ID,
      newSlug: 'taken-slug',
    });

    expect(result).toEqual({
      ok: false,
      error: 'That slug is already in use by another Wedding.',
    });
    expect(mocks.invalidateImmediate).not.toHaveBeenCalled();
  });
});
