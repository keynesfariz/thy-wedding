import { describe, expect, it } from 'vitest';
import { formatIdr } from '@/lib/billing/idr';
import {
  calculateWeddingCheckout,
  type CatalogPriceItem,
} from '@/lib/billing/checkout';
import {
  adminAdjustCreditsSchema,
  adminPaymentAdjustmentSchema,
  cancelOrRejectBillingOrderSchema,
  markBillingOrderPaidSchema,
  pricingCatalogUpdateSchema,
  submitCreditTopupSchema,
  submitWeddingOrderSchema,
} from '@/lib/billing/schemas';

const CATALOG: CatalogPriceItem[] = [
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
  {
    code: 'feature_love_story',
    itemType: 'feature',
    label: 'Love Story Timeline',
    priceIdr: 29000,
    isActive: true,
  },
  {
    code: 'exclusive_design_upgrade',
    itemType: 'exclusive_upgrade',
    label: 'Exclusive Design Upgrade',
    priceIdr: 149000,
    isActive: true,
  },
];

describe('formatIdr', () => {
  it('formats zero, positive, large, and negative integer IDR values deterministically', () => {
    expect(formatIdr(0)).toBe('Rp\u00a00');
    expect(formatIdr(99000)).toBe('Rp\u00a099.000');
    expect(formatIdr(1250000)).toBe('Rp\u00a01.250.000');
    expect(formatIdr(-49000)).toBe('-Rp\u00a049.000');
  });
});

