import { getWedding } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type {
  DashboardWish,
  WishModerationStatus,
} from '@/lib/wishes/moderation';
import { WishesWorkspace } from './wishes-workspace';

export default async function WishesPage({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/wishes'>) {
  const { weddingId } = await params;
  const { wedding } = await getWedding(weddingId);
  const db = await createSupabaseServerClient();

  const [settingsResult, featureResult, wishesResult] = await Promise.all([
    db
      .from('weddings')
      .select('wishes_require_approval,wishes_token_only')
      .eq('id', weddingId)
      .single()
      .throwOnError(),
    db
      .from('wedding_features')
      .select('enabled')
      .eq('wedding_id', weddingId)
      .eq('feature_key', 'smart_rsvp')
      .maybeSingle()
      .throwOnError(),
    db
      .from('wishes')
      .select(
        'id,author_name,message,moderation_status,couple_reply,couple_replied_at,created_at,guest_id,guests(display_name)',
      )
      .eq('wedding_id', weddingId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .throwOnError(),
  ]);

  const initialWishes: DashboardWish[] = wishesResult.data.map((row) => ({
    id: row.id,
    author_name: row.author_name,
    message: row.message,
    moderation_status: row.moderation_status as WishModerationStatus,
    couple_reply: row.couple_reply,
    couple_replied_at: row.couple_replied_at,
    created_at: row.created_at,
    guest_id: row.guest_id,
    guest_display_name: row.guests?.display_name ?? null,
  }));

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-3xl">Wishes</h1>
        <p className="text-muted-foreground text-sm">
          Moderate congratulatory Wishes, reply as a couple, and manage posting
          safeguards.
        </p>
      </div>
      <WishesWorkspace
        weddingId={weddingId}
        timezone={wedding.default_timezone}
        smartRsvpEnabled={featureResult.data?.enabled === true}
        initialSettings={settingsResult.data}
        initialWishes={initialWishes}
      />
    </section>
  );
}
