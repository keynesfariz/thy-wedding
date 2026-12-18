import { getProfile, getWedding } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { storage } from './storage';
import { CopyLink } from './navigation';
import { Button } from '@/components/ui/button';
export default async function Overview({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]'>) {
  const { weddingId } = await params;
  const { wedding, role } = await getWedding(weddingId);
  const client = await createSupabaseServerClient();
  const [profile, usage, { data: designs }, { data: features }] =
    await Promise.all([
      getProfile(),
      storage(weddingId),
      client
        .from('designs')
        .select('id')
        .eq('wedding_id', weddingId)
        .not('current_version_id', 'is', null)
        .limit(1)
        .throwOnError(),
      client
        .from('wedding_features')
        .select('id')
        .eq('wedding_id', weddingId)
        .eq('enabled', true)
        .throwOnError(),
    ]);
  const checks = {
    'Couple details':
      Array.isArray(wedding.partners) && wedding.partners.length === 2,
    'Primary Event': !!wedding.primary_countdown_occasion_id,
    'Design selected': designs.length > 0,
    'Payment verified': wedding.is_paid,
  };
  return (
    <section className="space-y-6">
      <h1 className="font-heading text-3xl">Overview</h1>
      <CopyLink path={'/wedding/' + wedding.slug} />
      <div className="
        grid gap-4
        lg:grid-cols-3
      ">
        {Object.entries({
          'AI Credits': (
            <>
              {wedding.starter_credits_remaining} starter AI credits ·{' '}
              {profile.wallet_credits_balance} personal wallet credits
            </>
          ),
          Storage: usage.label,
          'Enabled features': features.length,
        }).map(([title, value]) => (
          <div key={title} className="rounded-xl border p-5">
            <h2 className="text-sm text-muted-foreground">{title}</h2>
            <p className="mt-2 font-semibold">{value}</p>
          </div>
        ))}
      </div>
      <div className="rounded-xl border p-6">
        <h2 className="font-heading text-xl">Publish readiness</h2>
        <ul className="my-5 divide-y">
          {Object.entries(checks).map(([name, done]) => (
            <li className="flex justify-between py-3" key={name}>
              {name}
              <span>{done ? '✓ Ready' : 'Pending'}</span>
            </li>
          ))}
        </ul>
        <Button disabled>
          {wedding.status === 'published' ? 'Unpublish' : 'Publish'}
        </Button>{' '}
        <span className="text-sm text-muted-foreground">
          {role === 'editor' ? 'Owner only' : 'Publishing coming soon'}
        </span>
      </div>
    </section>
  );
}
