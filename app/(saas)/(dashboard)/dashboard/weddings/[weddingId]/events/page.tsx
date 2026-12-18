import { storage } from '../storage';
import { getWedding } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { Events } from './events';

export default async function Page({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/events'>) {
  const { weddingId } = await params;
  const { wedding } = await getWedding(weddingId);
  const db = await createSupabaseServerClient();
  const [defaults, events, meals, { urls }] = await Promise.all([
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
    storage(weddingId),
  ]);
  return (
    <Events
      key={weddingId}
      id={weddingId}
      zone={wedding.default_timezone}
      locale={wedding.locale}
      pinned={wedding.primary_countdown_occasion_id}
      events={events.data}
      meals={meals.data}
      defaults={defaults.data}
      urls={urls}
    />
  );
}
