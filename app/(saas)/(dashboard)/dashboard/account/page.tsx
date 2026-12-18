import Link from 'next/link';
import { signOut } from '@/lib/auth/actions';
import { getProfile, requireUser } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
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
  const { data } = await client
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
    .throwOnError();
  return (
    <main className="
      mx-auto max-w-4xl space-y-7 p-6
      md:p-12
    ">
      <header className="flex justify-between text-sm underline">
        <Link href="/dashboard">← Dashboard</Link>
        <form action={signOut}>
          <button>Sign out</button>
        </form>
      </header>
      <h1 className="font-heading text-3xl">Account &amp; AI Wallet</h1>
      <p>{user.email}</p>
      <Name name={profile.display_name} />
      <section className="space-y-4 rounded-xl border p-5">
        <h2 className="font-heading text-2xl">
          {profile.wallet_credits_balance} wallet credits
        </h2>
        <div className="overflow-x-auto">
          <table className="
            w-full text-left text-sm
            [&_td]:py-3 [&_td]:pr-5
          ">
            <caption className="mb-4 text-left">AI credit history</caption>
            <thead>
              <tr>
                <th>Bucket</th>
                <th>Reason</th>
                <th>Delta</th>
                <th>Time (UTC)</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {data.slice(0, 50).map((row) => (
                <tr className="border-t" key={row.id}>
                  <td>{row.bucket.replaceAll('_', ' ')}</td>
                  <td>{row.reason.replaceAll('_', ' ')}</td>
                  <td>
                    {row.delta > 0 ? '+' : ''}
                    {row.delta}
                  </td>
                  <td>
                    {new Date(row.created_at)
                      .toISOString()
                      .slice(0, 19)
                      .replace('T', ' ')}
                  </td>
                  <td>{row.note ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!data.length && <p>No transactions yet.</p>}
        <nav className="flex gap-5 underline">
          {page > 1 && <Link href={'?page=' + (page - 1)}>Newer</Link>}
          {data.length > 50 && <Link href={'?page=' + (page + 1)}>Older</Link>}
        </nav>
      </section>
    </main>
  );
}
