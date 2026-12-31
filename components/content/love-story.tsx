'use client';
import { Calendar, ImagePlus, Pencil, Trash2 } from 'lucide-react';
import { CompactReorder } from '@/components/compact-reorder';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { FeatureHeader } from './feature-header';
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
  type CollectionListProps,
} from './collection-editor';
import type { Media } from './fields';

function Timeline({
  items,
  photoUrl,
  ordering,
  onChange,
  onEdit,
  onRemove,
}: CollectionListProps<LoveStoryItem>) {
  return (
    <div className="@container min-w-0">
      <p className="text-muted-foreground pb-2.5 text-xs font-medium tracking-wider uppercase">
        Timeline · {items.length}{' '}
        {items.length === 1 ? 'milestone' : 'milestones'}
      </p>
      <div className="relative border-y">
        <div
          aria-hidden
          className="bg-primary/25 pointer-events-none absolute inset-y-5 left-5 w-0.5 -translate-x-1/2"
        />
        <CompactReorder
          disabled={ordering}
          title="Love story milestones"
          items={items}
          label={(item) => item.title}
          onChange={onChange}
          itemClassName="group"
          contentClassName="flex gap-4 pt-5">
          {({ item, index, handle, arrows }) => {
            const url = photoUrl(item);
            const edit = (event: React.MouseEvent<HTMLElement>) =>
              onEdit(item, event.currentTarget);
            return (
              <>
                <div className="bg-background ring-background shrink-0 self-start rounded-full ring-4">
                  <span className="border-primary/40 bg-primary/10 text-primary flex size-10 items-center justify-center rounded-full border-2 text-xs font-semibold tabular-nums">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-3 border-b pb-5 group-last:border-b-0 @2xl:flex-row @2xl:items-start @2xl:gap-5">
                  <Button
                    disabled={ordering}
                    type="button"
                    variant="outline"
                    className="aspect-4/3 h-auto w-full flex-col overflow-hidden rounded-lg p-0 @2xl:w-44"
                    aria-label={
                      url
                        ? `Change photo for ${item.title}`
                        : `Add photo for ${item.title}`
                    }
                    onClick={edit}>
                    {url ? (
                      <picture className="size-full">
                        <img
                          src={url}
                          alt={item.title}
                          className="size-full object-cover"
                        />
                      </picture>
                    ) : (
                      <>
                        <ImagePlus aria-hidden />
                        Add photo
                      </>
                    )}
                  </Button>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5 wrap-anywhere">
                    <Badge className="h-auto max-w-full whitespace-normal">
                      <Calendar aria-hidden />
                      {item.date_label}
                    </Badge>
                    <div className="flex flex-col gap-1 pl-1">
                      <h2 className="font-semibold tracking-tight">
                        {item.title}
                      </h2>
                      <p className="text-muted-foreground text-sm/relaxed whitespace-pre-line">
                        {item.story}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1">
                    {handle}
                    {arrows}
                    <Button
                      disabled={ordering}
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Edit ${item.title}`}
                      onClick={edit}>
                      <Pencil aria-hidden />
                    </Button>
                    <Button
                      disabled={ordering}
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete ${item.title}`}
                      onClick={() => onRemove(item)}>
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                </div>
              </>
            );
          }}
        </CompactReorder>
      </div>
    </div>
  );
}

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
  feature = null,
  owner = false,
}: {
  items: Tables<'weddings'>['love_story_items'];
  media: Media;
  feature?: Tables<'wedding_features'> | null;
  owner?: boolean;
}) {
  const renderHeader = (primaryAction?: React.ReactNode) => (
    <FeatureHeader
      drawerTitle="Love Story display settings"
      weddingId={media.weddingId}
      title="Love Story"
      description="Share milestones from your story with dates and photos."
      feature={feature}
      media={media}
      owner={owner}
      primaryAction={primaryAction}
    />
  );
  const parsed = loveStory.safeParse(raw);
  if (!parsed.success) {
    return (
      <>
        {renderHeader()}
        <Alert variant="destructive">
          <AlertDescription>
            Could not load this section. Your existing data is unchanged.
          </AlertDescription>
        </Alert>
      </>
    );
  }

  const initial: LoveStoryItem[] = parsed.data.map((item) => ({
    ...item,
    photo_media_id: item.photo_media_id ?? null,
  }));

  return (
    <CollectionEditor
      List={Timeline}
      renderHeader={renderHeader}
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
      onSaveItem={saveLoveStoryItem}
      onDeleteItem={deleteLoveStoryItem}
      onReorderItems={reorderLoveStoryItems}
    />
  );
}
