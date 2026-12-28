'use client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  deleteEntourageItem,
  reorderEntourageItems,
  saveEntourageItem,
  type EntourageItem,
} from '@/lib/content/collection-actions';
import { entourage } from '@/lib/content/schema';
import type { Tables } from '@/lib/supabase/database.types';
import {
  CollectionEditor,
  type CollectionFieldConfig,
} from './collection-editor';
import type { Media } from './fields';

const ENTOURAGE_FIELDS: readonly CollectionFieldConfig<EntourageItem>[] = [
  {
    name: 'name',
    label: 'Name',
    required: true,
    placeholder: 'e.g. Alex Rivera',
  },
  {
    name: 'role',
    label: 'Role',
    required: true,
    placeholder: 'e.g. Best Man, Bridesmaid',
  },
];

export function EntourageSection({
  entourage: raw,
  media,
}: {
  entourage: Tables<'weddings'>['entourage'];
  media: Media;
}) {
  const parsed = entourage.safeParse(raw);
  if (!parsed.success) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Entourage</CardTitle>
        </CardHeader>
        <CardContent>
          <p role="alert">
            Could not load this section. Your existing data is unchanged.
          </p>
        </CardContent>
      </Card>
    );
  }

  const initial: EntourageItem[] = parsed.data.map((item) => ({
    ...item,
    photo_media_id: item.photo_media_id ?? null,
  }));

  return (
    <CollectionEditor
      title="Entourage"
      listTitle="Entourage members"
      noun="member"
      emptyText="No entourage members yet. Add a member to introduce your wedding party."
      media={media}
      category="entourage"
      initial={initial}
      fields={ENTOURAGE_FIELDS}
      createEmpty={() => ({
        id: crypto.randomUUID(),
        name: '',
        role: '',
        photo_media_id: null,
      })}
      getTitle={(item) => item.name}
      getSecondary={(item) => item.role}
      onSaveItem={saveEntourageItem}
      onDeleteItem={deleteEntourageItem}
      onReorderItems={reorderEntourageItems}
    />
  );
}
