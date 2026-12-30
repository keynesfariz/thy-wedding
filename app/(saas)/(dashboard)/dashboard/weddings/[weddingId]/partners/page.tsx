import { FeatureDisplaySettings } from '@/components/content/feature-display-settings';
import { FeatureHeader } from '@/components/content/feature-header';
import { PartnersPrototype } from '@/components/content/partners-prototype';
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
      <FeatureHeader
        weddingId={weddingId}
        title="Couple"
        description="Edit partner details, roles, parent attribution, and portraits."
        feature={feature}
        owner={owner}
      />
      <PartnersPrototype partners={data.partners} media={media} />
      <FeatureDisplaySettings item={feature} media={media} />
    </section>
  );
}
