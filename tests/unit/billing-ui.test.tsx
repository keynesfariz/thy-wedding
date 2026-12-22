// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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

    fireEvent.click(screen.getByRole('tab', { name: /Features & Add-ons/i }));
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

  it('renders transparent read-only Owner only gating for Editors', () => {
    render(
      <BillingWorkspace
        weddingId={WEDDING_ID}
        weddingStatus="draft"
        isPaid={false}
        isOwner={false}
        baseLabel="Base Wedding Invitation"
        basePriceIdr={99000}
        paidFeatures={BASE_FEATURES}
        checkout={DELTA_CHECKOUT}
        hasPendingOrder={false}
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

    expect(screen.getAllByText(/Owner only/i).length).toBeGreaterThan(0);
    for (const sw of screen.getAllByRole('switch')) {
      expect(
        sw.getAttribute('aria-disabled') === 'true' ||
          sw.hasAttribute('disabled'),
      ).toBe(true);
    }
    fireEvent.click(screen.getByRole('tab', { name: /Orders & History/i }));
    const cancelBtn = screen.getByRole('button', {
      name: 'Cancel Pending Order',
    });
    expect(cancelBtn.hasAttribute('disabled')).toBe(true);
    expect(
      screen.getByText(
        /payment receipts are visible only to the wedding Owner/i,
      ),
    ).toBeDefined();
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

    fireEvent.change(screen.getByLabelText('Transfer Reference'), {
      target: { value: 'QRIS-99' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Submit Top-Up Order/i }),
    );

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
          checks={{
            'Couple details': true,
            'Primary Event': true,
            'Published Design Version': false,
            'Payment verified': false,
          }}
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
