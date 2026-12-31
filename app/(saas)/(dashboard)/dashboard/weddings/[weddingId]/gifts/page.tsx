import { FeatureHeader } from '@/components/content/feature-header';
import { GiftsSection } from '@/components/content/sections';
import { loadFeatureContext } from '../content-loader';

export default async function GiftsPage({
  params,
}: {
  params: Promise<{ weddingId: string }>;
}) {
  const { weddingId } = await params;
  const { db, owner, media, feature } = await loadFeatureContext(
    weddingId,
    'cash_fund_registry',
  );
  const { data } = await db
    .from('weddings')
    .select('gifts_config')
    .eq('id', weddingId)
    .single()
    .throwOnError();

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <FeatureHeader
        weddingId={weddingId}
        title="Cash Fund & Registry"
        description="Guests use their own bank, wallet or store to send gifts. Each change saves independently."
        feature={feature}
        media={media}
        owner={owner}
      />
      <GiftsSection giftsConfig={data.gifts_config} media={media} />
    </section>
  );
}