describe('calculateWeddingCheckout', () => {
  it('calculates initial_publish totals across Base, enabled unpaid features, Exclusive, and paid Studio Design', () => {
    const summary = calculateWeddingCheckout({
      isPaid: false,
      catalog: CATALOG,
      features: [
        {
          featureKey: 'hero',
          isPaidFeature: false,
          enabled: true,
          billingStatus: 'free',
        },
        {
          featureKey: 'smart_rsvp',
          isPaidFeature: true,
          enabled: true,
          billingStatus: 'unpaid',
        },
        {
          featureKey: 'love_story',
          isPaidFeature: true,
          enabled: false,
          billingStatus: 'unpaid',
        },
        {
          featureKey: 'wishes',
          isPaidFeature: true,
          enabled: true,
          billingStatus: 'unpaid',
        },
      ],
      designs: [
        {
          id: '01900000-0000-7000-8000-000000000001',
          name: 'Editorial Ivory',
          tier: 'exclusive',
          exclusiveBillingStatus: 'unpaid',
          studioAncestor: {
            id: '01900000-0000-7000-8000-000000000002',
            name: 'Paid Studio Serif',
            studioPriceIdr: 120000,
            entitlementStatus: 'unpaid',
          },
        },
        {
          id: '01900000-0000-7000-8000-000000000003',
          name: 'Free Remix',
          tier: 'open',
          exclusiveBillingStatus: 'none',
          studioAncestor: {
            id: '01900000-0000-7000-8000-000000000004',
            name: 'Free Studio Starter',
            studioPriceIdr: 0,
            entitlementStatus: 'unpaid',
          },
        },
      ],
    });

    expect(summary.orderKind).toBe('initial_publish');
    expect(summary.paidItems).toHaveLength(0);
    expect(summary.pendingItems).toHaveLength(0);
    expect(summary.unpaidItems).toHaveLength(5);
    expect(summary.dueNowIdr).toBe(476000);
    expect(summary.totalPaidIdr).toBe(0);
    expect(summary.pendingIdr).toBe(0);
    expect(summary.missingCatalogCodes).toEqual([]);
  });

  it('separates paid, pending_verification, and unpaid delta items on a paid wedding', () => {
    const summary = calculateWeddingCheckout({
      isPaid: true,
      catalog: CATALOG,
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
          billingStatus: 'pending_verification',
        },
        {
          featureKey: 'love_story',
          isPaidFeature: true,
          enabled: true,
          billingStatus: 'unpaid',
        },
      ],
      designs: [
        {
          id: '01900000-0000-7000-8000-000000000001',
          name: 'Editorial Ivory',
          tier: 'exclusive',
          exclusiveBillingStatus: 'paid',
          studioAncestor: {
            id: '01900000-0000-7000-8000-000000000002',
            name: 'Paid Studio Serif',
            studioPriceIdr: 120000,
            entitlementStatus: 'paid',
          },
        },
      ],
    });

    expect(summary.orderKind).toBe('delta_upgrade');
    expect(summary.totalPaidIdr).toBe(99000 + 79000 + 149000 + 120000);
    expect(summary.pendingIdr).toBe(29000);
    expect(summary.dueNowIdr).toBe(29000);
    expect(summary.unpaidItems.map((i) => i.featureKey)).toEqual([
      'love_story',
    ]);
    expect(summary.pendingItems.map((i) => i.featureKey)).toEqual(['wishes']);
  });

  it('retains paid items after deactivation removes them from the active catalog', () => {
    const summary = calculateWeddingCheckout({
      isPaid: true,
      catalog: [],
      features: [
        {
          featureKey: 'wishes',
          isPaidFeature: true,
          enabled: false,
          billingStatus: 'paid',
        },
      ],
      designs: [],
      storedOrders: [
        {
          status: 'paid',
          items: [
            {
              itemType: 'base_wedding',
              labelSnapshot: 'Invitation',
              unitPriceIdr: 89000,
            },
            {
              itemType: 'feature',
              featureKey: 'wishes',
              labelSnapshot: 'Wedding Wishes',
              unitPriceIdr: 25000,
            },
          ],
        },
      ],
    });

    expect(summary.paidItems.map((item) => item.label)).toEqual([
      'Invitation',
      'Wedding Wishes',
    ]);
    expect(summary.totalPaidIdr).toBe(114000);
    expect(summary.missingCatalogCodes).toEqual([]);
  });

  it('reports missing or inactive catalog codes and deduplicates repeated paid studio ancestors', () => {
    const sharedStudio = {
      id: '01900000-0000-7000-8000-000000000002',
      name: 'Paid Studio Serif',
      studioPriceIdr: 120000,
      entitlementStatus: 'unpaid' as const,
    };

    const summary = calculateWeddingCheckout({
      isPaid: true,
      catalog: CATALOG.map((item) =>
        item.code === 'feature_love_story'
          ? { ...item, isActive: false }
          : item,
      ),
      features: [
        {
          featureKey: 'love_story',
          isPaidFeature: true,
          enabled: true,
          billingStatus: 'unpaid',
        },
      ],
      designs: [
        {
          id: '01900000-0000-7000-8000-000000000010',
          name: 'Remix 1',
          tier: 'open',
          exclusiveBillingStatus: 'none',
          studioAncestor: sharedStudio,
        },
        {
          id: '01900000-0000-7000-8000-000000000011',
          name: 'Remix 2',
          tier: 'open',
          exclusiveBillingStatus: 'none',
          studioAncestor: sharedStudio,
        },
      ],
    });

    expect(summary.missingCatalogCodes).toEqual(['feature_love_story']);
    expect(summary.unpaidItems).toHaveLength(1);
    expect(summary.dueNowIdr).toBe(120000);
  });

  it('bills Exclusive Designs whose exclusiveBillingStatus is default none without deadlock', () => {
    const summary = calculateWeddingCheckout({
      isPaid: false,
      activeDesignId: '01900000-0000-7000-8000-000000000021',
      catalog: CATALOG,
      features: [],
      designs: [
        {
          id: '01900000-0000-7000-8000-000000000021',
          name: 'Default None Exclusive',
          tier: 'exclusive',
          exclusiveBillingStatus: 'none',
        },
      ],
    });

    expect(summary.unpaidItems.map((i) => i.itemType)).toEqual([
      'base_wedding',
      'exclusive_upgrade',
    ]);
    expect(summary.dueNowIdr).toBe(99000 + 149000);
  });

  it('scopes unpaid Exclusive and paid Studio Design billing to activeDesignId so unused drafts are not force-billed', () => {
    const activeId = '01900000-0000-7000-8000-000000000031';
    const unusedDraftId = '01900000-0000-7000-8000-000000000032';

    const summary = calculateWeddingCheckout({
      isPaid: false,
      activeDesignId: activeId,
      catalog: CATALOG,
      features: [],
      designs: [
        {
          id: activeId,
          name: 'Active Open Free',
          tier: 'open',
          exclusiveBillingStatus: 'none',
        },
        {
          id: unusedDraftId,
          name: 'Unused Exclusive Studio Draft',
          tier: 'exclusive',
          exclusiveBillingStatus: 'none',
          studioAncestor: {
            id: '01900000-0000-7000-8000-000000000033',
            name: 'Paid Studio Serif',
            studioPriceIdr: 120000,
            entitlementStatus: 'unpaid',
          },
        },
      ],
    });

    expect(summary.unpaidItems.map((i) => i.itemType)).toEqual([
      'base_wedding',
    ]);
    expect(summary.dueNowIdr).toBe(99000);
  });
});

