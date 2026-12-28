import { FeatureDisplaySettings } from '@/components/content/feature-display-settings';
import { FeatureHeader } from '@/components/content/feature-header';
import { LoveStorySection } from '@/components/content/love-story';
import { loadFeatureContext } from '../content-loader';

export default async function LoveStoryPage({
  params,
}: {
  params: Promise<{ weddingId: string }>;
}) {
  const { weddingId } = await params;
  const { db, owner, media, feature } = await loadFeatureContext(
    weddingId,
    'love_story',
  );
  const { data } = await db
    .from('weddings')
    .select('love_story_items')
    .eq('id', weddingId)
    .single()
    .throwOnError();
  const storyTitle =
    feature?.enabled && feature.billing_status === 'unpaid'
      ? 'Love Story · Unpaid draft'
      : 'Love Story';

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <FeatureHeader
        weddingId={weddingId}
        title="Love Story"
        description="Share milestones from your story with dates and photos."
        feature={feature}
        owner={owner}
      />
      <LoveStorySection
        items={data.love_story_items}
        media={media}
        title={storyTitle}
      />
      <FeatureDisplaySettings item={feature} media={media} />
    </section>
  );
}
