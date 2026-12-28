'use client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  deleteLoveStoryItem,
  reorderLoveStoryItems,
  saveLoveStoryItem,
  type LoveStoryItem,
} from '@/lib/content/collection-actions';
import { loveStory } from '@/lib/content/schema';
import type { Tables } from '@/lib/supabase/database.types';
import {
  CollectionEditor,
  type CollectionFieldConfig,
} from './collection-editor';
import type { Media } from './fields';

const LOVE_STORY_FIELDS: readonly CollectionFieldConfig<LoveStoryItem>[] = [
  {
    name: 'date_label',
    label: 'Date label',
    required: true,
    placeholder: 'e.g. May 2021',
  },
  {
    name: 'title',
    label: 'Title',
    required: true,
    placeholder: 'e.g. First Coffee',
  },
  {
    name: 'story',
    label: 'Story',
    required: true,
    multiline: true,
    placeholder: 'Share what made this moment special',
  },
];

export function LoveStorySection({
  items: raw,
  media,
  title,
}: {
  items: Tables<'weddings'>['love_story_items'];
  media: Media;
  title: string;
}) {
  const parsed = loveStory.safeParse(raw);
  if (!parsed.success) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <p role="alert">
            Could not load this section. Your existing data is unchanged.
          </p>
        </CardContent>
      </Card>
    );
  }

  const initial: LoveStoryItem[] = parsed.data.map((item) => ({
    ...item,
    photo_media_id: item.photo_media_id ?? null,
  }));

  return (
    <CollectionEditor
      title={title}
      listTitle="Love story milestones"
      noun="milestone"
      emptyText="No milestones yet. Add your first moment to start sharing your story."
      media={media}
      category="love_story"
      initial={initial}
      fields={LOVE_STORY_FIELDS}
      createEmpty={() => ({
        id: crypto.randomUUID(),
        date_label: '',
        title: '',
        story: '',
        photo_media_id: null,
      })}
      getTitle={(item) => item.title}
      getSecondary={(item) =>
        item.story ? `${item.date_label} · ${item.story}` : item.date_label
      }
      onSaveItem={saveLoveStoryItem}
      onDeleteItem={deleteLoveStoryItem}
      onReorderItems={reorderLoveStoryItems}
    />
  );
}
