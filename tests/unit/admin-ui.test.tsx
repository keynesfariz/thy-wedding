// @vitest-environment jsdom
import { StrictMode } from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  markBillingOrderPaidAction: vi.fn(),
  rejectBillingOrderAction: vi.fn(),
  updatePricingCatalogItemAction: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock('@/app/(saas)/(admin)/admin/payments/actions', () => ({
  markBillingOrderPaidAction: mocks.markBillingOrderPaidAction,
  rejectBillingOrderAction: mocks.rejectBillingOrderAction,
}));

vi.mock('@/app/(saas)/(admin)/admin/pricing/actions', () => ({
  updatePricingCatalogItemAction: mocks.updatePricingCatalogItemAction,
}));

vi.mock('@/components/ui/toast', () => ({
  toast: {
    success: mocks.toastSuccess,
  },
}));

import { PaymentsQueue } from '@/app/(saas)/(admin)/admin/payments/payments-queue';
import { PricingCatalogManager } from '@/app/(saas)/(admin)/admin/pricing/pricing-manager';

HTMLElement.prototype.showPopover = function () {};
HTMLElement.prototype.hidePopover = function () {};
Element.prototype.getAnimations = () => [];
document.head.append(
  Object.assign(document.createElement('style'), {
    textContent: '[popover] { display: block !important }',
  }),
);

const PENDING_ORDER = {
  id: '019c0000-0000-7000-8000-000000000101',
  order_kind: 'initial_publish',
  status: 'pending_verification',
  total_idr: 178000,
  transfer_reference: 'BCA-REF-001',
  couple_note: 'Paid via BCA mobile',
  submitted_at: '2026-04-12T10:00:00.000Z',
  paid_at: null,
  created_at: '2026-04-12T09:55:00.000Z',
  updated_at: '2026-04-12T10:00:00.000Z',
  buyer_user_id: '019c0000-0000-7000-8000-000000000505',
  buyer_name: 'Rina & Budi',
  wedding_id: '019c0000-0000-7000-8000-000000000202',
  wedding_slug: 'rina-budi',
  items: [
    {
      id: 'item-1',
      item_type: 'base_wedding',
      catalog_code: 'base_wedding',
      feature_key: null,
      design_id: null,
      label_snapshot: 'Base Wedding Publication',
      unit_price_idr: 99000,
      credits_granted: 0,
    },
    {
      id: 'item-2',
      item_type: 'feature',
      catalog_code: 'feature_smart_rsvp',
      feature_key: 'smart_rsvp',
      design_id: null,
      label_snapshot: 'Smart RSVP & Guest Tracking',
      unit_price_idr: 79000,
      credits_granted: 0,
    },
  ],
};

describe('PaymentsQueue UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.markBillingOrderPaidAction.mockResolvedValue({ ok: true });
    mocks.rejectBillingOrderAction.mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders snapshotted order items and submits Mark Paid dialog', async () => {
    render(
      <PaymentsQueue
        pendingOrders={[PENDING_ORDER]}
        paidOrders={[]}
        cancelledOrders={[]}
      />,
    );

    expect(screen.getByText('Base Wedding Publication')).toBeTruthy();
    expect(screen.getByText('Smart RSVP & Guest Tracking')).toBeTruthy();
    expect(screen.getByText('BCA-REF-001')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Mark Paid/i }));
    fireEvent.change(screen.getByLabelText('Admin Notes (optional)'), {
      target: { value: 'Matched statement' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Paid' }));

    await waitFor(() => {
      expect(mocks.markBillingOrderPaidAction).toHaveBeenCalledWith({
        orderId: PENDING_ORDER.id,
        paymentMethod: 'bank_transfer',
        referenceCode: 'BCA-REF-001',
        adminNotes: 'Matched statement',
      });
    });
  });

  it('submits Reject / Cancel dialog with audit reason', async () => {
    render(
      <PaymentsQueue
        pendingOrders={[PENDING_ORDER]}
        paidOrders={[]}
        cancelledOrders={[]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Reject \/ Cancel/i }));
    fireEvent.change(screen.getByLabelText('Audit Reason'), {
      target: { value: 'Transfer not found' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Reject Order' }));

    await waitFor(() => {
      expect(mocks.rejectBillingOrderAction).toHaveBeenCalledWith({
        orderId: PENDING_ORDER.id,
        reason: 'Transfer not found',
      });
    });
  });
});

describe('PricingCatalogManager UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updatePricingCatalogItemAction.mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders immutability notice and submits catalog item edits', async () => {
    render(
      <PricingCatalogManager
        items={[
          {
            id: 'cat-1',
            code: 'credit_pack_10',
            item_type: 'credit_pack',
            label: '10 AI Credits',
            description: 'Starter top-up pack',
            price_idr: 49000,
            credits_granted: 10,
            is_active: true,
            updated_at: '2026-04-12T10:00:00.000Z',
          },
        ]}
      />,
    );

    expect(screen.getByText('Immutable Historical Snapshots')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /Edit 10 AI Credits/i }),
    );
    fireEvent.change(screen.getByLabelText('Price (IDR)'), {
      target: { value: '59000' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => {
      expect(mocks.updatePricingCatalogItemAction).toHaveBeenCalledWith({
        code: 'credit_pack_10',
        label: '10 AI Credits',
        description: 'Starter top-up pack',
        priceIdr: 59000,
        creditsGranted: 10,
        isActive: true,
      });
    });
  });

  it('keeps MarkPaidDialog, RejectOrderDialog, and EditCatalogDialog open in React StrictMode', () => {
    render(
      <StrictMode>
        <PaymentsQueue
          pendingOrders={[PENDING_ORDER]}
          paidOrders={[]}
          cancelledOrders={[]}
        />
        <PricingCatalogManager
          items={[
            {
              id: 'cat-1',
              code: 'credit_pack_10',
              item_type: 'credit_pack',
              label: '10 AI Credits',
              description: 'Starter top-up pack',
              price_idr: 49000,
              credits_granted: 10,
              is_active: true,
              updated_at: '2026-04-12T10:00:00.000Z',
            },
          ]}
        />
      </StrictMode>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Mark Paid/i }));
    expect(
      screen.getByRole('dialog', { name: 'Mark Order Paid' }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    fireEvent.click(screen.getByRole('button', { name: /Reject \/ Cancel/i }));
    expect(
      screen.getByRole('dialog', { name: 'Reject / Cancel Order' }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Keep Pending' }));

    fireEvent.click(
      screen.getByRole('button', { name: /Edit 10 AI Credits/i }),
    );
    expect(
      screen.getByRole('dialog', { name: 'Edit Catalog Item' }),
    ).toBeTruthy();
  });
});
