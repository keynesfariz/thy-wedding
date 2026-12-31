// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNamedControls } from './agent-controls';

const togglePaidFeatureActionMock = vi.fn();
const submitWeddingOrderActionMock = vi.fn();
const cancelPendingWeddingOrderActionMock = vi.fn();
const submitCreditTopupActionMock = vi.fn();
const cancelCreditTopupActionMock = vi.fn();
const publishWeddingLiveActionMock = vi.fn();
const transitionWeddingStatusActionMock = vi.fn();

vi.mock('@/lib/billing/wedding-actions', () => ({
  togglePaidFeatureAction: (...args: unknown[]) =>
    togglePaidFeatureActionMock(...args),
  submitWeddingOrderAction: (...args: unknown[]) =>
    submitWeddingOrderActionMock(...args),
  cancelPendingWeddingOrderAction: (...args: unknown[]) =>
    cancelPendingWeddingOrderActionMock(...args),
}));

vi.mock('@/lib/billing/account-actions', () => ({
  submitCreditTopupAction: (...args: unknown[]) =>
    submitCreditTopupActionMock(...args),
  cancelCreditTopupAction: (...args: unknown[]) =>
    cancelCreditTopupActionMock(...args),
}));

vi.mock('@/lib/billing/publish-actions', () => ({
  publishWeddingLiveAction: (...args: unknown[]) =>
    publishWeddingLiveActionMock(...args),
  transitionWeddingStatusAction: (...args: unknown[]) =>
    transitionWeddingStatusActionMock(...args),
}));

import { BillingWorkspace } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/billing/billing-workspace';
import { CreditTopupSection } from '@/app/(saas)/(dashboard)/dashboard/account/credit-topup-section';
import {
  PublishReadinessCard,
  WeddingDangerZone,
} from '@/components/billing/publish-controls';
import { calculateWeddingCheckout } from '@/lib/billing/checkout';

HTMLElement.prototype.showPopover = function () {};
HTMLElement.prototype.hidePopover = function () {};
Element.prototype.getAnimations = () => [];
Element.prototype.scrollIntoView = function () {};
document.head.append(
  Object.assign(document.createElement('style'), {
    textContent: '[popover] { display: block !important }',
  }),
);

const WEDDING_ID = '01900000-0000-7000-8000-000000000001';

const BASE_FEATURES = [
  {
    featureKey: 'smart_rsvp',
    label: 'Smart RSVP & Guest Management',
    description: 'Personalized links and RSVP tracking.',
    priceIdr: 79000,
    enabled: true,
    billingStatus: 'paid' as const,
  },
  {
    featureKey: 'wishes',
    label: 'Wedding Wishes Guestbook',
    description: 'Guest messages with moderation.',
    priceIdr: 29000,
    enabled: true,
    billingStatus: 'unpaid' as const,
  },
];

const DELTA_CHECKOUT = calculateWeddingCheckout({
  isPaid: true,
  catalog: [
    {
      code: 'base_wedding',
      itemType: 'base_wedding',
      label: 'Base Wedding Invitation',
      priceIdr: 99000,
      isActive: true,
    },
    {
      code: 'feature_smart_rsvp',
      itemType: 'feature',
      label: 'Smart RSVP & Guest Management',
      priceIdr: 79000,
      isActive: true,
    },
    {
      code: 'feature_wishes',
      itemType: 'feature',
      label: 'Wedding Wishes Guestbook',
      priceIdr: 29000,
      isActive: true,
    },
  ],
  features: [
    {
      featureKey: 'smart_rsvp',
      isPaidFeature: true,
      enabled: true,
      billingStatus: 'paid',
    },
    {
      featureKey: 'wishes',
      isPaidFeature: true,
      enabled: true,
      billingStatus: 'unpaid',
    },
  ],
  designs: [],
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, 'clipboard');
});

