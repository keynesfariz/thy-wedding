import { PageHeader } from '@/components/saas-page-header';
import { LoveStorySection } from '@/components/content/love-story';
import { FeatureSettingsCard } from '@/components/content/features';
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
    feature?.billing_status === 'paid'
      ? 'Love Story'
      : 'Love Story · Unpaid draft';

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <PageHeader
        title="Love Story"
        description="Share milestones from your story with dates and photos."
      />
      <LoveStorySection
        items={data.love_story_items}
        media={media}
        title={storyTitle}
      />
      <FeatureSettingsCard item={feature} media={media} owner={owner} />
    </section>
  );
}
