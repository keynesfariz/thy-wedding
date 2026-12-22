import Link from 'next/link';
import { AdminDataTable } from '@/app/(saas)/(admin)/admin-data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { TableCell, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/saas-page-header';
import { requireSaasAdminPage } from '@/lib/admin/auth';
import { formatAdminTimestamp } from '@/lib/admin/format';
import {
  buildTelemetryHref,
  computeTelemetrySummary,
  formatRunDisplay,
  formatTelemetryCount,
  formatTelemetryLatency,
  formatTelemetryPercent,
  formatTelemetryUsd,
  parseTelemetryFilters,
  rangeStartIso,
  TELEMETRY_PAGE_SIZE,
  type TelemetryDesignOption,
  type TelemetryFilters,
  type TelemetryRunRow,
  type TelemetrySummary,
} from '@/lib/admin/telemetry';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { TelemetryFilterBar } from './telemetry-filters';

type AdminDb = Awaited<ReturnType<typeof createSupabaseServerClient>>;

function KpiCard({
  label,
  value,
  subtext,
}: {
  label: string;
  value: string;
  subtext: string;
}) {
  return (
    <Card className="min-w-0">
      <CardHeader className="pb-2">
        <CardDescription className="wrap-anywhere">{label}</CardDescription>
        <CardTitle className="text-2xl wrap-anywhere tabular-nums">
          {value}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground text-xs wrap-anywhere">{subtext}</p>
      </CardContent>
    </Card>
  );
}

function TelemetryKpiGrid({ summary }: { summary: TelemetrySummary }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <KpiCard
        label="Total Runs"
        value={formatTelemetryCount(summary.totalRuns)}
        subtext={`${summary.succeededRuns} succeeded · ${summary.failedRuns} failed · ${summary.runningRuns} running`}
      />
      <KpiCard
        label="Success Rate"
        value={formatTelemetryPercent(summary.successRatePct)}
        subtext="Share of completed runs that succeeded"
      />
      <KpiCard
        label="Primary → Flash Fallback"
        value={formatTelemetryPercent(summary.fallbackRatePct)}
        subtext={`${summary.fallbackCount} fallback runs`}
      />
      <KpiCard
        label="Auto-Repair Retries"
        value={formatTelemetryPercent(summary.repairRetryRatePct)}
        subtext={`${summary.repairRetryCount} repair retry runs`}
      />
      <KpiCard
        label="Refunds / Stale Timeouts"
        value={formatTelemetryCount(summary.refundOrStaleCount)}
        subtext="Credit refunded or stale_timeout"
      />
      <KpiCard
        label="Latency (Median / p95)"
        value={`${formatTelemetryLatency(summary.medianLatencyMs)} / ${formatTelemetryLatency(summary.p95LatencyMs)}`}
        subtext="Across runs with recorded latency"
      />
      <KpiCard
        label="Token Volume"
        value={formatTelemetryCount(
          summary.totalInputTokens + summary.totalOutputTokens,
        )}
        subtext={`In ${formatTelemetryCount(summary.totalInputTokens)} · Out ${formatTelemetryCount(summary.totalOutputTokens)}`}
      />
      <KpiCard
        label="Estimated USD Spend"
        value={formatTelemetryUsd(summary.totalEstimatedCostUsd)}
        subtext="Sum of estimated_cost_usd"
      />
    </div>
  );
}

function statusBadgeVariant(status: string) {
  if (status === 'succeeded') return 'default' as const;
  if (status === 'failed') return 'destructive' as const;
  return 'secondary' as const;
}

function RunFlagBadges({
  flags,
}: {
  flags: Array<{ label: string; variant: 'secondary' | 'outline' }>;
}) {
  if (flags.length === 0) {
    return <span className="text-muted-foreground text-xs">—</span>;
  }

  return (
    <div className="flex flex-wrap gap-1">
      {flags.map((flag) => (
        <Badge key={flag.label} variant={flag.variant}>
          {flag.label}
        </Badge>
      ))}
    </div>
  );
}

function TelemetryRunTableRow({ run }: { run: TelemetryRunRow }) {
  const display = formatRunDisplay(run);
  const designLabel = run.designs?.name ?? run.design_id.slice(0, 8);

  return (
    <TableRow>
      <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
        {formatAdminTimestamp(run.started_at)}
      </TableCell>
      <TableCell className="text-xs">
        <p className="font-medium">{designLabel}</p>
        <p className="text-muted-foreground font-mono text-xs">
          {run.design_id.slice(0, 8)}
        </p>
      </TableCell>
      <TableCell>
        <Badge variant={statusBadgeVariant(run.status)}>{run.status}</Badge>
      </TableCell>
      <TableCell>
        <Badge variant="outline">{run.credit_source}</Badge>
      </TableCell>
      <TableCell className="font-mono text-xs">{display.model}</TableCell>
      <TableCell>
        <RunFlagBadges flags={display.flags} />
      </TableCell>
      <TableCell className="text-xs tabular-nums">{display.latency}</TableCell>
      <TableCell className="text-xs tabular-nums">{display.tokens}</TableCell>
      <TableCell className="text-xs tabular-nums">{display.usd}</TableCell>
      <TableCell className="font-mono text-xs">{display.errorCode}</TableCell>
    </TableRow>
  );
}

