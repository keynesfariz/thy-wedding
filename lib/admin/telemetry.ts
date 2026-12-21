type TelemetryStatusFilter = 'all' | 'succeeded' | 'failed' | 'running';
type TelemetryFlagFilter = 'all' | 'fallback' | 'repair' | 'refunded';
type TelemetryRangeFilter = '7d' | '30d' | '90d' | 'all';

export interface TelemetryFilters {
  status: TelemetryStatusFilter;
  flag: TelemetryFlagFilter;
  range: TelemetryRangeFilter;
  designId: string;
  page: number;
}

export interface TelemetryRunMetrics {
  status: string;
  fallback_triggered: boolean;
  repair_retry_triggered: boolean;
  credit_refunded_at: string | null;
  error_code: string | null;
  latency_ms: number | null;
  input_tokens: number | null;
  output_tokens: number | null;
  estimated_cost_usd: number | null;
}

export interface TelemetryRunRow extends TelemetryRunMetrics {
  id: string;
  design_id: string;
  designs?: { name: string } | null;
  wedding_id: string | null;
  phase: string;
  credit_source: string;
  model_used: string | null;
  sanitizer_warnings_count: number;
  started_at: string;
  completed_at: string | null;
}

export interface TelemetryDesignOption {
  id: string;
  name: string;
}

export interface TelemetrySummary {
  totalRuns: number;
  succeededRuns: number;
  failedRuns: number;
  runningRuns: number;
  successRatePct: number;
  fallbackCount: number;
  fallbackRatePct: number;
  repairRetryCount: number;
  repairRetryRatePct: number;
  refundOrStaleCount: number;
  medianLatencyMs: number | null;
  p95LatencyMs: number | null;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalEstimatedCostUsd: number;
}

export const TELEMETRY_PAGE_SIZE = 25;

const VALID_STATUSES = new Set<string>(['succeeded', 'failed', 'running']);
const VALID_FLAGS = new Set<string>(['fallback', 'repair', 'refunded']);
const VALID_RANGES = new Set<string>(['7d', '30d', '90d', 'all']);
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const RANGE_DAYS: Record<Exclude<TelemetryRangeFilter, 'all'>, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
};

function pickEnum<T extends string>(
  value: string | undefined,
  allowed: Set<string>,
  fallback: T,
): T {
  return value && allowed.has(value) ? (value as T) : fallback;
}

function parseDesignIdFilter(value: string | undefined): string {
  const trimmed = value?.trim();
  return trimmed && UUID_PATTERN.test(trimmed) ? trimmed : 'all';
}

export function rangeStartIso(range: TelemetryRangeFilter): string | null {
  if (range === 'all') return null;
  const ms = RANGE_DAYS[range] * 24 * 60 * 60 * 1000;
  return new Date(Date.now() - ms).toISOString();
}

export function parseTelemetryFilters(params: {
  status?: string;
  flag?: string;
  range?: string;
  designId?: string;
  page?: string;
}): TelemetryFilters {
  const parsedPage = Number.parseInt(params.page ?? '1', 10);
  return {
    status: pickEnum<TelemetryStatusFilter>(
      params.status,
      VALID_STATUSES,
      'all',
    ),
    flag: pickEnum<TelemetryFlagFilter>(params.flag, VALID_FLAGS, 'all'),
    range: pickEnum<TelemetryRangeFilter>(params.range, VALID_RANGES, '30d'),
    designId: parseDesignIdFilter(params.designId),
    page: Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1,
  };
}

export function hasActiveTelemetryFilters(filters: TelemetryFilters): boolean {
  return (
    filters.status !== 'all' ||
    filters.flag !== 'all' ||
    filters.range !== '30d' ||
    filters.designId !== 'all'
  );
}

export function buildTelemetryHref(filters: TelemetryFilters): string {
  const params = new URLSearchParams();
  const entries: Array<[string, string, string]> = [
    ['status', filters.status, 'all'],
    ['flag', filters.flag, 'all'],
    ['range', filters.range, '30d'],
    ['designId', filters.designId, 'all'],
    ['page', String(filters.page), '1'],
  ];
  for (const [key, value, defaultValue] of entries) {
    if (value !== defaultValue) params.set(key, value);
  }
  const query = params.toString();
  return query ? `/admin/telemetry?${query}` : '/admin/telemetry';
}

