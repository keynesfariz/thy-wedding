import { EntourageSection } from '@/components/content/entourage';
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
      <EntourageSection
        feature={feature}
        owner={owner}
        entourage={data.entourage}
        media={media}
      />
    </section>
  );
}
