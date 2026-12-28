import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/saas-page-header';
import { PublishReadinessCard } from '@/components/billing/publish-controls';
import { getWedding } from '@/lib/auth/session';
import { loadWeddingPublishState } from '@/lib/billing/wedding-data';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { CopyLink } from './navigation';

export default async function Overview({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]'>) {
  const { weddingId } = await params;
  const { wedding, role } = await getWedding(weddingId);
  const client = await createSupabaseServerClient();
  const [readiness, { data: features }] = await Promise.all([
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
    <section className="flex flex-col gap-5">
      <PageHeader
        title="Overview"
        description="Share your link and check publish readiness."
        actions={
          <div className="w-full sm:w-auto sm:max-w-sm">
            <CopyLink path={'/wedding/' + wedding.slug} />
          </div>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="gap-0 py-0">
          <CardContent className="p-4">
            <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
              Enabled features
            </p>
            <p className="text-foreground mt-1 text-2xl font-semibold tracking-tight tabular-nums">
              {features.length}
            </p>
            <p className="text-muted-foreground mt-0.5 text-xs">
              Active invitation features
            </p>
          </CardContent>
        </Card>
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