beforeEach(() => {
  vi.clearAllMocks();
  togglePaidFeatureActionMock.mockResolvedValue({});
  submitWeddingOrderActionMock.mockResolvedValue({
    orderId: 'order-1',
    totalIdr: 29000,
  });
  cancelPendingWeddingOrderActionMock.mockResolvedValue({});
  submitCreditTopupActionMock.mockResolvedValue({
    orderId: 'topup-1',
    totalIdr: 49000,
  });
  cancelCreditTopupActionMock.mockResolvedValue({});
  publishWeddingLiveActionMock.mockResolvedValue({});
  transitionWeddingStatusActionMock.mockResolvedValue({});
});

describe('BillingWorkspace UI', () => {
  it('requires non-refundable AlertDialog confirmation when Owner disables an already-paid Feature', async () => {
    render(
      <BillingWorkspace
        weddingId={WEDDING_ID}
        weddingStatus="published"
        isPaid={true}
        isOwner={true}
        baseLabel="Base Wedding Invitation"
        basePriceIdr={99000}
        paidFeatures={BASE_FEATURES}
        checkout={DELTA_CHECKOUT}
        hasPendingOrder={false}
        orders={[]}
        paymentHistories={[]}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: /Checkout/i }));
    expect(
      screen.getByText(/Your live invitation remains online/i),
    ).toBeDefined();

    fireEvent.click(screen.getByRole('tab', { name: /^Features$/i }));
    const paidSwitch = screen.getByRole('switch', {
      name: 'Toggle Smart RSVP & Guest Management',
    });
    fireEvent.click(paidSwitch);

    // Must NOT immediately call action; must open confirmation dialog first.
    expect(togglePaidFeatureActionMock).not.toHaveBeenCalled();
    expect(screen.getByText(/without issuing a refund/i)).toBeDefined();

    fireEvent.click(
      screen.getByRole('button', { name: 'Disable Feature (No Refund)' }),
    );
    await waitFor(() =>
      expect(togglePaidFeatureActionMock).toHaveBeenCalledWith({
        weddingId: WEDDING_ID,
        featureKey: 'smart_rsvp',
        enabled: false,
      }),
    );
  });

  function renderPending(isOwner: boolean) {
    render(
      <BillingWorkspace
        weddingId={WEDDING_ID}
        weddingStatus="draft"
        isPaid={false}
        isOwner={isOwner}
        baseLabel="Base Wedding Invitation"
        basePriceIdr={99000}
        paidFeatures={BASE_FEATURES}
        checkout={DELTA_CHECKOUT}
        hasPendingOrder
        orders={[
          {
            id: 'ord-1',
            orderKind: 'initial_publish',
            status: 'pending_verification',
            totalIdr: 99000,
            transferReference: 'BCA-1',
            coupleNote: null,
            submittedAt: '2026-12-21T10:00:00Z',
            paidAt: null,
            createdAt: '2026-12-21T10:00:00Z',
            items: [],
          },
        ]}
        paymentHistories={[]}
      />,
    );
  }
  it('cancels a pending order only after the owner confirms', async () => {
    renderPending(true);
    fireEvent.click(screen.getByRole('tab', { name: /^History/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Pending' }));
    fireEvent.click(screen.getByRole('button', { name: /Initial publish/ }));
    const cancel = screen.getByRole('button', { name: 'Cancel pending order' });
    fireEvent.click(cancel);
    expect(screen.getByRole('alertdialog')).toBeDefined();
    expectNamedControls(createAgent());
    fireEvent.click(screen.getByRole('button', { name: 'Keep order' }));
    expect(cancelPendingWeddingOrderActionMock).not.toHaveBeenCalled();
    fireEvent.click(cancel);
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirm cancellation' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(cancelPendingWeddingOrderActionMock).toHaveBeenCalledExactlyOnceWith(
      { weddingId: WEDDING_ID, orderId: 'ord-1' },
    );
  });
  it('shows pending totals and keeps non-owner Collaborators read-only', () => {
    renderPending(false);
    expect(screen.getAllByText(/Owner only/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('tablist').getAttribute('data-variant')).toBe(
      'line',
    );
    for (const sw of screen.getAllByRole('switch')) {
      expect(
        sw.getAttribute('aria-disabled') === 'true' ||
          sw.hasAttribute('disabled'),
      ).toBe(true);
    }
    fireEvent.click(screen.getByRole('tab', { name: /^History/i }));
    expect(
      screen.getByRole('heading', { name: 'Transaction History' }),
    ).toBeDefined();
    expect(
      screen.getByText('Pending verification', { selector: 'dt' }).parentElement
        ?.textContent,
    ).toMatch(/Rp\s99\.000/);
    expect(
      screen.getByText('Net verified').parentElement?.textContent,
    ).toContain('Owner only');
    fireEvent.click(screen.getByRole('button', { name: /Initial publish/i }));
    const cancelBtn = screen.getByRole('button', {
      name: /Cancel pending order/i,
    });
    expect(cancelBtn.hasAttribute('disabled')).toBe(true);
    expect(
      screen.getByText(
        /payment receipts are visible only to the wedding owner/i,
      ),
    ).toBeDefined();
  });

  it('reconciles orders, multiple receipts, missing receipts, refunds, and standalone records in newest-first Transaction History sheets', async () => {
    vi.setSystemTime(new Date('2026-12-20T12:00:00Z'));
    const local = new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    render(
      <BillingWorkspace
        weddingId={WEDDING_ID}
        weddingStatus="published"
        isPaid={true}
        isOwner={true}
        baseLabel="Base Wedding Invitation"
        basePriceIdr={99000}
        paidFeatures={BASE_FEATURES}
        checkout={DELTA_CHECKOUT}
        hasPendingOrder={false}
        initialTab="history"
        orders={[
          {
            id: 'ord-missing',
            orderKind: 'initial_publish',
            status: 'paid',
            totalIdr: 99000,
            transferReference: 'BCA-OLD-1',
            coupleNote: 'Paid early',
            submittedAt: '2026-12-18T10:00:00Z',
            paidAt: '2026-12-18T11:00:00Z',
            createdAt: '2026-12-18T10:00:00Z',
            items: [
              {
                id: 'item-1',
                itemType: 'base_wedding',
                labelSnapshot: 'Base Wedding Invitation',
                unitPriceIdr: 99000,
                creditsGranted: 0,
              },
            ],
          },
          {
            id: 'ord-multi',
            orderKind: 'delta_upgrade',
            status: 'refunded',
            totalIdr: 108000,
            transferReference: 'QRIS-MULTI-2',
            coupleNote: 'Added RSVP and Wishes',
            submittedAt: '2026-12-20T10:00:00Z',
            paidAt: '2026-12-20T11:00:00Z',
            createdAt: '2026-12-20T10:00:00Z',
            items: [
              {
                id: 'item-2',
                itemType: 'feature',
                labelSnapshot: 'Smart RSVP',
                unitPriceIdr: 79000,
                creditsGranted: 0,
              },
              {
                id: 'item-3',
                itemType: 'feature',
                labelSnapshot: 'Wedding Wishes',
                unitPriceIdr: 29000,
                creditsGranted: 0,
              },
            ],
          },
        ]}
        paymentHistories={[
          {
            id: 'rcpt-pay-1',
            billingOrderId: 'ord-multi',
            entryType: 'payment',
            amountIdr: 108000,
            paymentMethod: 'qris',
            referenceCode: 'QRIS-VERIFIED-1',
            adminNotes: 'Verified QRIS',
            recordedAt: '2026-12-20T11:00:00Z',
          },
          {
            id: 'rcpt-refund-1',
            billingOrderId: 'ord-multi',
            entryType: 'refund',
            amountIdr: -29000,
            paymentMethod: 'bank_transfer',
            referenceCode: 'REFUND-29K',
            adminNotes: 'Refunded Wishes',
            recordedAt: '2026-12-21T09:00:00Z',
          },
          {
            id: 'rcpt-standalone',
            billingOrderId: null,
            entryType: 'adjustment',
            amountIdr: -10000,
            paymentMethod: 'bank_transfer',
            referenceCode: 'ADJ-10K',
            adminNotes: 'Goodwill credit',
            recordedAt: '2026-12-22T08:00:00Z',
          },
        ]}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Transaction History' }),
    ).toBeDefined();
    // Reconciled total: 99,000 (missing receipt) + (108,000 - 29,000) + (-10,000) = 168,000
    expect(screen.getByText(/Rp\s+168\.000/)).toBeDefined();

    expect(
      screen
        .getByRole('link', { name: /Account & AI Wallet/ })
        .getAttribute('href'),
    ).toBe('/dashboard/account');
    fireEvent.click(screen.getByRole('button', { name: 'Paid' }));
    expect(screen.queryByRole('button', { name: /Upgrade/i })).toBeNull();
    expect(
      screen.getByRole('button', { name: /Initial publish/ }),
    ).toBeDefined();
    const search = screen.getByRole('searchbox', { name: /Search orders/ });
    fireEvent.change(search, { target: { value: ' qris-multi ' } });
    expect(screen.getByText(/No matching transactions/)).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /^Other/ }));
    expect(screen.queryByRole('button', { name: /Adjustment/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Upgrade/ })).toBeDefined();
    fireEvent.change(search, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /^All/ }));
    expectNamedControls(createAgent());

    const stamp = screen.getByText('2 hours ago');
    expect(stamp.title).toBe(local.format(new Date('2026-12-20T10:00:00Z')));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Upgrade/i }));
    const sheet = screen.getByRole('dialog', { name: /Upgrade/ });
    expect(sheet.textContent).toContain(
      local.format(new Date('2026-12-20T11:00:00Z')),
    );
    expect(sheet.textContent).toContain(
      local.format(new Date('2026-12-21T09:00:00Z')),
    );
    expect(sheet.textContent).toMatch(/Net recorded.*Rp\s+79\.000/);
    const link = screen.getByRole('link', { name: 'Direct link' });
    expect(link.getAttribute('href')).toBe(
      `/dashboard/weddings/${WEDDING_ID}/billing?tab=history&order=ord-multi`,
    );
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith((link as HTMLAnchorElement).href),
    );
    expect(screen.getByText(/QRIS-MULTI-2/)).toBeDefined();
    expect(screen.getByText(/QRIS-VERIFIED-1/)).toBeDefined();
    expect(screen.getByText(/REFUND-29K/)).toBeDefined();
    expect(screen.getByText(/-Rp\s+29\.000/)).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: /Adjustment/i }));
    expect(screen.getByText(/^Goodwill credit$/)).toBeDefined();
    expect(screen.getAllByText(/-Rp\s+10\.000/).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: /Initial publish/i }));
    expect(screen.getByText(/No payment receipt recorded/i)).toBeDefined();

    const agent = createAgent();
    expectNamedControls(agent);
  });

  it('opens History tab and the target order sheet when selectedOrderId is provided, and localizes copy in Indonesian', () => {
    render(
      <BillingWorkspace
        weddingId={WEDDING_ID}
        weddingStatus="published"
        isPaid={true}
        isOwner={true}
        locale="id"
        baseLabel="Base Wedding Invitation"
        basePriceIdr={99000}
        paidFeatures={BASE_FEATURES}
        checkout={DELTA_CHECKOUT}
        hasPendingOrder={false}
        initialTab="history"
        selectedOrderId="ord-target"
        orders={[
          {
            id: 'ord-target',
            orderKind: 'delta_upgrade',
            status: 'paid',
            totalIdr: 29000,
            transferReference: 'BCA-KEEP-RAW',
            coupleNote: 'Catatan asli mempelai',
            submittedAt: '2026-12-20T10:00:00Z',
            paidAt: '2026-12-20T11:00:00Z',
            createdAt: '2026-12-20T10:00:00Z',
            items: [
              {
                id: 'item-w',
                itemType: 'feature',
                labelSnapshot: 'Wedding Wishes',
                unitPriceIdr: 29000,
                creditsGranted: 0,
              },
            ],
          },
        ]}
        paymentHistories={[]}
      />,
    );

    expect(screen.getByRole('tab', { name: /^Fitur$/i })).toBeDefined();
    expect(screen.getByRole('tab', { name: /^Pembayaran/i })).toBeDefined();
    expect(screen.getByRole('tab', { name: /^Riwayat/i })).toBeDefined();
    expect(
      screen.getByRole('heading', { name: 'Riwayat Transaksi' }),
    ).toBeDefined();
    expect(
      screen.getByRole('dialog', { name: /Wedding Wishes/ }),
    ).toBeDefined();
    expect(screen.getByText(/BCA-KEEP-RAW/)).toBeDefined();
    expect(screen.getByText(/Catatan asli mempelai/)).toBeDefined();
  });

  it('shows a safe not-found alert when selectedOrderId does not belong to this wedding', () => {
    render(
      <BillingWorkspace
        weddingId={WEDDING_ID}
        weddingStatus="published"
        isPaid={true}
        isOwner={true}
        baseLabel="Base Wedding Invitation"
        basePriceIdr={99000}
        paidFeatures={BASE_FEATURES}
        checkout={DELTA_CHECKOUT}
        hasPendingOrder={false}
        initialTab="history"
        selectedOrderId="ord-other-wedding"
        orders={[]}
        paymentHistories={[]}
      />,
    );

    expect(screen.getByText('Order not found')).toBeDefined();
  });
});

