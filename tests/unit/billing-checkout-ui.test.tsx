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
import { verifyAgentControls, expectNamedControls } from './agent-controls';

const submitWeddingOrderActionMock = vi.fn();

vi.mock('@/lib/billing/wedding-actions', () => ({
  submitWeddingOrderAction: (...args: unknown[]) =>
    submitWeddingOrderActionMock(...args),
}));

import { CheckoutPanel } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/billing/checkout-panel';
import { PaymentInstructionsCard } from '@/components/billing/payment-instructions-card';
import { calculateWeddingCheckout } from '@/lib/billing/checkout';
import { buildBillingOrderHref } from '@/lib/billing/transaction-history';
import type { BillingOrderView } from '@/lib/billing/wedding-data';

const WEDDING_ID = '01900000-0000-7000-8000-000000000001';
const ORDER_ID = '01900000-0000-7000-8000-000000000077';

const STANDARD_CATALOG = [
  {
    code: 'base_wedding',
    itemType: 'base_wedding' as const,
    label: 'Base Wedding Invitation',
    priceIdr: 99000,
    isActive: true,
  },
  {
    code: 'feature_smart_rsvp',
    itemType: 'feature' as const,
    label: 'Smart RSVP',
    priceIdr: 79000,
    isActive: true,
  },
  {
    code: 'feature_wishes',
    itemType: 'feature' as const,
    label: 'Wedding Wishes',
    priceIdr: 29000,
    isActive: true,
  },
];

HTMLElement.prototype.showPopover = function () {
  this.style.display = 'block';
};
HTMLElement.prototype.hidePopover = function () {};
Element.prototype.getAnimations = () => [];
Element.prototype.scrollIntoView = function () {};

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  vi.clearAllMocks();
  submitWeddingOrderActionMock.mockResolvedValue({
    orderId: 'order-1',
    totalIdr: 178000,
  });
});

describe('PaymentInstructionsCard', () => {
  it('expands only Bank transfer or QRIS at a time, copies account number with fallback, and never renders a scannable QR code', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    const { container } = render(<PaymentInstructionsCard />);

    // Defaults to Bank transfer expanded, QRIS hidden
    expect(screen.getByText('Bank Central Asia (BCA)')).toBeDefined();
    expect(screen.getByText('PT ThyWedding Digital Nusantara')).toBeDefined();
    expect(screen.getByText('8420-5193-02')).toBeDefined();
    expect(screen.queryByText(/NMID ID1026000048291/)).toBeNull();

    // Copy account number works
    const copyBtn = screen.getByRole('button', {
      name: /Copy account number/i,
    });
    fireEvent.click(copyBtn);
    await waitFor(() =>
      expect(writeTextMock).toHaveBeenCalledWith('8420-5193-02'),
    );

    // Clipboard failure shows manual-copy fallback without throwing
    writeTextMock.mockRejectedValueOnce(new Error('Clipboard denied'));
    fireEvent.click(screen.getByRole('button', { name: /Copy|Copied/i }));
    await waitFor(() =>
      expect(
        screen.getByText(/copy the account number manually/i),
      ).toBeDefined(),
    );

    // Switch to QRIS: Bank transfer collapses, QRIS expands
    fireEvent.click(screen.getByRole('tab', { name: /QRIS/i }));
    expect(screen.queryByText('8420-5193-02')).toBeNull();
    expect(screen.getByText(/NMID ID1026000048291/)).toBeDefined();
    expect(screen.getByText(/No scannable QR image/i)).toBeDefined();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('canvas')).toBeNull();

    const agent = createAgent();
    expectNamedControls(agent);
  });
});

