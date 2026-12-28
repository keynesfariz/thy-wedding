import { PageHeader } from '@/components/saas-page-header';
import { EntourageSection } from '@/components/content/entourage';
import { FeatureSettingsCard } from '@/components/content/features';
import { loadFeatureContext } from '../content-loader';

export default async function EntouragePage({
  params,
}: {
  params: Promise<{ weddingId: string }>;
}) {
  const { weddingId } = await params;
  const { db, owner, media, feature } = await loadFeatureContext(
    weddingId,
    'entourage',
  );
  const { data } = await db
    .from('weddings')
    .select('entourage')
    .eq('id', weddingId)
    .single()
    .throwOnError();

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <PageHeader
        title="Entourage"
        description="Manage wedding party members, roles, and portraits."
      />
      <EntourageSection entourage={data.entourage} media={media} />
      <FeatureSettingsCard item={feature} media={media} owner={owner} />
    </section>
  );
}
