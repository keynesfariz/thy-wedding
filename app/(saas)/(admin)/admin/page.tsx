import {
  ActivityIcon,
  ArrowRightIcon,
  CreditCardIcon,
  HeartIcon,
  PaletteIcon,
  TagIcon,
} from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/saas-page-header';
import { requireSaasAdminPage } from '@/lib/admin/auth';
import {
  mapOverviewPendingOrder,
  mapOverviewRecentPayment,
  summarizeAdminOverview,
  type AdminOverviewSummary,
  type OverviewPendingOrderItem,
  type OverviewRecentPaymentItem,
} from '@/lib/admin/overview';
import { formatIdr } from '@/lib/billing/idr';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const OPERATIONAL_SECTIONS = [
  {
    href: '/admin/payments',
    title: 'Verification Queue',
    description: 'Reconcile manual transfers and unlock paid entitlements.',
    icon: CreditCardIcon,
  },
  {
    href: '/admin/weddings',
    title: 'Weddings & Credits',
    description: 'Inspect Weddings, adjust AI Credits, and override slugs.',
    icon: HeartIcon,
  },
  {
    href: '/admin/studio-designs',
    title: 'Studio Designs',
    description: 'Author official Studio Designs, set IDR prices, and publish.',
    icon: PaletteIcon,
  },
  {
    href: '/admin/pricing',
    title: 'Pricing Catalog',
    description: 'Manage integer-IDR prices without mutating old bills.',
    icon: TagIcon,
  },
  {
    href: '/admin/telemetry',
    title: 'AI Telemetry',
    description: 'Monitor generation reliability, fallbacks, and latency.',
    icon: ActivityIcon,
  },
] as const;

function OverviewKpiGrid({
  pendingCount,
  publishedWeddingsCount,
  totalWeddingsCount,
  summary,
}: {
  pendingCount: number;
  publishedWeddingsCount: number;
  totalWeddingsCount: number;
  summary: AdminOverviewSummary;
}) {
  const healthLabel =
    summary.aiSuccessRatePercent !== null
      ? `${summary.aiSuccessRatePercent}%`
      : 'No runs';

  return (
    <section
      aria-label="Key operational metrics"
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Pending Verifications</CardDescription>
          <CardTitle className="text-2xl tabular-nums">
            {pendingCount}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Link
            href="/admin/payments"
            className="text-muted-foreground hover:text-foreground text-xs underline">
            Review verification queue
          </Link>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Published Weddings</CardDescription>
          <CardTitle className="text-2xl tabular-nums">
            {publishedWeddingsCount}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-muted-foreground text-xs">
          {totalWeddingsCount} total Weddings ·{' '}
          <Link
            href="/admin/weddings"
            className="hover:text-foreground underline">
            Manage
          </Link>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Verified Revenue (Net IDR)</CardDescription>
          <CardTitle className="text-2xl tabular-nums">
            {formatIdr(summary.verifiedRevenueIdr)}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Link
            href="/admin/payments?tab=paid"
            className="text-muted-foreground hover:text-foreground text-xs underline">
            Inspect paid orders
          </Link>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardDescription>AI Generation Health</CardDescription>
          <CardTitle className="text-2xl tabular-nums">{healthLabel}</CardTitle>
        </CardHeader>
        <CardContent className="text-muted-foreground text-xs">
          {summary.aiSucceededRuns} ok · {summary.aiFailedRuns} failed ·{' '}
          {summary.aiFallbackRuns} fallback ·{' '}
          <Link
            href="/admin/telemetry"
            className="hover:text-foreground underline">
            Telemetry
          </Link>
        </CardContent>
      </Card>
    </section>
  );
}

function PendingOrderRow({ order }: { order: OverviewPendingOrderItem }) {
  return (
    <TableRow>
      <TableCell>
        <p className="font-medium">{order.kindLabel}</p>
        {order.slugLabel && (
          <p className="text-muted-foreground text-xs">{order.slugLabel}</p>
        )}
      </TableCell>
      <TableCell>{order.buyerLabel}</TableCell>
      <TableCell className="text-right font-medium tabular-nums">
        {formatIdr(order.totalIdr)}
      </TableCell>
      <TableCell className="text-muted-foreground text-xs">
        {order.submittedLabel}
      </TableCell>
    </TableRow>
  );
}

function RecentPaymentRow({ entry }: { entry: OverviewRecentPaymentItem }) {
  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-2">
          <Badge variant={entry.badgeVariant}>{entry.entryType}</Badge>
          {entry.slugLabel && (
            <span className="text-muted-foreground text-xs">
              {entry.slugLabel}
            </span>
          )}
        </div>
      </TableCell>
      <TableCell className="text-xs">
        <p className="font-medium">{entry.paymentMethod}</p>
        {entry.referenceCode && (
          <p className="text-muted-foreground font-mono">
            {entry.referenceCode}
          </p>
        )}
      </TableCell>
      <TableCell className="text-right font-medium tabular-nums">
        {formatIdr(entry.amountIdr)}
      </TableCell>
      <TableCell className="text-muted-foreground text-xs">
        {entry.recordedLabel}
      </TableCell>
    </TableRow>
  );
}

