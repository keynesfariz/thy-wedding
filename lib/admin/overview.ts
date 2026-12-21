import { formatAdminTimestamp } from '@/lib/admin/format';
import { orderKindLabel } from '@/lib/admin/payments';

interface OverviewGenerationRunSample {
  status: string;
  fallback_triggered: boolean;
}

export interface AdminOverviewSummary {
  verifiedRevenueIdr: number;
  aiTotalRuns: number;
  aiSucceededRuns: number;
  aiFailedRuns: number;
  aiFallbackRuns: number;
  aiSuccessRatePercent: number | null;
}

export interface OverviewPendingOrderItem {
  id: string;
  kindLabel: string;
  slugLabel: string | null;
  buyerLabel: string;
  totalIdr: number;
  submittedLabel: string;
}

export interface OverviewRecentPaymentItem {
  id: string;
  entryType: string;
  badgeVariant: 'default' | 'secondary';
  slugLabel: string | null;
  paymentMethod: string;
  referenceCode: string | null;
  amountIdr: number;
  recordedLabel: string;
}

export function mapOverviewPendingOrder(row: {
  id: string;
  order_kind: string;
  total_idr: number;
  submitted_at: string | null;
  created_at: string;
  weddings: { slug: string } | null;
  profiles: { display_name: string | null } | null;
}): OverviewPendingOrderItem {
  return {
    id: row.id,
    kindLabel: orderKindLabel(row.order_kind),
    slugLabel: row.weddings ? `/${row.weddings.slug}` : null,
    buyerLabel: row.profiles?.display_name || '—',
    totalIdr: row.total_idr,
    submittedLabel: formatAdminTimestamp(row.submitted_at || row.created_at),
  };
}

export function mapOverviewRecentPayment(row: {
  id: string;
  entry_type: string;
  amount_idr: number;
  payment_method: string;
  reference_code: string | null;
  recorded_at: string;
  weddings: { slug: string } | null;
}): OverviewRecentPaymentItem {
  return {
    id: row.id,
    entryType: row.entry_type,
    badgeVariant: row.entry_type === 'payment' ? 'default' : 'secondary',
    slugLabel: row.weddings ? `/${row.weddings.slug}` : null,
    paymentMethod: row.payment_method,
    referenceCode: row.reference_code,
    amountIdr: row.amount_idr,
    recordedLabel: formatAdminTimestamp(row.recorded_at),
  };
}

export function summarizeAdminOverview({
  paymentAmounts,
  generationRuns,
}: {
  paymentAmounts: readonly number[];
  generationRuns: readonly OverviewGenerationRunSample[];
}): AdminOverviewSummary {
  let verifiedRevenueIdr = 0;
  for (const amount of paymentAmounts) {
    verifiedRevenueIdr += amount;
  }

  let aiSucceededRuns = 0;
  let aiFailedRuns = 0;
  let aiFallbackRuns = 0;

  for (const run of generationRuns) {
    if (run.status === 'succeeded') aiSucceededRuns += 1;
    if (run.status === 'failed') aiFailedRuns += 1;
    if (run.fallback_triggered) aiFallbackRuns += 1;
  }

  const completed = aiSucceededRuns + aiFailedRuns;
  const aiSuccessRatePercent =
    completed > 0 ? Math.round((aiSucceededRuns / completed) * 100) : null;

  return {
    verifiedRevenueIdr,
    aiTotalRuns: generationRuns.length,
    aiSucceededRuns,
    aiFailedRuns,
    aiFallbackRuns,
    aiSuccessRatePercent,
  };
}
