import { requireSaasAdminPage } from '@/lib/admin/auth';
import {
  mapAdminWeddingRow,
  type AdminCreditTxRow,
  type AdminPaidOrderRef,
  type AdminPaymentHistoryRow,
  type AdminUserRecord,
  type AdminWeddingRecord,
} from '@/lib/admin/weddings';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { WeddingsConsole } from './weddings-console';

async function loadAuthEmailMap(): Promise<Map<string, string>> {
  const adminClient = createSupabaseAdminClient();
  const { data } = await adminClient.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  return new Map(
    (data?.users ?? []).flatMap((user) =>
      user.email ? [[user.id, user.email] as const] : [],
    ),
  );
}

export default async function AdminWeddingsPage() {
  await requireSaasAdminPage();
  const supabase = await createSupabaseServerClient();

  const [
    emailByUserId,
    { data: weddingsData },
    { data: profilesData },
    { data: collaboratorsData },
    { data: paymentHistoriesData },
    { data: creditTxData },
    { data: paidOrdersData },
  ] = await Promise.all([
    loadAuthEmailMap(),
    supabase
      .from('weddings')
      .select(
        'id, slug, status, is_paid, starter_credits_remaining, published_design_version_id, published_at, created_at',
      )
      .order('created_at', { ascending: false })
      .limit(200)
      .throwOnError(),
    supabase
      .from('profiles')
      .select('id, display_name, wallet_credits_balance, created_at')
      .order('created_at', { ascending: false })
      .limit(200)
      .throwOnError(),
    supabase
      .from('wedding_collaborators')
      .select('wedding_id, user_id, role')
      .eq('role', 'owner')
      .throwOnError(),
    supabase
      .from('payment_histories')
      .select(
        'id, wedding_id, billing_order_id, entry_type, amount_idr, payment_method, reference_code, admin_notes, recorded_at',
      )
      .order('recorded_at', { ascending: false })
      .limit(300)
      .throwOnError(),
    supabase
      .from('ai_credit_transactions')
      .select(
        'id, bucket, wedding_id, user_id, delta, reason, note, created_at',
      )
      .order('created_at', { ascending: false })
      .limit(300)
      .throwOnError(),
    supabase
      .from('billing_orders')
      .select('id, wedding_id, order_kind, total_idr, paid_at')
      .eq('status', 'paid')
      .order('paid_at', { ascending: false })
      .limit(200)
      .throwOnError(),
  ]);

  const profileById = new Map(
    profilesData.map((profile) => [profile.id, profile]),
  );
  const ownerByWeddingId = new Map<string, string>();
  const weddingCountByUserId = new Map<string, number>();

  for (const row of collaboratorsData) {
    ownerByWeddingId.set(row.wedding_id, row.user_id);
    weddingCountByUserId.set(
      row.user_id,
      (weddingCountByUserId.get(row.user_id) ?? 0) + 1,
    );
  }

  const lookups = { ownerByWeddingId, profileById, emailByUserId };
  const weddings: AdminWeddingRecord[] = weddingsData.map((wedding) =>
    mapAdminWeddingRow(wedding, lookups),
  );

  const users: AdminUserRecord[] = profilesData.map((profile) => ({
    id: profile.id,
    display_name: profile.display_name,
    email: emailByUserId.get(profile.id) ?? null,
    wallet_credits_balance: profile.wallet_credits_balance,
    created_at: profile.created_at,
    wedding_count: weddingCountByUserId.get(profile.id) ?? 0,
  }));

  const paymentHistories: AdminPaymentHistoryRow[] = paymentHistoriesData;
  const creditTransactions: AdminCreditTxRow[] = creditTxData;
  const paidOrders: AdminPaidOrderRef[] = paidOrdersData;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold">
          Weddings, Users &amp; Credits
        </h1>
        <p className="text-muted-foreground text-sm">
          Search Weddings and user profiles, inspect payment and credit ledgers,
          adjust AI Credits, record refunds or reverts, and override locked
          slugs.
        </p>
      </header>
      <WeddingsConsole
        weddings={weddings}
        users={users}
        paymentHistories={paymentHistories}
        creditTransactions={creditTransactions}
        paidOrders={paidOrders}
      />
    </div>
  );
}
