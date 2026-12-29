import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { getWedding } from '@/lib/auth/session';
import { formatCoupleNames } from '@/lib/guests/links';
import type {
  GuestMealSelection,
  GuestRecord,
  GuestRsvpRecord,
} from '@/lib/guests/types';
import { FeatureDisplaySettings } from '@/components/content/feature-display-settings';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { storage } from '../storage';
import { BaseQuickLinkWorkspace } from './base-quick-link';
import { GuestsWorkspace } from './guests-workspace';

type DB = Awaited<ReturnType<typeof createSupabaseServerClient>>;

function groupMealsByRsvp(
  rows: Array<{
    guest_occasion_rsvp_id: string;
    meal_option_id: string;
    quantity: number;
  }>,
): Map<string, GuestMealSelection[]> {
  const map = new Map<string, GuestMealSelection[]>();
  for (const row of rows) {
    const list = map.get(row.guest_occasion_rsvp_id) ?? [];
    list.push({ meal_option_id: row.meal_option_id, quantity: row.quantity });
    map.set(row.guest_occasion_rsvp_id, list);
  }
  return map;
}

function groupRsvpsByGuest(
  rows: Array<{
    id: string;
    guest_id: string;
    occasion_id: string;
    max_pax: number;
    status: string;
    attending_pax: number | null;
    dietary_notes: string | null;
    responded_at: string | null;
  }>,
  mealsByRsvpId: Map<string, GuestMealSelection[]>,
): Map<string, GuestRsvpRecord[]> {
  const map = new Map<string, GuestRsvpRecord[]>();
  for (const row of rows) {
    const list = map.get(row.guest_id) ?? [];
    list.push({
      id: row.id,
      occasion_id: row.occasion_id,
      max_pax: row.max_pax,
      status: row.status as GuestRsvpRecord['status'],
      attending_pax: row.attending_pax,
      dietary_notes: row.dietary_notes,
      responded_at: row.responded_at,
      meals: mealsByRsvpId.get(row.id) ?? [],
    });
    map.set(row.guest_id, list);
  }
  return map;
}

async function loadSmartRsvpData(db: DB, weddingId: string) {
  const [occasionsRes, mealsRes, guestsRes, rsvpsRes, selectionsRes] =
    await Promise.all([
      db
        .from('occasions')
        .select('id,title,visibility,start_at,sort_order')
        .eq('wedding_id', weddingId)
        .order('start_at')
        .order('sort_order')
        .order('id')
        .throwOnError(),
      db
        .from('occasion_meal_options')
        .select('id,occasion_id,label,is_active,sort_order')
        .eq('wedding_id', weddingId)
        .order('sort_order')
        .order('id')
        .throwOnError(),
      db
        .from('guests')
        .select(
          'id,display_name,phone,group_label,rsvp_token,invitation_sent_at,created_at',
        )
        .eq('wedding_id', weddingId)
        .order('created_at', { ascending: false })
        .throwOnError(),
      db
        .from('guest_occasion_rsvps')
        .select(
          'id,guest_id,occasion_id,max_pax,status,attending_pax,dietary_notes,responded_at',
        )
        .eq('wedding_id', weddingId)
        .throwOnError(),
      db
        .from('rsvp_meal_selections')
        .select('guest_occasion_rsvp_id,meal_option_id,quantity')
        .eq('wedding_id', weddingId)
        .throwOnError(),
    ]);

  const mealsByRsvpId = groupMealsByRsvp(selectionsRes.data);
  const rsvpsByGuestId = groupRsvpsByGuest(rsvpsRes.data, mealsByRsvpId);
  const guests: GuestRecord[] = guestsRes.data.map((row) => ({
    ...row,
    rsvps: rsvpsByGuestId.get(row.id) ?? [],
  }));

  return {
    occasions: occasionsRes.data,
    mealOptions: mealsRes.data,
    guests,
  };
}

export default async function Page({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/guests'>) {
  const { weddingId } = await params;
  const { wedding, role } = await getWedding(weddingId);
  const db = await createSupabaseServerClient();

  const [detailsResult, featureResult, { urls }] = await Promise.all([
    db
      .from('weddings')
      .select('default_max_pax,whatsapp_template')
      .eq('id', weddingId)
      .single()
      .throwOnError(),
    db
      .from('wedding_features')
      .select('*')
      .eq('wedding_id', weddingId)
      .eq('feature_key', 'smart_rsvp')
      .maybeSingle()
      .throwOnError(),
    storage(weddingId),
  ]);

  const coupleName = formatCoupleNames(wedding.partners, wedding.slug);
  const owner = role === 'owner';
  const feature = featureResult.data;
  const media = { weddingId, urls };

  if (feature?.enabled !== true) {
    return (
      <div className="flex min-w-0 flex-col gap-5">
        <BaseQuickLinkWorkspace
          weddingId={weddingId}
          slug={wedding.slug}
          locale={wedding.locale}
          coupleName={coupleName}
          initialTemplate={detailsResult.data.whatsapp_template}
          feature={feature}
          owner={owner}
        />
        <FeatureDisplaySettings item={feature} media={media} />
      </div>
    );
  }

  const data = await loadSmartRsvpData(db, weddingId);
  return (
    <NuqsAdapter>
      <div className="flex min-w-0 flex-col gap-5">
        <GuestsWorkspace
          key={weddingId}
          wedding={{
            id: weddingId,
            slug: wedding.slug,
            locale: wedding.locale,
            coupleName,
            defaultMaxPax: detailsResult.data.default_max_pax,
            initialTemplate: detailsResult.data.whatsapp_template,
          }}
          occasions={data.occasions}
          mealOptions={data.mealOptions}
          guests={data.guests}
          feature={feature}
          owner={owner}
        />
        <FeatureDisplaySettings item={feature} media={media} />
      </div>
    </NuqsAdapter>
  );
}
