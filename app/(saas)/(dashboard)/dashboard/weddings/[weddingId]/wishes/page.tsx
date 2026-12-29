import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { FeatureDisplaySettings } from '@/components/content/feature-display-settings';
import { FeatureHeader } from '@/components/content/feature-header';
import { getWedding } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type {
  DashboardWish,
  WishModerationStatus,
} from '@/lib/wishes/moderation';
import { storage } from '../storage';
import { WishesWorkspace } from './wishes-workspace';

export default async function WishesPage({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/wishes'>) {
  const { weddingId } = await params;
  const { wedding, role } = await getWedding(weddingId);
  const db = await createSupabaseServerClient();

  const [settingsResult, featuresResult, wishesResult, { urls }] =
    await Promise.all([
      db
        .from('weddings')
        .select('wishes_require_approval,wishes_token_only')
        .eq('id', weddingId)
        .single()
        .throwOnError(),
      db
        .from('wedding_features')
        .select('*')
        .eq('wedding_id', weddingId)
        .in('feature_key', ['smart_rsvp', 'wishes'])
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
      storage(weddingId),
    ]);

  const smartRsvpFeature = featuresResult.data.find(
    (row) => row.feature_key === 'smart_rsvp',
  );
  const wishesFeature =
    featuresResult.data.find((row) => row.feature_key === 'wishes') ?? null;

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
    <NuqsAdapter>
      <section className="flex min-w-0 flex-col gap-5">
        <FeatureHeader
          weddingId={weddingId}
          title="Wishes"
          description="Review Wishes, reply to Guests, and manage moderation."
          feature={wishesFeature}
          owner={role === 'owner'}
        />
        <WishesWorkspace
          weddingId={weddingId}
          timezone={wedding.default_timezone}
          smartRsvpEnabled={smartRsvpFeature?.enabled === true}
          initialSettings={settingsResult.data}
          initialWishes={initialWishes}
        />
        <FeatureDisplaySettings
          item={wishesFeature}
          media={{ weddingId, urls }}
        />
      </section>
    </NuqsAdapter>
  );
}
