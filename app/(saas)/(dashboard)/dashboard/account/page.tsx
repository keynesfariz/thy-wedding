import { SaasTopbarShell } from '@/components/saas-topbar-shell';
import { AccountView } from './account-view';
import { getProfile, requireUser } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  type CreditPackOption,
  type CreditTopupOrderView,
} from './credit-topup-section';

function pageNumber(input: unknown) {
  const page = Number(input);
  return Number.isSafeInteger(page * 50) && page > 0 && Number.isInteger(page)
    ? page
    : 1;
}

export default async function Account({
  searchParams,
}: PageProps<'/dashboard/account'>) {
  const [user, profile, query] = await Promise.all([
    requireUser(),
    getProfile(),
    searchParams,
  ]);
  const client = await createSupabaseServerClient();
  const page = pageNumber(query.page);
  const start = (page - 1) * 50;
  // Starter grants identify the creator by actor_user_id, wallet entries by user_id.
  const [{ data }, { data: packRows }, { data: topupOrderRows }] =
    await Promise.all([
      client
        .from('ai_credit_transactions')
        .select('id,bucket,reason,delta,created_at,note')
        .or(
          'user_id.eq.' +
            user.id +
            ',and(bucket.eq.wedding_starter,actor_user_id.eq.' +
            user.id +
            ')',
        )
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(start, start + 50)
        .throwOnError(),
      client
        .from('pricing_catalog')
        .select('code,label,description,price_idr,credits_granted')
        .eq('item_type', 'credit_pack')
        .eq('is_active', true)
        .order('price_idr', { ascending: true })
        .throwOnError(),
      client
        .from('billing_orders')
        .select(
          'id,status,total_idr,transfer_reference,couple_note,submitted_at,created_at,billing_order_items(label_snapshot,credits_granted)',
        )
        .eq('buyer_user_id', user.id)
        .eq('order_kind', 'credit_topup')
        .order('created_at', { ascending: false })
        .limit(25)
        .throwOnError(),
    ]);

  const packs: CreditPackOption[] = packRows.map((row) => ({
    code: row.code,
    label: row.label,
    description: row.description,
    priceIdr: row.price_idr,
    creditsGranted: row.credits_granted,
  }));

  const topupOrders: CreditTopupOrderView[] = topupOrderRows.map((row) => {
    const firstItem = row.billing_order_items[0];
    return {
      id: row.id,
      status: row.status,
      totalIdr: row.total_idr,
      transferReference: row.transfer_reference,
      coupleNote: row.couple_note,
      submittedAt: row.submitted_at,
      createdAt: row.created_at,
      packLabel: firstItem ? firstItem.label_snapshot : 'AI Credit Pack',
      creditsGranted: firstItem ? firstItem.credits_granted : 0,
    };
  });

  return (
    <SaasTopbarShell currentLabel="Account & AI Wallet">
      <AccountView
        name={profile.display_name}
        email={user.email}
        balance={profile.wallet_credits_balance}
        transactions={data}
        page={page}
        packs={packs}
        orders={topupOrders}
      />
    </SaasTopbarShell>
  );
}
