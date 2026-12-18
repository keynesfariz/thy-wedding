import { getWedding } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { Events } from './events';

export default async function Page({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/events'>) {
  const { weddingId } = await params;
  const { wedding } = await getWedding(weddingId);
  const db = await createSupabaseServerClient();
  const [defaults, events, meals, assets] = await Promise.all([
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
    db
      .from('media_assets')
      .select('id,storage_path')
      .eq('wedding_id', weddingId)
      .eq('status', 'ready')
      .eq('bucket_id', 'wedding-media')
      .eq('category', 'dress_code')
      .throwOnError(),
  ]);
  const urls = Object.fromEntries(
    assets.data.map((row) => [
      row.id,
      db.storage.from('wedding-media').getPublicUrl(row.storage_path).data
        .publicUrl,
    ]),
  );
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
