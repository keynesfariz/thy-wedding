// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const studioActionMocks = vi.hoisted(() => ({
  createStudioDesignAction: vi.fn().mockResolvedValue({
    ok: true,
    designId: '019c0000-0000-7000-8000-000000000499',
  }),
  updateStudioDesignAction: vi.fn().mockResolvedValue({ ok: true }),
  toggleStudioDesignPublishAction: vi.fn().mockResolvedValue({ ok: true }),
  publishStudioVersionAction: vi.fn().mockResolvedValue({ ok: true }),
}));

const weddingActionMocks = vi.hoisted(() => ({
  adminAdjustCreditsAction: vi
    .fn()
    .mockResolvedValue({ ok: true, newBalance: 20 }),
  adminRecordPaymentAdjustmentAction: vi.fn().mockResolvedValue({ ok: true }),
  adminUpdateWeddingLifecycleAction: vi.fn().mockResolvedValue({ ok: true }),
  adminOverrideWeddingSlugAction: vi.fn().mockResolvedValue({
    ok: true,
    oldSlug: 'rina-budi',
    newSlug: 'rina-budi-2026',
  }),
}));

vi.mock(
  '@/app/(saas)/(admin)/admin/studio-designs/actions',
  () => studioActionMocks,
);
vi.mock(
  '@/app/(saas)/(admin)/admin/weddings/actions',
  () => weddingActionMocks,
);

import { StudioDesignsManager } from '@/app/(saas)/(admin)/admin/studio-designs/studio-designs-manager';
import { WeddingsConsole } from '@/app/(saas)/(admin)/admin/weddings/weddings-console';

describe('StudioDesignsManager UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders Studio Designs, Canvas link, price formatting, and disables publish without active version', () => {
    render(
      <StudioDesignsManager
        designs={[
          {
            id: '019c0000-0000-7000-8000-000000000401',
            name: 'Botanical Sage',
            studio_price_idr: 0,
            studio_published: true,
            remix_count: 14,
            current_version_id: '019c0000-0000-7000-8000-000000000501',
            active_version_number: 3,
            studio_published_version_id: '019c0000-0000-7000-8000-000000000500',
            published_version_number: 1,
            updated_at: '2026-04-01T10:00:00Z',
          },
          {
            id: '019c0000-0000-7000-8000-000000000402',
            name: 'Royal Javanese Gold',
            studio_price_idr: 79000,
            studio_published: false,
            remix_count: 2,
            current_version_id: null,
            active_version_number: null,
            studio_published_version_id: null,
            published_version_number: null,
            updated_at: '2026-04-02T10:00:00Z',
          },
        ]}
      />,
    );

    expect(screen.getByText('Botanical Sage')).toBeDefined();
    expect(screen.getByText('Free')).toBeDefined();
    expect(screen.getByText('v3')).toBeDefined();
    expect(screen.getByText('Gallery v1')).toBeDefined();
    expect(screen.getByText('Royal Javanese Gold')).toBeDefined();
    expect(screen.getByText(/Rp\s+79\.000/)).toBeDefined();

    const canvasLinks = screen.getAllByRole('link', { name: /Open Canvas/i });
    expect(canvasLinks[0]?.getAttribute('href')).toBe(
      '/admin/studio-designs/019c0000-0000-7000-8000-000000000401',
    );

    const publishButton = screen.getByRole('button', {
      name: /^Publish Royal Javanese Gold$/i,
    });
    expect(publishButton.hasAttribute('disabled')).toBe(true);

    const unpublishButton = screen.getByRole('button', {
      name: /^Unpublish Botanical Sage$/i,
    });
    fireEvent.click(unpublishButton);
    expect(
      studioActionMocks.toggleStudioDesignPublishAction,
    ).toHaveBeenCalledWith({
      designId: '019c0000-0000-7000-8000-000000000401',
      studioPublished: false,
    });
  });
});

describe('WeddingsConsole UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('filters weddings, inspects payment/credit ledgers, and triggers slug override', () => {
    render(
      <WeddingsConsole
        weddings={[
          {
            id: '019c0000-0000-7000-8000-000000000202',
            slug: 'rina-budi',
            status: 'published',
            is_paid: true,
            starter_credits_remaining: 4,
            published_design_version_id: '019c0000-0000-7000-8000-000000000404',
            published_at: '2026-04-01T10:00:00Z',
            created_at: '2026-03-01T10:00:00Z',
            owner_id: '019c0000-0000-7000-8000-000000000101',
            owner_name: 'Rina Putri',
            owner_email: 'rina@example.com',
            owner_wallet_credits: 12,
          },
        ]}
        users={[
          {
            id: '019c0000-0000-7000-8000-000000000101',
            display_name: 'Rina Putri',
            email: 'rina@example.com',
            wallet_credits_balance: 12,
            created_at: '2026-03-01T10:00:00Z',
            wedding_count: 1,
          },
        ]}
        paymentHistories={[
          {
            id: 'ph-1',
            wedding_id: '019c0000-0000-7000-8000-000000000202',
            billing_order_id: 'order-1',
            entry_type: 'payment',
            amount_idr: 99000,
            payment_method: 'bank_transfer',
            reference_code: 'BCA-123',
            admin_notes: 'Verified transfer',
            recorded_at: '2026-04-01T09:00:00Z',
          },
        ]}
        creditTransactions={[
          {
            id: 'tx-1',
            bucket: 'wedding_starter',
            wedding_id: '019c0000-0000-7000-8000-000000000202',
            user_id: '019c0000-0000-7000-8000-000000000101',
            delta: 5,
            reason: 'wedding_starter_grant',
            note: 'Initial grant',
            created_at: '2026-03-01T10:00:00Z',
          },
        ]}
        paidOrders={[]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Inspect rina-budi/i }));

    expect(screen.getByText('Wedding: /wedding/rina-budi')).toBeDefined();
    expect(screen.getByText('Verified transfer')).toBeDefined();
    expect(screen.getByText('Initial grant')).toBeDefined();

    const slugInput = screen.getByLabelText('Wedding Slug');
    fireEvent.change(slugInput, { target: { value: 'rina-budi-2026' } });
    fireEvent.click(
      screen.getByRole('button', { name: 'Override Slug', hidden: true }),
    );

    expect(
      weddingActionMocks.adminOverrideWeddingSlugAction,
    ).toHaveBeenCalledWith({
      weddingId: '019c0000-0000-7000-8000-000000000202',
      newSlug: 'rina-budi-2026',
    });
  });
});
