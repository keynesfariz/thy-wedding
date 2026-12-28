import { PageHeader } from '@/components/saas-page-header';
import { PartnersSection } from '@/components/content/partners';
import { FeatureSettingsCard } from '@/components/content/features';
import { loadFeatureContext } from '../content-loader';

export default async function PartnersPage({
  params,
}: {
  params: Promise<{ weddingId: string }>;
}) {
  const { weddingId } = await params;
  const { db, owner, media, feature } = await loadFeatureContext(
    weddingId,
    'couple_intro',
  );
  const { data } = await db
    .from('weddings')
    .select('partners')
    .eq('id', weddingId)
    .single()
    .throwOnError();

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <PageHeader
        title="Partners"
        description="Edit partner details, roles, parent attribution, and portraits."
      />
      <PartnersSection partners={data.partners} media={media} />
      <FeatureSettingsCard item={feature} media={media} owner={owner} />
    </section>
  );
}
