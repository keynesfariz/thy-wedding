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
  return (
    <section className="flex min-w-0 flex-col gap-5">
      <LoveStorySection
        items={data.love_story_items}
        media={media}
        feature={feature}
        owner={owner}
      />
    </section>
  );
}
