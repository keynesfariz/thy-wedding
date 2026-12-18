import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="font-heading text-xl">Publish readiness</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {Object.entries(checks).map(([name, done]) => (
              <li className="flex justify-between py-3" key={name}>
                {name}
                <Badge variant={done ? 'default' : 'secondary'}>
                  {done ? '✓ Ready' : 'Pending'}
                </Badge>
              </li>
            ))}
          </ul>
        </CardContent>
        <CardFooter className="flex-wrap gap-3">
          <Button disabled>
            {wedding.status === 'published' ? 'Unpublish' : 'Publish'}
          </Button>{' '}
          <span className="text-muted-foreground text-sm">
            {role === 'editor' ? 'Owner only' : 'Publishing coming soon'}
          </span>
        </CardFooter>
      </Card>
    </section>
  );
}
