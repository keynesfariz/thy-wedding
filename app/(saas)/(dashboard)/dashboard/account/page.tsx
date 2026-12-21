import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
} from '@/components/ui/table';
import Link from 'next/link';
import { signOut } from '@/lib/auth/actions';
import { getProfile, requireUser } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  CreditTopupSection,
  type CreditPackOption,
  type CreditTopupOrderView,
} from './credit-topup-section';
import { Name } from './name';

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
    <main className="mx-auto flex max-w-4xl flex-col gap-7 p-6 md:p-12">
      <header className="flex items-center justify-between text-sm">
        <Link href="/dashboard">← Dashboard</Link>
        <form action={signOut}>
          <Button variant="outline" type="submit">
            Sign out
          </Button>
        </form>
      </header>
      <h1 className="font-heading text-3xl">Account &amp; AI Wallet</h1>
      <p>{user.email}</p>
      <Name name={profile.display_name} />
      <CreditTopupSection packs={packs} orders={topupOrders} />
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="font-heading text-2xl">
              {profile.wallet_credits_balance} wallet credits
            </h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableCaption className="mb-4 text-left">
              AI credit history
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>Bucket</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Delta</TableHead>
                <TableHead>Time (UTC)</TableHead>
                <TableHead>Note</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.slice(0, 50).map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.bucket.replaceAll('_', ' ')}</TableCell>
                  <TableCell>{row.reason.replaceAll('_', ' ')}</TableCell>
                  <TableCell>
                    {row.delta > 0 ? '+' : ''}
                    {row.delta}
                  </TableCell>
                  <TableCell>
                    {new Date(row.created_at)
                      .toISOString()
                      .slice(0, 19)
                      .replace('T', ' ')}
                  </TableCell>
                  <TableCell>{row.note ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {!data.length && <p>No transactions yet.</p>}
          <nav className="mt-4 flex gap-5 underline">
            {page > 1 && <Link href={'?page=' + (page - 1)}>Newer</Link>}
            {data.length > 50 && (
              <Link href={'?page=' + (page + 1)}>Older</Link>
            )}
          </nav>
        </CardContent>
      </Card>
    </main>
  );
}