describe('billing & admin Zod schemas', () => {
  const validUuid = '01900000-0000-7000-8000-000000000001';

  it('validates wedding checkout and credit top-up submissions', () => {
    expect(
      submitWeddingOrderSchema.safeParse({
        orderKind: 'initial_publish',
        weddingId: validUuid,
        transferReference: '  BCA-12345  ',
        coupleNote: 'Paid via m-BCA',
      }).success,
    ).toBe(true);

    expect(
      submitCreditTopupSchema.safeParse({
        creditPackCode: 'credit_pack_10',
        transferReference: 'QRIS-01',
      }).success,
    ).toBe(true);

    expect(
      submitCreditTopupSchema.safeParse({
        creditPackCode: '   ',
      }).success,
    ).toBe(false);
  });

  it('validates payment verification, rejection, and pricing catalog updates', () => {
    expect(
      markBillingOrderPaidSchema.safeParse({
        orderId: validUuid,
        paymentMethod: 'bank_transfer',
        referenceCode: 'MUTASI-01',
        adminNotes: 'Verified',
      }).success,
    ).toBe(true);

    expect(
      cancelOrRejectBillingOrderSchema.safeParse({
        orderId: validUuid,
        reason: 'Transfer not found',
      }).success,
    ).toBe(true);

    expect(
      pricingCatalogUpdateSchema.safeParse({
        code: 'base_wedding',
        label: 'Base Wedding',
        priceIdr: 99000,
        creditsGranted: 0,
        isActive: true,
      }).success,
    ).toBe(true);

    expect(
      pricingCatalogUpdateSchema.safeParse({
        code: 'base_wedding',
        label: 'Base Wedding',
        priceIdr: -1,
        creditsGranted: 0,
        isActive: true,
      }).success,
    ).toBe(false);
  });

  it('enforces non-positive refunds/reverts and non-zero credit adjustments', () => {
    expect(
      adminPaymentAdjustmentSchema.safeParse({
        entryType: 'refund',
        amountIdr: 50000,
        paymentMethod: 'bank_transfer',
        adminNotes: 'Invalid positive refund',
        weddingId: validUuid,
      }).success,
    ).toBe(false);

    expect(
      adminPaymentAdjustmentSchema.safeParse({
        entryType: 'revert',
        amountIdr: -99000,
        paymentMethod: 'bank_transfer',
        adminNotes: 'Chargeback revert',
        weddingId: validUuid,
        billingOrderId: validUuid,
        markOrderRefunded: true,
        revertWeddingUnpaid: true,
      }).success,
    ).toBe(true);

    expect(
      adminAdjustCreditsSchema.safeParse({
        bucket: 'user_wallet',
        delta: 0,
        reason: 'admin_adjustment',
        note: 'Zero rejected',
        userId: validUuid,
      }).success,
    ).toBe(false);

    expect(
      adminAdjustCreditsSchema.safeParse({
        bucket: 'user_wallet',
        delta: 5,
        reason: 'admin_grant',
        note: 'Courtesy grant',
        userId: validUuid,
      }).success,
    ).toBe(true);

    expect(
      adminAdjustCreditsSchema.safeParse({
        bucket: 'wedding_starter',
        delta: -1,
        reason: 'admin_adjustment',
        note: 'Missing weddingId',
      }).success,
    ).toBe(false);
  });
});