function computePercentile(
  sorted: number[],
  percentile: number,
): number | null {
  if (sorted.length === 0) return null;
  if (percentile === 50 && sorted.length % 2 === 0) {
    const mid = sorted.length / 2;
    return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }
  const index = Math.min(
    sorted.length - 1,
    Math.ceil((percentile / 100) * sorted.length) - 1,
  );
  return sorted[Math.max(0, index)] ?? null;
}

function isRefundedOrStale(run: TelemetryRunMetrics): boolean {
  return run.credit_refunded_at !== null || run.error_code === 'stale_timeout';
}

function ratioPct(part: number, total: number): number {
  return total > 0 ? (part / total) * 100 : 0;
}

export function computeTelemetrySummary(
  runs: readonly TelemetryRunMetrics[],
): TelemetrySummary {
  const totalRuns = runs.length;
  const succeededRuns = runs.filter((r) => r.status === 'succeeded').length;
  const failedRuns = runs.filter((r) => r.status === 'failed').length;
  const runningRuns = runs.filter((r) => r.status === 'running').length;
  const fallbackCount = runs.filter((r) => r.fallback_triggered).length;
  const repairRetryCount = runs.filter((r) => r.repair_retry_triggered).length;
  const refundOrStaleCount = runs.filter(isRefundedOrStale).length;

  const latencies = runs
    .map((r) => r.latency_ms)
    .filter((ms): ms is number => typeof ms === 'number' && ms >= 0)
    .sort((a, b) => a - b);

  const totalInputTokens = runs.reduce(
    (sum, r) => sum + (r.input_tokens ?? 0),
    0,
  );
  const totalOutputTokens = runs.reduce(
    (sum, r) => sum + (r.output_tokens ?? 0),
    0,
  );
  const totalEstimatedCostUsd = runs.reduce(
    (sum, r) => sum + Number(r.estimated_cost_usd ?? 0),
    0,
  );

  return {
    totalRuns,
    succeededRuns,
    failedRuns,
    runningRuns,
    successRatePct: ratioPct(succeededRuns, succeededRuns + failedRuns),
    fallbackCount,
    fallbackRatePct: ratioPct(fallbackCount, totalRuns),
    repairRetryCount,
    repairRetryRatePct: ratioPct(repairRetryCount, totalRuns),
    refundOrStaleCount,
    medianLatencyMs: computePercentile(latencies, 50),
    p95LatencyMs: computePercentile(latencies, 95),
    totalInputTokens,
    totalOutputTokens,
    totalEstimatedCostUsd,
  };
}

export function formatTelemetryPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

export function formatTelemetryLatency(ms: number | null): string {
  if (ms === null) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function formatTelemetryUsd(value: number): string {
  return `$${value.toFixed(4)}`;
}

export function formatTelemetryCount(value: number): string {
  return String(Math.trunc(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function collectRunFlags(
  run: Pick<
    TelemetryRunMetrics,
    'fallback_triggered' | 'repair_retry_triggered' | 'credit_refunded_at'
  >,
): Array<{ label: string; variant: 'secondary' | 'outline' }> {
  const flags: Array<{ label: string; variant: 'secondary' | 'outline' }> = [];
  if (run.fallback_triggered) {
    flags.push({ label: 'Fallback', variant: 'secondary' });
  }
  if (run.repair_retry_triggered) {
    flags.push({ label: 'Repair', variant: 'secondary' });
  }
  if (run.credit_refunded_at) {
    flags.push({ label: 'Refunded', variant: 'outline' });
  }
  return flags;
}

export function formatRunDisplay(run: TelemetryRunRow) {
  return {
    model: run.model_used ?? '—',
    latency: formatTelemetryLatency(run.latency_ms),
    tokens: `${formatTelemetryCount(run.input_tokens ?? 0)} / ${formatTelemetryCount(run.output_tokens ?? 0)}`,
    usd: formatTelemetryUsd(Number(run.estimated_cost_usd ?? 0)),
    errorCode: run.error_code ?? '—',
    flags: collectRunFlags(run),
  };
}
