import { describe, expect, it } from 'vitest';
import {
  buildTelemetryHref,
  computeTelemetrySummary,
  formatTelemetryLatency,
  formatTelemetryPercent,
  formatTelemetryUsd,
  hasActiveTelemetryFilters,
  parseTelemetryFilters,
  type TelemetryRunMetrics,
} from '@/lib/admin/telemetry';

describe('computeTelemetrySummary', () => {
  it('returns zeroed summary for an empty run set', () => {
    expect(computeTelemetrySummary([])).toEqual({
      totalRuns: 0,
      succeededRuns: 0,
      failedRuns: 0,
      runningRuns: 0,
      successRatePct: 0,
      fallbackCount: 0,
      fallbackRatePct: 0,
      repairRetryCount: 0,
      repairRetryRatePct: 0,
      refundOrStaleCount: 0,
      medianLatencyMs: null,
      p95LatencyMs: null,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      totalEstimatedCostUsd: 0,
    });
  });

  it('aggregates reliability rates, latency percentiles, tokens, and USD spend', () => {
    const runs: TelemetryRunMetrics[] = [
      {
        status: 'succeeded',
        fallback_triggered: false,
        repair_retry_triggered: false,
        credit_refunded_at: null,
        error_code: null,
        latency_ms: 1000,
        input_tokens: 1200,
        output_tokens: 600,
        estimated_cost_usd: 0.012,
      },
      {
        status: 'succeeded',
        fallback_triggered: true,
        repair_retry_triggered: true,
        credit_refunded_at: null,
        error_code: null,
        latency_ms: 2000,
        input_tokens: 1500,
        output_tokens: 700,
        estimated_cost_usd: 0.015,
      },
      {
        status: 'succeeded',
        fallback_triggered: false,
        repair_retry_triggered: false,
        credit_refunded_at: null,
        error_code: null,
        latency_ms: 3000,
        input_tokens: 1000,
        output_tokens: 500,
        estimated_cost_usd: 0.01,
      },
      {
        status: 'failed',
        fallback_triggered: true,
        repair_retry_triggered: false,
        credit_refunded_at: '2026-04-01T10:00:00Z',
        error_code: 'stale_timeout',
        latency_ms: 9000,
        input_tokens: 800,
        output_tokens: 0,
        estimated_cost_usd: 0.005,
      },
      {
        status: 'running',
        fallback_triggered: false,
        repair_retry_triggered: false,
        credit_refunded_at: null,
        error_code: null,
        latency_ms: null,
        input_tokens: null,
        output_tokens: null,
        estimated_cost_usd: null,
      },
    ];

    const summary = computeTelemetrySummary(runs);
    expect(summary.totalRuns).toBe(5);
    expect(summary.succeededRuns).toBe(3);
    expect(summary.failedRuns).toBe(1);
    expect(summary.runningRuns).toBe(1);
    expect(summary.successRatePct).toBe(75);
    expect(summary.fallbackCount).toBe(2);
    expect(summary.fallbackRatePct).toBe(40);
    expect(summary.repairRetryCount).toBe(1);
    expect(summary.repairRetryRatePct).toBe(20);
    expect(summary.refundOrStaleCount).toBe(1);
    expect(summary.medianLatencyMs).toBe(2500);
    expect(summary.p95LatencyMs).toBe(9000);
    expect(summary.totalInputTokens).toBe(4500);
    expect(summary.totalOutputTokens).toBe(1800);
    expect(summary.totalEstimatedCostUsd).toBeCloseTo(0.042, 6);
  });
});

describe('parseTelemetryFilters', () => {
  const validDesignId = '019c0000-0000-7000-8000-000000000401';

  it('applies safe defaults for missing or invalid search params', () => {
    expect(parseTelemetryFilters({})).toEqual({
      status: 'all',
      flag: 'all',
      range: '30d',
      designId: 'all',
      page: 1,
    });
    expect(
      parseTelemetryFilters({
        status: 'bogus',
        flag: 'invalid',
        range: '1y',
        designId: 'not-a-uuid',
        page: '-3',
      }),
    ).toEqual({
      status: 'all',
      flag: 'all',
      range: '30d',
      designId: 'all',
      page: 1,
    });
  });

  it('preserves valid filter values including designId', () => {
    expect(
      parseTelemetryFilters({
        status: 'failed',
        flag: 'refunded',
        range: '7d',
        designId: validDesignId,
        page: '3',
      }),
    ).toEqual({
      status: 'failed',
      flag: 'refunded',
      range: '7d',
      designId: validDesignId,
      page: 3,
    });
  });
});

describe('telemetry formatters', () => {
  const validDesignId = '019c0000-0000-7000-8000-000000000401';

  it('formats percent, latency, and USD deterministically', () => {
    expect(formatTelemetryPercent(75.25)).toBe('75.3%');
    expect(formatTelemetryLatency(null)).toBe('—');
    expect(formatTelemetryLatency(850)).toBe('850 ms');
    expect(formatTelemetryLatency(2450)).toBe('2.45 s');
    expect(formatTelemetryUsd(0.0425)).toBe('$0.0425');
    expect(
      buildTelemetryHref({
        status: 'all',
        flag: 'all',
        range: '30d',
        designId: 'all',
        page: 1,
      }),
    ).toBe('/admin/telemetry');
    expect(
      buildTelemetryHref({
        status: 'failed',
        flag: 'refunded',
        range: '7d',
        designId: validDesignId,
        page: 2,
      }),
    ).toBe(
      `/admin/telemetry?status=failed&flag=refunded&range=7d&designId=${validDesignId}&page=2`,
    );
    expect(
      hasActiveTelemetryFilters({
        status: 'all',
        flag: 'all',
        range: '30d',
        designId: 'all',
        page: 1,
      }),
    ).toBe(false);
    expect(
      hasActiveTelemetryFilters({
        status: 'all',
        flag: 'all',
        range: '30d',
        designId: validDesignId,
        page: 1,
      }),
    ).toBe(true);
  });
});