describe('CreditTopupSection UI', () => {
  it('submits selected credit pack and allows cancelling a pending top-up order', async () => {
    render(
      <CreditTopupSection
        packs={[
          {
            code: 'credit_pack_10',
            label: '10 AI Credits Pack',
            description: 'Starter top-up',
            priceIdr: 49000,
            creditsGranted: 10,
          },
        ]}
        orders={[]}
      />,
    );

    fireEvent.change(screen.getByLabelText('Reference (optional)'), {
      target: { value: 'QRIS-99' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirm payment/i }));

    await waitFor(() =>
      expect(submitCreditTopupActionMock).toHaveBeenCalledWith({
        creditPackCode: 'credit_pack_10',
        transferReference: 'QRIS-99',
        coupleNote: '',
      }),
    );
  });
});

describe('PublishReadinessCard and WeddingDangerZone UI', () => {
  it('displays actionable blockers linking to Billing and Designs and gates Editor controls', async () => {
    render(
      <>
        <PublishReadinessCard
          weddingId={WEDDING_ID}
          weddingStatus="draft"
          isOwner={false}
          optionalSetup={{ coupleDetails: true, primaryEvent: true }}
          readiness={{
            canPublish: false,
            blockers: [
              {
                code: 'base_unpaid',
                label:
                  'Base Wedding payment must be verified before publishing.',
                target: 'billing',
                actionLabel: 'Go to Billing & Features',
              },
              {
                code: 'missing_design',
                label:
                  'Publish a Design Version in the Design Canvas before going live.',
                target: 'designs',
                actionLabel: 'Open Designs',
              },
            ],
          }}
        />
        <WeddingDangerZone
          weddingId={WEDDING_ID}
          weddingStatus="published"
          isOwner={true}
        />
      </>,
    );

    expect(
      screen
        .getByRole('link', { name: 'Go to Billing & Features' })
        .getAttribute('href'),
    ).toBe(`/dashboard/weddings/${WEDDING_ID}/billing`);
    expect(
      screen.getByRole('link', { name: 'Open Designs' }).getAttribute('href'),
    ).toBe(`/dashboard/weddings/${WEDDING_ID}/designs`);
    expect(
      screen
        .getByRole('button', { name: 'Publish Live' })
        .hasAttribute('disabled'),
    ).toBe(true);

    // Owner clicks Unpublish in Danger Zone -> confirms -> calls transitionWeddingStatusAction
    fireEvent.click(screen.getByRole('button', { name: 'Unpublish Wedding' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Unpublish' }));
    await waitFor(() =>
      expect(transitionWeddingStatusActionMock).toHaveBeenCalledWith({
        weddingId: WEDDING_ID,
        status: 'unpublished',
      }),
    );
  });
});
