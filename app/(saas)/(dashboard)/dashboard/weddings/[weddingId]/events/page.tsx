import { storage } from '../storage';
import { getWedding } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { Events } from './events';

export default async function Page({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/events'>) {
  const { weddingId } = await params;
  const { wedding, role } = await getWedding(weddingId);
  const db = await createSupabaseServerClient();
  const [defaults, events, meals, features, { urls }] = await Promise.all([
    db
      .from('weddings')
      .select('default_dress_code,occasion_labels')
      .eq('id', weddingId)
      .single()
      .throwOnError(),
    db
      .from('occasions')
      .select('*')
      .eq('wedding_id', weddingId)
      .order('start_at')
      .order('sort_order')
      .order('id')
      .throwOnError(),
    db
      .from('occasion_meal_options')
      .select('*')
      .eq('wedding_id', weddingId)
      .order('sort_order')
      .order('id')
      .throwOnError(),
    db
      .from('wedding_features')
      .select('*')
      .eq('wedding_id', weddingId)
      .in('feature_key', ['occasions', 'countdown'])
      .throwOnError(),
    storage(weddingId),
  ]);
  const occasionsFeature =
    features.data.find((f) => f.feature_key === 'occasions') ?? null;
  const countdownFeature =
    features.data.find((f) => f.feature_key === 'countdown') ?? null;

  return (
    <Events
      key={weddingId}
      id={weddingId}
      owner={role === 'owner'}
      zone={wedding.default_timezone}
      locale={wedding.locale}
      pinned={wedding.primary_countdown_occasion_id}
      events={events.data}
      meals={meals.data}
      defaults={defaults.data}
      urls={urls}
      occasionsFeature={occasionsFeature}
      countdownFeature={countdownFeature}
    />
  );
}
