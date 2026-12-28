import { FeatureDisplaySettings } from '@/components/content/feature-display-settings';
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
        description="Manage bank or e-wallet accounts, QRIS, shipping address, and gift registry items."
        feature={feature}
        owner={owner}
      />
      <GiftsSection giftsConfig={data.gifts_config} media={media} />
      <FeatureDisplaySettings item={feature} media={media} />
    </section>
  );
}