function TelemetryPagination({
  filters,
  totalPages,
}: {
  filters: TelemetryFilters;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;
  const hasPrev = filters.page > 1;
  const hasNext = filters.page < totalPages;

  return (
    <div className="flex items-center justify-between gap-2">
      <Button
        size="sm"
        variant="outline"
        disabled={!hasPrev}
        render={
          hasPrev ? (
            <Link
              href={buildTelemetryHref({ ...filters, page: filters.page - 1 })}
            />
          ) : undefined
        }>
        Previous
      </Button>
      <span className="text-muted-foreground text-xs">
        Page {filters.page} of {totalPages}
      </span>
      <Button
        size="sm"
        variant="outline"
        disabled={!hasNext}
        render={
          hasNext ? (
            <Link
              href={buildTelemetryHref({ ...filters, page: filters.page + 1 })}
            />
          ) : undefined
        }>
        Next
      </Button>
    </div>
  );
}

function applyLogFilters<
  T extends {
    gte: (col: string, val: string) => T;
    eq: (col: string, val: string | boolean) => T;
    or: (filter: string) => T;
  },
>(query: T, filters: TelemetryFilters, sinceIso: string | null): T {
  let next = sinceIso ? query.gte('started_at', sinceIso) : query;
  if (filters.status !== 'all') {
    next = next.eq('status', filters.status);
  }
  if (filters.designId !== 'all') {
    next = next.eq('design_id', filters.designId);
  }
  const flagApplicators: Record<TelemetryFilters['flag'], (q: T) => T> = {
    all: (q) => q,
    fallback: (q) => q.eq('fallback_triggered', true),
    repair: (q) => q.eq('repair_retry_triggered', true),
    refunded: (q) =>
      q.or('credit_refunded_at.not.is.null,error_code.eq.stale_timeout'),
  };
  return flagApplicators[filters.flag](next);
}

async function fetchTelemetryData(
  supabase: AdminDb,
  filters: TelemetryFilters,
) {
  const sinceIso = rangeStartIso(filters.range);
  const from = (filters.page - 1) * TELEMETRY_PAGE_SIZE;
  const to = from + TELEMETRY_PAGE_SIZE - 1;

  let metricsQuery = supabase
    .from('generation_runs')
    .select(
      'status, fallback_triggered, repair_retry_triggered, credit_refunded_at, error_code, latency_ms, input_tokens, output_tokens, estimated_cost_usd',
    );
  if (sinceIso) {
    metricsQuery = metricsQuery.gte('started_at', sinceIso);
  }
  if (filters.designId !== 'all') {
    metricsQuery = metricsQuery.eq('design_id', filters.designId);
  }

  const baseLogs = supabase
    .from('generation_runs')
    .select(
      'id, design_id, designs(name), wedding_id, status, phase, credit_source, credit_refunded_at, model_used, fallback_triggered, repair_retry_triggered, latency_ms, input_tokens, output_tokens, estimated_cost_usd, sanitizer_warnings_count, error_code, started_at, completed_at',
      { count: 'exact' },
    )
    .order('started_at', { ascending: false })
    .range(from, to);

  const logQuery = applyLogFilters(baseLogs, filters, sinceIso);

  const [{ data: metricRows }, { data: runRows, count }, { data: designRows }] =
    await Promise.all([
      metricsQuery.throwOnError(),
      logQuery.throwOnError(),
      supabase
        .from('designs')
        .select('id, name')
        .order('name', { ascending: true })
        .limit(200)
        .throwOnError(),
    ]);

  return {
    summary: computeTelemetrySummary(metricRows),
    runs: runRows as TelemetryRunRow[],
    designs: designRows as TelemetryDesignOption[],
    totalCount: count ?? runRows.length,
  };
}

export default async function AdminTelemetryPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    flag?: string;
    range?: string;
    designId?: string;
    page?: string;
  }>;
}) {
  await requireSaasAdminPage();
  const [rawParams, supabase] = await Promise.all([
    searchParams,
    createSupabaseServerClient(),
  ]);
  const filters = parseTelemetryFilters(rawParams);
  const { summary, runs, designs, totalCount } = await fetchTelemetryData(
    supabase,
    filters,
  );
  const totalPages = Math.max(1, Math.ceil(totalCount / TELEMETRY_PAGE_SIZE));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="AI Generation Telemetry"
        description="Aggregated reliability, latency, token usage, and estimated USD spend across generation runs. Zero couple PII is queried or displayed."
      />

      <Tabs defaultValue="summary">
        <TabsList aria-label="Telemetry sections">
          <TabsTrigger value="summary">Summary Metrics</TabsTrigger>
          <TabsTrigger value="runs">
            Generation Run Log
            <Badge variant="secondary" className="tabular-nums">
              {totalCount}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="summary">
          <TelemetryKpiGrid summary={summary} />
        </TabsContent>

        <TabsContent value="runs">
          <Card>
            <CardHeader className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Generation Run Log ({totalCount})</CardTitle>
                  <CardDescription>
                    Page {filters.page} of {totalPages}
                  </CardDescription>
                </div>
                <TelemetryFilterBar filters={filters} designs={designs} />
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <AdminDataTable
                isEmpty={runs.length === 0}
                emptyTitle="No generation runs match these filters"
                emptyDescription="Broaden the date range or reset status, design, and flag filters."
                headers={[
                  { label: 'Started' },
                  { label: 'Design' },
                  { label: 'Status' },
                  { label: 'Credit Source' },
                  { label: 'Model' },
                  { label: 'Flags' },
                  { label: 'Latency' },
                  { label: 'Tokens (In / Out)' },
                  { label: 'Est. USD' },
                  { label: 'Error' },
                ]}>
                {runs.map((run) => (
                  <TelemetryRunTableRow key={run.id} run={run} />
                ))}
              </AdminDataTable>

              <TelemetryPagination filters={filters} totalPages={totalPages} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
