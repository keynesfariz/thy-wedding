'use client';
import { Alert, AlertDescription } from '@/components/ui/alert';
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
  type CollectionListProps,
} from './collection-editor';
import type { Media } from './fields';

import { Avatar, AvatarFallback, AvatarImage } from '@ui-sdk/react/avatar';
import { Pencil, Trash2 } from 'lucide-react';
import { CompactReorder } from '@/components/compact-reorder';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FeatureHeader } from './feature-header';
import { cn } from '@/lib/utils';

function Portrait({
  name,
  url,
  large = false,
}: {
  name: string;
  url?: string;
  large?: boolean;
}) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('')
    .toUpperCase();
  return (
    <Avatar
      aria-hidden="true"
      className={cn(
        'bg-muted text-muted-foreground flex shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-medium',
        large
          ? 'group-hover/button:ring-primary size-16 group-hover/button:ring-2'
          : 'size-11',
      )}>
      {url && (
        <AvatarImage src={url} alt="" className="size-full object-cover" />
      )}
      <AvatarFallback>{initials}</AvatarFallback>
    </Avatar>
  );
}

function Members({
  items,
  photoUrl,
  ordering,
  onChange,
  onEdit,
  onRemove,
}: CollectionListProps<EntourageItem>) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="flex min-w-0 flex-col gap-2">
        <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium tracking-wider uppercase">
            Display order ({items.length})
          </span>
          <span>Select a portrait to edit</span>
        </div>
        <ol
          aria-label="Display order"
          className="flex min-w-0 gap-3 overflow-x-auto px-1.5 py-2">
          {items.map((item, index) => (
            <li key={item.id}>
              <Button
                disabled={ordering}
                variant="ghost"
                type="button"
                aria-label={`Open ${item.name}, position ${index + 1}`}
                className="h-auto flex-col gap-1.5 p-0"
                onClick={(event) => onEdit(item, event.currentTarget)}>
                <span className="relative">
                  <Portrait name={item.name} url={photoUrl(item)} large />
                  <span className="bg-background absolute -right-0.5 -bottom-0.5 flex size-5 items-center justify-center rounded-full border text-xs font-semibold">
                    {index + 1}
                  </span>
                </span>
                <span className="max-w-20 truncate text-xs">
                  {item.name.split(' ')[0]}
                </span>
              </Button>
            </li>
          ))}
        </ol>
      </div>
      <CompactReorder
        disabled={ordering}
        title="Entourage members"
        items={items}
        label={(item) => item.name}
        onChange={onChange}
        listClassName="@container divide-y border-y"
        itemClassName="bg-background hover:bg-muted/20 transition-colors"
        contentClassName="flex items-center flex-wrap gap-3 py-3.5">
        {({ item, handle, arrows }) => (
          <>
            {handle}
            <div className="flex min-w-0 flex-1 basis-40 items-center gap-3">
              <Portrait name={item.name} url={photoUrl(item)} />
              <div className="flex min-w-0 flex-1 flex-col gap-1 @lg:flex-row @lg:items-center @lg:gap-3">
                <span className="truncate font-medium">{item.name}</span>
                <Badge variant="secondary" className="max-w-full @lg:max-w-1/2">
                  <span className="truncate">{item.role}</span>
                </Badge>
              </div>
            </div>
            <div className="ml-auto flex items-center gap-1">
              {arrows}
              <Button
                disabled={ordering}
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Edit ${item.name}`}
                onClick={(event) => onEdit(item, event.currentTarget)}>
                <Pencil aria-hidden />
              </Button>
              <Button
                disabled={ordering}
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${item.name}`}
                onClick={() => onRemove(item)}>
                <Trash2 aria-hidden />
              </Button>
            </div>
          </>
        )}
      </CompactReorder>
    </div>
  );
}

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
  feature = null,
  owner = false,
}: {
  feature?: Tables<'wedding_features'> | null;
  owner?: boolean;
  entourage: Tables<'weddings'>['entourage'];
  media: Media;
}) {
  const renderHeader = (primaryAction?: React.ReactNode) => (
    <FeatureHeader
      weddingId={media.weddingId}
      title="Entourage"
      description="Manage wedding party members, roles, and portraits."
      feature={feature}
      media={media}
      owner={owner}
      primaryAction={primaryAction}
    />
  );
  const parsed = entourage.safeParse(raw);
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

  const initial: EntourageItem[] = parsed.data.map((item) => ({
    ...item,
    photo_media_id: item.photo_media_id ?? null,
  }));

  return (
    <CollectionEditor
      List={Members}
      renderHeader={renderHeader}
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
      onSaveItem={saveEntourageItem}
      onDeleteItem={deleteEntourageItem}
      onReorderItems={reorderEntourageItems}
    />
  );
}
