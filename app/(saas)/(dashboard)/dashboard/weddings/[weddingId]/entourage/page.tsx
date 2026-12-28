import { EntourageSection } from '@/components/content/entourage';
import { FeatureDisplaySettings } from '@/components/content/feature-display-settings';
import { FeatureHeader } from '@/components/content/feature-header';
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
      <FeatureHeader
        weddingId={weddingId}
        title="Entourage"
        description="Manage wedding party members, roles, and portraits."
        feature={feature}
        owner={owner}
      />
      <EntourageSection entourage={data.entourage} media={media} />
      <FeatureDisplaySettings item={feature} media={media} />
    </section>
  );
}