describe('CheckoutPanel', () => {
  it('leads with Amount due and unpaid items, collapses paid items, retains input on failure, and replaces form on success', async () => {
    const upgradeCheckout = calculateWeddingCheckout({
      isPaid: true,
      catalog: STANDARD_CATALOG,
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

    submitWeddingOrderActionMock
      .mockResolvedValueOnce({ error: 'Temporary server error. Retry.' })
      .mockResolvedValueOnce({ orderId: ORDER_ID, totalIdr: 29000 });

    render(
      <CheckoutPanel
        weddingId={WEDDING_ID}
        weddingStatus="published"
        checkout={upgradeCheckout}
        hasPendingOrder={false}
        pendingOrder={null}
        isOwner={true}
      />,
    );

    // Leads with Amount due and unpaid item
    expect(screen.getByText('Amount due')).toBeDefined();
    expect(screen.getByText('Wedding Wishes')).toBeDefined();
    expect(
      screen.getByText(/Your live invitation remains online/i),
    ).toBeDefined();

    // Paid items are collapsed by default until toggled
    expect(screen.queryByText('Base Wedding Invitation')).toBeNull();
    const paidTrigger = screen.getByRole('button', {
      name: /Paid items \(2\)/i,
    });
    fireEvent.click(paidTrigger);
    expect(screen.getByText('Base Wedding Invitation')).toBeDefined();
    expect(screen.getByText('Smart RSVP')).toBeDefined();

    // Verification explanation and secondary WhatsApp help are shown
    expect(
      screen.getByText(/Only verification marks your order Paid/i),
    ).toBeDefined();
    const whatsappLink = screen.getByRole('link', { name: /WhatsApp help/i });
    expect(whatsappLink.getAttribute('target')).toBe('_blank');

    expect(screen.queryByLabelText('Reference (optional)')).toBeNull();
    await verifyAgentControls(createAgent(), [['Confirm Payment']]);
    await screen.findByRole('dialog', { name: 'Confirm Payment' });
    const refInput = screen.getByLabelText('Reference (optional)');
    const noteInput = screen.getByLabelText('Note (optional)');
    fireEvent.change(noteInput, { target: { value: 'Sent from Maya' } });
    await verifyAgentControls(createAgent(), [
      ['Reference (optional)', 'BCA-RETRY-1'],
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() =>
      expect(screen.getByText('Temporary server error. Retry.')).toBeDefined(),
    );
    expect((refInput as HTMLInputElement).value).toBe('BCA-RETRY-1');
    expect((noteInput as HTMLTextAreaElement).value).toBe('Sent from Maya');

    // Retry succeeds -> replaces form with awaiting verification + direct link to order
    fireEvent.click(await screen.findByRole('button', { name: 'Submit' }));

    await waitFor(() =>
      expect(
        screen.getByRole('link', { name: /View order in History/i }),
      ).toBeDefined(),
    );
    expect(
      screen
        .getByRole('link', { name: /View order in History/i })
        .getAttribute('href'),
    ).toBe(buildBillingOrderHref(WEDDING_ID, ORDER_ID));
    expect(
      screen.queryByRole('button', { name: /Confirm payment/i }),
    ).toBeNull();
    expect(screen.queryByText('Payment instructions')).toBeNull();

    const agent = createAgent();
    expectNamedControls(agent);
  });

  it('allows submitting with empty Reference and Note on initial purchase', async () => {
    const initialCheckout = calculateWeddingCheckout({
      isPaid: false,
      catalog: STANDARD_CATALOG,
      features: [],
      designs: [],
    });

    submitWeddingOrderActionMock.mockResolvedValueOnce({
      orderId: ORDER_ID,
      totalIdr: 99000,
    });

    render(
      <CheckoutPanel
        weddingId={WEDDING_ID}
        weddingStatus="draft"
        checkout={initialCheckout}
        hasPendingOrder={false}
        pendingOrder={null}
        isOwner={true}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Confirm Payment' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Submit' }));

    await waitFor(() =>
      expect(submitWeddingOrderActionMock).toHaveBeenCalledWith({
        weddingId: WEDDING_ID,
        orderKind: 'initial_publish',
        transferReference: '',
        coupleNote: '',
      }),
    );
  });

  it('replaces form with stored amount, status, and direct History link when awaiting verification', () => {
    const pendingOrder: BillingOrderView = {
      id: ORDER_ID,
      orderKind: 'delta_upgrade',
      status: 'pending_verification',
      totalIdr: 25000,
      transferReference: 'QRIS-OLD',
      coupleNote: null,
      submittedAt: '2026-12-20T10:00:00Z',
      paidAt: null,
      createdAt: '2026-12-20T10:00:00Z',
      items: [],
    };
    const pendingCheckout = calculateWeddingCheckout({
      isPaid: true,
      catalog: STANDARD_CATALOG,
      features: [
        {
          featureKey: 'wishes',
          isPaidFeature: true,
          enabled: true,
          billingStatus: 'pending_verification',
        },
      ],
      designs: [],
    });

    render(
      <CheckoutPanel
        weddingId={WEDDING_ID}
        weddingStatus="published"
        checkout={pendingCheckout}
        hasPendingOrder={true}
        pendingOrder={pendingOrder}
        isOwner={true}
      />,
    );

    expect(screen.getByText('Awaiting verification')).toBeDefined();
    expect(
      screen.getByRole('heading', { name: 'Verification & Support' }),
    ).toBeDefined();
    expect(screen.getByText('8420-5193-02')).toBeDefined();
    expect(screen.getByRole('link', { name: /WhatsApp help/ })).toBeDefined();
    expect(screen.getByText('Pending verification')).toBeDefined();
    // Uses stored order total (Rp 25.000), not recalculated catalog price (Rp 29.000)
    expect(screen.getByText(/Rp\s+25\.000/)).toBeDefined();
    expect(
      screen
        .getByRole('link', { name: /View order in History/i })
        .getAttribute('href'),
    ).toBe(buildBillingOrderHref(WEDDING_ID, ORDER_ID));
    expect(
      screen.queryByRole('button', { name: /Confirm payment/i }),
    ).toBeNull();
    expect(screen.queryByText('Payment instructions')).toBeNull();
  });

  it('omits transfer instructions when nothing is due, handles valid Rp 0 prices, and distinguishes unavailable prices', () => {
    // 1. No balance due
    const noBalanceCheckout = calculateWeddingCheckout({
      isPaid: true,
      catalog: STANDARD_CATALOG,
      features: [],
      designs: [],
    });
    const { rerender } = render(
      <CheckoutPanel
        weddingId={WEDDING_ID}
        weddingStatus="published"
        checkout={noBalanceCheckout}
        hasPendingOrder={false}
        pendingOrder={null}
        isOwner={true}
      />,
    );
    expect(
      screen.getByRole('heading', { name: 'Billing Summary' }),
    ).toBeDefined();
    expect(screen.getByText('No balance due')).toBeDefined();
    expect(screen.getByText(/Rp\s+99\.000/, { selector: 'dd' })).toBeDefined();
    expect(screen.getByText('1', { selector: 'dd' })).toBeDefined();
    expect(screen.getByText(/Rp\s+0/, { selector: 'dd' })).toBeDefined();
    expect(
      screen.getByRole('link', { name: 'Order History' }).getAttribute('href'),
    ).toBe(`/dashboard/weddings/${WEDDING_ID}/billing?tab=history`);
    expect(screen.getByRole('link', { name: /WhatsApp help/ })).toBeDefined();
    expect(screen.queryByText('Payment instructions')).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Confirm payment/i }),
    ).toBeNull();

    // 2. Valid Rp 0 item: omits transfer instructions, allows Confirm payment
    const zeroPriceCheckout = calculateWeddingCheckout({
      isPaid: true,
      catalog: STANDARD_CATALOG.map((item) =>
        item.code === 'feature_wishes' ? { ...item, priceIdr: 0 } : item,
      ),
      features: [
        {
          featureKey: 'wishes',
          isPaidFeature: true,
          enabled: true,
          billingStatus: 'unpaid',
        },
      ],
      designs: [],
    });
    rerender(
      <CheckoutPanel
        weddingId={WEDDING_ID}
        weddingStatus="published"
        checkout={zeroPriceCheckout}
        hasPendingOrder={false}
        pendingOrder={null}
        isOwner={true}
      />,
    );
    expect(screen.getByText('Wedding Wishes')).toBeDefined();
    expect(screen.getAllByText(/Rp\s+0/).length).toBeGreaterThan(0);
    expect(screen.queryByText('Payment instructions')).toBeNull();
    expect(
      screen
        .getByRole('button', { name: /Confirm payment/i })
        .hasAttribute('disabled'),
    ).toBe(false);

    // 3. Unavailable price: clearly distinguished from Rp 0, disables Confirm payment, omits instructions
    const unavailableCheckout = calculateWeddingCheckout({
      isPaid: true,
      catalog: STANDARD_CATALOG.filter(
        (item) => item.code !== 'feature_wishes',
      ),
      features: [
        {
          featureKey: 'wishes',
          isPaidFeature: true,
          enabled: true,
          billingStatus: 'unpaid',
        },
      ],
      designs: [],
    });
    rerender(
      <CheckoutPanel
        weddingId={WEDDING_ID}
        weddingStatus="published"
        checkout={unavailableCheckout}
        hasPendingOrder={false}
        pendingOrder={null}
        isOwner={true}
      />,
    );
    expect(screen.getByText('Pricing unavailable')).toBeDefined();
    expect(screen.getByText(/feature_wishes/)).toBeDefined();
    expect(screen.queryByText('Payment instructions')).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Confirm payment/i }),
    ).toBeNull();
  });

  it('disables confirmation for non-owners and supports Indonesian copy', () => {
    const initialCheckout = calculateWeddingCheckout({
      isPaid: false,
      catalog: STANDARD_CATALOG,
      features: [],
      designs: [],
    });

    render(
      <CheckoutPanel
        weddingId={WEDDING_ID}
        weddingStatus="draft"
        checkout={initialCheckout}
        hasPendingOrder={false}
        pendingOrder={null}
        isOwner={false}
        locale="id"
      />,
    );

    expect(screen.getByText('Jumlah yang harus dibayar')).toBeDefined();
    expect(screen.getByText('Transfer bank')).toBeDefined();
    expect(screen.getByText('Khusus pemilik')).toBeDefined();
    expect(
      screen
        .getByRole('button', { name: /Konfirmasi pembayaran/i })
        .hasAttribute('disabled'),
    ).toBe(true);
  });
});
