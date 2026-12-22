import { requireSaasAdminPage } from '@/lib/admin/auth';
import { loadAuthEmailMap } from '@/lib/admin/auth-users';
import { normalizeAdminOrder } from '@/lib/admin/payments';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { PageHeader } from '@/components/saas-page-header';
import { PaymentsQueue } from './payments-queue';

function parseTab(tab: string | undefined): 'pending' | 'paid' | 'cancelled' {
  if (tab === 'paid' || tab === 'cancelled') return tab;
  return 'pending';
}

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireSaasAdminPage();
  const [{ tab }, supabase, emailByUserId] = await Promise.all([
    searchParams,
    createSupabaseServerClient(),
    loadAuthEmailMap(),
  ]);

  const { data } = await supabase
    .from('billing_orders')
    .select(
      'id, order_kind, status, total_idr, transfer_reference, couple_note, submitted_at, paid_at, created_at, updated_at, buyer_user_id, wedding_id, weddings(slug), profiles(display_name), billing_order_items(id, item_type, catalog_code, feature_key, design_id, label_snapshot, unit_price_idr, credits_granted)',
    )
    .in('status', ['pending_verification', 'paid', 'cancelled', 'refunded'])
    .order('submitted_at', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true })
    .throwOnError();

  const orders = data.map((row) => normalizeAdminOrder(row, emailByUserId));

  const pendingOrders = orders.filter(
    (order) => order.status === 'pending_verification',
  );
  const paidOrders = orders
    .filter((order) => order.status === 'paid')
    .sort((a, b) =>
      (b.paid_at ?? b.updated_at).localeCompare(a.paid_at ?? a.updated_at),
    );
  const cancelledOrders = orders
    .filter(
      (order) => order.status === 'cancelled' || order.status === 'refunded',
    )
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Payment Verification Queue"
        description="Pending orders are sorted oldest-first. Approving unlocks paid entitlements and invalidates affected Wedding caches immediately."
      />
      <PaymentsQueue
        pendingOrders={pendingOrders}
        paidOrders={paidOrders}
        cancelledOrders={cancelledOrders}
        initialTab={parseTab(tab)}
      />
    </div>
  );
}