function PendingOrdersCard({ orders }: { orders: OverviewPendingOrderItem[] }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <CardTitle>Oldest Pending Orders</CardTitle>
          <CardDescription>
            Awaiting manual bank transfer or QRIS verification.
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          render={<Link href="/admin/payments" />}>
          View Queue
        </Button>
      </CardHeader>
      <CardContent>
        {orders.length === 0 ? (
          <Empty className="border p-6">
            <EmptyHeader>
              <EmptyTitle className="text-sm">Queue clear</EmptyTitle>
              <EmptyDescription>
                No pending billing orders waiting for verification.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Buyer</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Submitted</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order) => (
                <PendingOrderRow key={order.id} order={order} />
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function RecentPaymentsCard({
  entries,
}: {
  entries: OverviewRecentPaymentItem[];
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <CardTitle>Recent Payment History</CardTitle>
          <CardDescription>
            Latest immutable ledger entries recorded by SaaS Admins.
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          render={<Link href="/admin/payments?tab=paid" />}>
          Paid Orders
        </Button>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <Empty className="border p-6">
            <EmptyHeader>
              <EmptyTitle className="text-sm">No payments yet</EmptyTitle>
              <EmptyDescription>
                Approved payments and manual adjustments will appear here.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Entry</TableHead>
                <TableHead>Method / Ref</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Recorded</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((entry) => (
                <RecentPaymentRow key={entry.id} entry={entry} />
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export default async function AdminOverviewPage() {
  await requireSaasAdminPage();
  const supabase = await createSupabaseServerClient();

  const [
    pendingCountResult,
    oldestPendingResult,
    publishedWeddingsResult,
    totalWeddingsResult,
    allPaymentsResult,
    recentPaymentsResult,
    recentRunsResult,
  ] = await Promise.all([
    supabase
      .from('billing_orders')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending_verification')
      .throwOnError(),
    supabase
      .from('billing_orders')
      .select(
        'id, order_kind, total_idr, submitted_at, created_at, weddings(slug), profiles(display_name)',
      )
      .eq('status', 'pending_verification')
      .order('submitted_at', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: true })
      .limit(5)
      .throwOnError(),
    supabase
      .from('weddings')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'published')
      .throwOnError(),
    supabase
      .from('weddings')
      .select('id', { count: 'exact', head: true })
      .throwOnError(),
    supabase.from('payment_histories').select('amount_idr').throwOnError(),
    supabase
      .from('payment_histories')
      .select(
        'id, entry_type, amount_idr, payment_method, reference_code, recorded_at, weddings(slug)',
      )
      .order('recorded_at', { ascending: false })
      .limit(8)
      .throwOnError(),
    supabase
      .from('generation_runs')
      .select('status, fallback_triggered')
      .order('started_at', { ascending: false })
      .limit(100)
      .throwOnError(),
  ]);

  const summary = summarizeAdminOverview({
    paymentAmounts: allPaymentsResult.data.map((row) => row.amount_idr),
    generationRuns: recentRunsResult.data,
  });

  const pendingCount = pendingCountResult.count ?? 0;
  const pendingOrders = oldestPendingResult.data.map(mapOverviewPendingOrder);
  const recentPayments = recentPaymentsResult.data.map(
    mapOverviewRecentPayment,
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="SaaS Admin Overview"
        description="Daily operations snapshot across billing verifications, live Weddings, verified IDR revenue, and AI Canvas generation health."
      />

      <OverviewKpiGrid
        pendingCount={pendingCount}
        publishedWeddingsCount={publishedWeddingsResult.count ?? 0}
        totalWeddingsCount={totalWeddingsResult.count ?? 0}
        summary={summary}
      />

      <Tabs defaultValue="pending">
        <TabsList aria-label="Admin overview sections">
          <TabsTrigger value="pending">
            Pending Orders
            <Badge variant="secondary" className="tabular-nums">
              {pendingCount}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="payments">
            Recent Payments
            <Badge variant="secondary" className="tabular-nums">
              {recentPayments.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="sections">Operations</TabsTrigger>
        </TabsList>

        <TabsContent value="pending">
          <PendingOrdersCard orders={pendingOrders} />
        </TabsContent>

        <TabsContent value="payments">
          <RecentPaymentsCard entries={recentPayments} />
        </TabsContent>

        <TabsContent value="sections">
          <section
            aria-label="Operational sections"
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {OPERATIONAL_SECTIONS.map(
              ({ href, title, description, icon: Icon }) => (
                <Card key={href} className="flex flex-col justify-between">
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      {title}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      {description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full justify-between"
                      aria-label={`Open ${title}`}
                      render={<Link href={href} />}>
                      Open
                      <ArrowRightIcon
                        data-icon="inline-end"
                        aria-hidden="true"
                      />
                    </Button>
                  </CardContent>
                </Card>
              ),
            )}
          </section>
        </TabsContent>
      </Tabs>
    </div>
  );
}
