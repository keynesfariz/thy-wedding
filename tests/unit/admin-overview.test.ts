import { describe, expect, it } from 'vitest';
import { summarizeAdminOverview } from '@/lib/admin/overview';

describe('summarizeAdminOverview', () => {
  it('computes net verified integer-IDR revenue and AI generation health metrics', () => {
    const summary = summarizeAdminOverview({
      paymentAmounts: [99000, 79000, -29000, 49000],
      generationRuns: [
        { status: 'succeeded', fallback_triggered: false },
        { status: 'succeeded', fallback_triggered: true },
        { status: 'failed', fallback_triggered: false },
        { status: 'running', fallback_triggered: false },
      ],
    });

    expect(summary).toEqual({
      verifiedRevenueIdr: 198000,
      aiTotalRuns: 4,
      aiSucceededRuns: 2,
      aiFailedRuns: 1,
      aiFallbackRuns: 1,
      aiSuccessRatePercent: 67,
    });
  });

  it('handles empty payment and generation histories cleanly', () => {
    const summary = summarizeAdminOverview({
      paymentAmounts: [],
      generationRuns: [],
    });

    expect(summary).toEqual({
      verifiedRevenueIdr: 0,
      aiTotalRuns: 0,
      aiSucceededRuns: 0,
      aiFailedRuns: 0,
      aiFallbackRuns: 0,
      aiSuccessRatePercent: null,
    });
  });
});
