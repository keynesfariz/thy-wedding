import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { PublishReadinessCard } from '@/components/billing/publish-controls';
import { getProfile, getWedding } from '@/lib/auth/session';
import { loadWeddingPublishState } from '@/lib/billing/wedding-data';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { storage } from './storage';
import { CopyLink } from './navigation';

export default async function Overview({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]'>) {
  const { weddingId } = await params;
  const { wedding, role } = await getWedding(weddingId);
  const client = await createSupabaseServerClient();
  const [profile, usage, readiness, { data: features }] = await Promise.all([
    getProfile(),
    storage(weddingId),
    loadWeddingPublishState(wedding),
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
    'Published Design Version': !!wedding.published_design_version_id,
    'Payment verified': wedding.is_paid,
  };
  return (
    <section className="flex flex-col gap-6">
      <h1 className="font-heading text-3xl">Overview</h1>
      <CopyLink path={'/wedding/' + wedding.slug} />
      <div className="grid gap-4 lg:grid-cols-3">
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
          <Card key={title}>
            <CardHeader>
              <CardTitle>
                <h2 className="text-muted-foreground text-sm">{title}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>{value}</CardContent>
          </Card>
        ))}
      </div>
      <PublishReadinessCard
        weddingId={weddingId}
        weddingStatus={wedding.status}
        isOwner={role === 'owner'}
        checks={checks}
        readiness={readiness}
      />
    </section>
  );
}
