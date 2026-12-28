import { FeatureDisplaySettings } from '@/components/content/feature-display-settings';
import { FeatureHeader } from '@/components/content/feature-header';
import { FaqSection } from '@/components/content/sections';
import { loadFeatureContext } from '../content-loader';

export default async function FaqsPage({
  params,
}: {
  params: Promise<{ weddingId: string }>;
}) {
  const { weddingId } = await params;
  const { db, owner, media, feature } = await loadFeatureContext(
    weddingId,
    'faq',
  );
  const [{ data: questions }, { data: occasions }] = await Promise.all([
    db
      .from('faqs')
      .select('id,question,answer,category,occasion_id,sort_order,updated_at')
      .eq('wedding_id', weddingId)
      .order('sort_order')
      .order('id')
      .throwOnError(),
    db
      .from('occasions')
      .select('id,title,visibility')
      .eq('wedding_id', weddingId)
      .order('start_at')
      .order('sort_order')
      .order('id')
      .throwOnError(),
  ]);

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <FeatureHeader
        weddingId={weddingId}
        title="FAQs"
        description="Answer common guest questions for everyone or for specific events."
        feature={feature}
        owner={owner}
      />
      <FaqSection
        weddingId={weddingId}
        questions={questions}
        occasions={occasions}
      />
      <FeatureDisplaySettings item={feature} media={media} />
    </section>
  );
}
