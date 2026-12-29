import { storage } from '../storage';
import { getWedding } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { Events } from './events';
import { groupOccasionGuests, type EventGuestRow } from './occasion-guests';

type DB = Awaited<ReturnType<typeof createSupabaseServerClient>>;

async function loadOccasionGuests(
  db: DB,
  weddingId: string,
  enabled: boolean,
): Promise<Record<string, EventGuestRow[]>> {
  if (!enabled) return {};
  const [guestsRes, rsvpsRes] = await Promise.all([
    db
      .from('guests')
      .select('id,display_name,group_label')
      .eq('wedding_id', weddingId)
      .order('display_name')
      .throwOnError(),
    db
      .from('guest_occasion_rsvps')
      .select('guest_id,occasion_id,status,max_pax,attending_pax')
      .eq('wedding_id', weddingId)
      .throwOnError(),
  ]);
  return groupOccasionGuests(guestsRes.data, rsvpsRes.data);
}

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
      .in('feature_key', ['occasions', 'countdown', 'smart_rsvp'])
      .throwOnError(),
    storage(weddingId),
  ]);
  const byKey = new Map(features.data.map((f) => [f.feature_key, f]));
  const smartRsvpEnabled = Boolean(byKey.get('smart_rsvp')?.enabled);
  const occasionGuests = await loadOccasionGuests(
    db,
    weddingId,
    smartRsvpEnabled,
  );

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
      occasionsFeature={byKey.get('occasions')}
      countdownFeature={byKey.get('countdown')}
      occasionGuests={occasionGuests}
      smartRsvpEnabled={smartRsvpEnabled}
    />
  );
}
