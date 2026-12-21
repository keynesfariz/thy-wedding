import { describe, expect, it } from 'vitest';
import {
  evaluatePublishReadiness,
  getDashboardBanner,
} from '@/lib/billing/publish-readiness';

describe('evaluatePublishReadiness', () => {
  it('returns ready with no blockers when base is paid, published design version exists, and design entitlements are paid', () => {
    const result = evaluatePublishReadiness({
      isPaid: true,
      publishedDesignVersionId: '01900000-0000-7000-8000-000000000010',
      publishedDesign: {
        tier: 'exclusive',
        exclusiveBillingStatus: 'paid',
        studioDesignLocked: false,
      },
    });

    expect(result.canPublish).toBe(true);
    expect(result.blockers).toEqual([]);
  });

  it('blocks unpaid base wedding with a link to billing', () => {
    const result = evaluatePublishReadiness({
      isPaid: false,
      publishedDesignVersionId: '01900000-0000-7000-8000-000000000010',
      publishedDesign: {
        tier: 'open',
        exclusiveBillingStatus: 'none',
        studioDesignLocked: false,
      },
    });

    expect(result.canPublish).toBe(false);
    expect(result.blockers).toEqual([
      expect.objectContaining({
        code: 'base_unpaid',
        target: 'billing',
      }),
    ]);
  });

  it('blocks missing published_design_version_id with a link to designs', () => {
    const result = evaluatePublishReadiness({
      isPaid: true,
      publishedDesignVersionId: null,
      publishedDesign: null,
    });

    expect(result.canPublish).toBe(false);
    expect(result.blockers).toEqual([
      expect.objectContaining({
        code: 'missing_design',
        target: 'designs',
      }),
    ]);
  });

  it('blocks unpaid exclusive upgrade and unpaid paid studio design with links to billing', () => {
    const result = evaluatePublishReadiness({
      isPaid: true,
      publishedDesignVersionId: '01900000-0000-7000-8000-000000000010',
      publishedDesign: {
        tier: 'exclusive',
        exclusiveBillingStatus: 'unpaid',
        studioDesignLocked: true,
      },
    });

    expect(result.canPublish).toBe(false);
    expect(result.blockers.map((b) => b.code)).toEqual([
      'exclusive_unpaid',
      'studio_unpaid',
    ]);
    expect(result.blockers.every((b) => b.target === 'billing')).toBe(true);
  });
});

describe('getDashboardBanner', () => {
  it('shows pending verification banner when an order is pending', () => {
    expect(
      getDashboardBanner({
        status: 'draft',
        isPaid: false,
        hasPendingOrder: true,
        unpaidDeltaCount: 0,
      }),
    ).toBe('Payment awaiting verification');

    expect(
      getDashboardBanner({
        status: 'published',
        isPaid: true,
        hasPendingOrder: true,
        unpaidDeltaCount: 0,
      }),
    ).toBe(
      'Your wedding is live! Add-on payment awaiting verification — new add-ons stay hidden until verified.',
    );
  });

  it('shows live-with-unpaid-delta-items banner with exact count when published and unpaid add-ons exist', () => {
    expect(
      getDashboardBanner({
        status: 'published',
        isPaid: true,
        hasPendingOrder: false,
        unpaidDeltaCount: 1,
      }),
    ).toBe(
      'Your wedding is live! You have 1 unpaid add-on hidden until verified.',
    );

    expect(
      getDashboardBanner({
        status: 'published',
        isPaid: true,
        hasPendingOrder: false,
        unpaidDeltaCount: 3,
      }),
    ).toBe(
      'Your wedding is live! You have 3 unpaid add-ons hidden until verified.',
    );
  });

  it('shows unpaid draft banner when draft and unpaid', () => {
    expect(
      getDashboardBanner({
        status: 'draft',
        isPaid: false,
        hasPendingOrder: false,
        unpaidDeltaCount: 0,
      }),
    ).toBe('Draft · Payment required before publishing');
  });

  it('returns null when live with no pending orders or unpaid delta items', () => {
    expect(
      getDashboardBanner({
        status: 'published',
        isPaid: true,
        hasPendingOrder: false,
        unpaidDeltaCount: 0,
      }),
    ).toBeNull();
  });
});
