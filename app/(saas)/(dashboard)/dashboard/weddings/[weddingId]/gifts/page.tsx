import { PageHeader } from '@/components/saas-page-header';
import { GiftsSection } from '@/components/content/sections';
import { FeatureSettingsCard } from '@/components/content/features';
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
      <PageHeader
        title="Cash Fund & Registry"
        description="Manage bank or e-wallet accounts, QRIS, shipping address, and gift registry items."
      />
      <GiftsSection giftsConfig={data.gifts_config} media={media} />
      <FeatureSettingsCard item={feature} media={media} owner={owner} />
    </section>
  );
}
