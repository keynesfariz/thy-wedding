import {
  LoveStoryPrototype,
  type PrototypeLoveStoryItem,
} from '@/components/content/love-story-prototype';
import { loveStory } from '@/lib/content/schema';
import { loadFeatureContext } from '../content-loader';

export default async function LoveStoryPage({
  params,
}: {
  params: Promise<{ weddingId: string }>;
}) {
  const { weddingId } = await params;
  const { db, media } = await loadFeatureContext(weddingId, 'love_story');
  const { data } = await db
    .from('weddings')
    .select('love_story_items')
    .eq('id', weddingId)
    .single()
    .throwOnError();

  const parsed = loveStory.safeParse(data.love_story_items);
  const initialItems: PrototypeLoveStoryItem[] = parsed.success
    ? parsed.data.map((item) => ({
        id: item.id,
        dateLabel: item.date_label,
        title: item.title,
        story: item.story,
        photoMediaId: item.photo_media_id ?? null,
        photoUrl: item.photo_media_id
          ? (media.urls[item.photo_media_id] ?? null)
          : null,
      }))
    : [];

  return <LoveStoryPrototype initialItems={initialItems} media={media} />;
}
