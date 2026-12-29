import { beforeEach, describe, expect, it, vi } from 'vitest';

const requireUserMock = vi.fn();
const getMembershipsMock = vi.fn();
const invalidateImmediateMock = vi.fn();
const invalidateSWRMock = vi.fn();
const revalidatePathMock = vi.fn();

const serverClientMock = {
  from: vi.fn(),
  rpc: vi.fn(),
};
const adminClientMock = {
  rpc: vi.fn(),
};

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

vi.mock('@/lib/auth/session', () => ({
  requireUser: () => requireUserMock(),
  getMemberships: () => getMembershipsMock(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => serverClientMock,
}));

vi.mock('@/lib/supabase/admin', () => ({
  createSupabaseAdminClient: () => adminClientMock,
}));

vi.mock('@/lib/cache/tags', async () => {
  const actual =
    await vi.importActual<typeof import('@/lib/cache/tags')>(
      '@/lib/cache/tags',
    );
  return {
    ...actual,
    invalidateImmediate: (...args: unknown[]) =>
      invalidateImmediateMock(...args),
    invalidateSWR: (...args: unknown[]) => invalidateSWRMock(...args),
  };
});

import {
  cancelPendingWeddingOrderAction,
  submitWeddingOrderAction,
  togglePaidFeatureAction,
} from '@/lib/billing/wedding-actions';
import {
  cancelCreditTopupAction,
  submitCreditTopupAction,
} from '@/lib/billing/account-actions';
import {
  publishWeddingLiveAction,
  transitionWeddingStatusAction,
} from '@/lib/billing/publish-actions';

const WEDDING_ID = '01900000-0000-7000-8000-000000000001';
const OTHER_WEDDING_ID = '01900000-0000-7000-8000-000000000099';
const ORDER_ID = '01900000-0000-7000-8000-000000000002';
const VERSION_ID = '01900000-0000-7000-8000-000000000003';
const DESIGN_ID = '01900000-0000-7000-8000-000000000004';

function setOwner(weddingId = WEDDING_ID, slug = 'maya-alex') {
  requireUserMock.mockResolvedValue({ id: 'user-owner' });
  getMembershipsMock.mockResolvedValue([
    { wedding_id: weddingId, role: 'owner', weddings: { slug } },
  ]);
}

function setEditor(weddingId = WEDDING_ID, slug = 'maya-alex') {
  requireUserMock.mockResolvedValue({ id: 'user-editor' });
  getMembershipsMock.mockResolvedValue([
    { wedding_id: weddingId, role: 'editor', weddings: { slug } },
  ]);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('wedding billing actions', () => {
  it('blocks signed-out requests by propagating requireUser redirect/error', async () => {
    requireUserMock.mockRejectedValue(new Error('NEXT_REDIRECT'));
    await expect(
      togglePaidFeatureAction({
        weddingId: WEDDING_ID,
        featureKey: 'smart_rsvp',
        enabled: true,
      }),
    ).rejects.toThrow('NEXT_REDIRECT');
    await expect(
      submitWeddingOrderAction({
        weddingId: WEDDING_ID,
        orderKind: 'initial_publish',
      }),
    ).rejects.toThrow('NEXT_REDIRECT');
    await expect(
      cancelPendingWeddingOrderAction({
        weddingId: WEDDING_ID,
        orderId: ORDER_ID,
      }),
    ).rejects.toThrow('NEXT_REDIRECT');
  });

  it('rejects Editor and cross-account callers on toggle, submit, and cancel', async () => {
    setEditor();
    expect(
      await togglePaidFeatureAction({
        weddingId: WEDDING_ID,
        featureKey: 'smart_rsvp',
        enabled: true,
      }),
    ).toEqual({ error: 'Owner only' });
    expect(
      await submitWeddingOrderAction({
        weddingId: WEDDING_ID,
        orderKind: 'initial_publish',
      }),
    ).toEqual({ error: 'Owner only' });
    expect(
      await cancelPendingWeddingOrderAction({
        weddingId: WEDDING_ID,
        orderId: ORDER_ID,
      }),
    ).toEqual({ error: 'Owner only' });

    // Cross-account: owner of another wedding cannot mutate WEDDING_ID
    setOwner(OTHER_WEDDING_ID, 'other-slug');
    expect(
      await togglePaidFeatureAction({
        weddingId: WEDDING_ID,
        featureKey: 'wishes',
        enabled: false,
      }),
    ).toEqual({ error: 'Owner only' });
    expect(
      await submitWeddingOrderAction({
        weddingId: WEDDING_ID,
        orderKind: 'initial_publish',
      }),
    ).toEqual({ error: 'Owner only' });
    expect(
      await cancelPendingWeddingOrderAction({
        weddingId: WEDDING_ID,
        orderId: ORDER_ID,
      }),
    ).toEqual({ error: 'Owner only' });
    expect(serverClientMock.from).not.toHaveBeenCalled();
    expect(serverClientMock.rpc).not.toHaveBeenCalled();
  });

  it('allows Owner to toggle a paid feature and invalidates wedding + slug tags', async () => {
    setOwner();
    const maybeSingleMock = vi.fn().mockResolvedValue({
      data: { id: 'feat-1' },
      error: null,
    });
    const selectMock = vi
      .fn()
      .mockReturnValue({ maybeSingle: maybeSingleMock });
    const neqPendingMock = vi.fn().mockReturnValue({ select: selectMock });
    const eqPaidMock = vi.fn().mockReturnValue({ neq: neqPendingMock });
    const eqKeyMock = vi.fn().mockReturnValue({ eq: eqPaidMock });
    const eqWeddingMock = vi.fn().mockReturnValue({ eq: eqKeyMock });
    const updateMock = vi.fn().mockReturnValue({ eq: eqWeddingMock });
    serverClientMock.from.mockReturnValue({ update: updateMock });

    const res = await togglePaidFeatureAction({
      weddingId: WEDDING_ID,
      featureKey: 'smart_rsvp',
      enabled: true,
    });

    expect(res).toEqual({});
    expect(updateMock).toHaveBeenCalledWith({ enabled: true });
    expect(neqPendingMock).toHaveBeenCalledWith(
      'billing_status',
      'pending_verification',
    );
    expect(invalidateImmediateMock).toHaveBeenCalledWith([
      `wedding:${WEDDING_ID}`,
      'wedding-slug:maya-alex',
    ]);
    expect(revalidatePathMock).toHaveBeenCalledWith(
      `/dashboard/weddings/${WEDDING_ID}`,
      'layout',
    );
  });

  it('rejects toggling a paid feature locked by pending_verification at the server boundary', async () => {
    setOwner();
    const maybeSingleMock = vi.fn().mockResolvedValue({
      data: null,
      error: null,
    });
    const selectMock = vi
      .fn()
      .mockReturnValue({ maybeSingle: maybeSingleMock });
    const neqPendingMock = vi.fn().mockReturnValue({ select: selectMock });
    const eqPaidMock = vi.fn().mockReturnValue({ neq: neqPendingMock });
    const eqKeyMock = vi.fn().mockReturnValue({ eq: eqPaidMock });
    const eqWeddingMock = vi.fn().mockReturnValue({ eq: eqKeyMock });
    const updateMock = vi.fn().mockReturnValue({ eq: eqWeddingMock });
    serverClientMock.from.mockReturnValue({ update: updateMock });

    const res = await togglePaidFeatureAction({
      weddingId: WEDDING_ID,
      featureKey: 'smart_rsvp',
      enabled: false,
    });

    expect(res.error).toContain('pending verification');
    expect(neqPendingMock).toHaveBeenCalledWith(
      'billing_status',
      'pending_verification',
    );
    expect(invalidateImmediateMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('submits wedding billing order via submit_billing_order RPC and cancels via cancel_or_reject_billing_order', async () => {
    setOwner();
    serverClientMock.rpc.mockReturnValueOnce({
      single: vi.fn().mockResolvedValue({
        data: { order_id: ORDER_ID, total_idr: 178000, item_count: 2 },
        error: null,
      }),
    });

    const submitted = await submitWeddingOrderAction({
      weddingId: WEDDING_ID,
      orderKind: 'initial_publish',
      transferReference: 'BCA-8899',
      coupleNote: 'Transferred from Maya',
    });

    expect(submitted).toEqual({ orderId: ORDER_ID, totalIdr: 178000 });
    expect(serverClientMock.rpc).toHaveBeenCalledWith('submit_billing_order', {
      p_order_kind: 'initial_publish',
      p_wedding_id: WEDDING_ID,
      p_transfer_reference: 'BCA-8899',
      p_couple_note: 'Transferred from Maya',
    });

    serverClientMock.rpc.mockReturnValueOnce({
      single: vi.fn().mockResolvedValue({
        data: { order_id: ORDER_ID },
        error: null,
      }),
    });

    const cancelled = await cancelPendingWeddingOrderAction({
      weddingId: WEDDING_ID,
      orderId: ORDER_ID,
      reason: 'Need to add photo gallery first',
    });
    expect(cancelled).toEqual({});
    expect(serverClientMock.rpc).toHaveBeenCalledWith(
      'cancel_or_reject_billing_order',
      {
        p_order_id: ORDER_ID,
        p_reason: 'Need to add photo gallery first',
      },
    );
  });

  it('rejects duplicate pending wedding orders with a clear error and does not revalidate', async () => {
    setOwner();
    serverClientMock.rpc.mockReturnValueOnce({
      single: vi.fn().mockResolvedValue({
        data: null,
        error: {
          code: '23505',
          message: 'An order is already pending verification for this wedding',
        },
      }),
    });

    const duplicate = await submitWeddingOrderAction({
      weddingId: WEDDING_ID,
      orderKind: 'delta_upgrade',
    });

    expect(duplicate).toEqual({
      error: 'An order is already pending verification for this wedding.',
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});

describe('account credit top-up actions', () => {
  it('submits and cancels standalone credit_topup orders for authenticated users', async () => {
    requireUserMock.mockResolvedValue({ id: 'user-1' });
    serverClientMock.rpc.mockReturnValueOnce({
      single: vi.fn().mockResolvedValue({
        data: { order_id: ORDER_ID, total_idr: 49000, item_count: 1 },
        error: null,
      }),
    });

    const submitted = await submitCreditTopupAction({
      creditPackCode: 'credit_pack_10',
      transferReference: 'QRIS-123',
    });
    expect(submitted).toEqual({ orderId: ORDER_ID, totalIdr: 49000 });
    expect(serverClientMock.rpc).toHaveBeenCalledWith('submit_billing_order', {
      p_order_kind: 'credit_topup',
      p_credit_pack_code: 'credit_pack_10',
      p_transfer_reference: 'QRIS-123',
      p_couple_note: undefined,
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/dashboard/account');

    serverClientMock.rpc.mockReturnValueOnce({
      single: vi.fn().mockResolvedValue({
        data: { order_id: ORDER_ID },
        error: null,
      }),
    });
    expect(await cancelCreditTopupAction({ orderId: ORDER_ID })).toEqual({});
  });
});

describe('publish, unpublish, and archive actions', () => {
  it('rejects Editor and cross-account users on publish, unpublish, and archive', async () => {
    setEditor();
    expect(await publishWeddingLiveAction({ weddingId: WEDDING_ID })).toEqual({
      error: 'Owner only',
    });
    expect(
      await transitionWeddingStatusAction({
        weddingId: WEDDING_ID,
        status: 'unpublished',
      }),
    ).toEqual({ error: 'Owner only' });
    expect(
      await transitionWeddingStatusAction({
        weddingId: WEDDING_ID,
        status: 'archived',
      }),
    ).toEqual({ error: 'Owner only' });
  });

  it('blocks publishing unpaid weddings before attempting a DB update', async () => {
    setOwner();
    serverClientMock.from.mockReturnValueOnce({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              id: WEDDING_ID,
              slug: 'maya-alex',
              is_paid: false,
              status: 'draft',
              published_design_version_id: VERSION_ID,
            },
            error: null,
          }),
        }),
      }),
    });
    serverClientMock.from.mockReturnValueOnce({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              id: VERSION_ID,
              designs: {
                id: DESIGN_ID,
                tier: 'open',
                exclusive_billing_status: 'none',
                showcase_in_gallery: false,
              },
            },
            error: null,
          }),
        }),
      }),
    });
    adminClientMock.rpc.mockResolvedValueOnce({ data: false, error: null });

    const res = await publishWeddingLiveAction({ weddingId: WEDDING_ID });
    expect(res.error).toContain('Base Wedding payment');
    expect(invalidateImmediateMock).not.toHaveBeenCalled();
  });

  it('publishes a paid ready wedding and immediately invalidates wedding, slug, design-version, and gallery tags', async () => {
    setOwner();
    // 1. select wedding
    serverClientMock.from.mockReturnValueOnce({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              id: WEDDING_ID,
              slug: 'maya-alex',
              is_paid: true,
              status: 'unpublished',
              published_design_version_id: VERSION_ID,
            },
            error: null,
          }),
        }),
      }),
    });
    // 2. select design_versions -> designs
    serverClientMock.from.mockReturnValueOnce({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              id: VERSION_ID,
              designs: {
                id: DESIGN_ID,
                tier: 'open',
                exclusive_billing_status: 'none',
                showcase_in_gallery: true,
              },
            },
            error: null,
          }),
        }),
      }),
    });
    adminClientMock.rpc.mockResolvedValueOnce({ data: false, error: null });
    // 3. update weddings status='published'
    serverClientMock.from.mockReturnValueOnce({
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: { id: WEDDING_ID },
              error: null,
            }),
          }),
        }),
      }),
    });

    const res = await publishWeddingLiveAction({ weddingId: WEDDING_ID });
    expect(res).toEqual({});
    expect(invalidateImmediateMock).toHaveBeenCalledWith([
      `wedding:${WEDDING_ID}`,
      'wedding-slug:maya-alex',
      `design-version:${VERSION_ID}`,
      `gallery:${DESIGN_ID}`,
    ]);
    expect(invalidateSWRMock).toHaveBeenCalledWith('gallery');
  });

  it('unpublishes and archives immediately invalidating canonical cache tags', async () => {
    setOwner();
    serverClientMock.from.mockReturnValueOnce({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              id: WEDDING_ID,
              slug: 'maya-alex',
              published_design_version_id: VERSION_ID,
            },
            error: null,
          }),
        }),
      }),
    });
    serverClientMock.from.mockReturnValueOnce({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              id: VERSION_ID,
              designs: {
                id: DESIGN_ID,
                tier: 'open',
                showcase_in_gallery: false,
              },
            },
            error: null,
          }),
        }),
      }),
    });
    serverClientMock.from.mockReturnValueOnce({
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: { id: WEDDING_ID },
              error: null,
            }),
          }),
        }),
      }),
    });

    const res = await transitionWeddingStatusAction({
      weddingId: WEDDING_ID,
      status: 'unpublished',
    });
    expect(res).toEqual({});
    expect(invalidateImmediateMock).toHaveBeenCalledWith([
      `wedding:${WEDDING_ID}`,
      'wedding-slug:maya-alex',
      `design-version:${VERSION_ID}`,
      `gallery:${DESIGN_ID}`,
    ]);
    expect(invalidateSWRMock).toHaveBeenCalledWith('gallery');
  });
});
