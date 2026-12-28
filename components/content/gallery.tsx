'use client';
import { useMemo, useState } from 'react';
import { ImagePlusIcon, XIcon } from 'lucide-react';
import type { z } from 'zod';
import { gallery, maxGalleryPhotos } from '@/lib/content/schema';
import { saveContent } from '@/lib/content/actions';
import type { LibraryImage } from '@/lib/media/common';
import { MediaPickerDialog } from '@/components/media-picker';
import { useMediaDraft, useStorage } from '@/components/media-storage';
import { ReorderList } from '@/components/reorder-list';
import { Button } from '@/components/ui/button';
import { Save, TextField, type Media } from './fields';

export function Gallery({
  initial,
  media,
}: {
  initial: z.infer<typeof gallery>;
  media: Media;
}) {
  const { images } = useStorage();
  const [open, setOpen] = useState(false);
  const [items, set] = useMediaDraft(initial, (rows, removed) =>
    rows.filter((row) => !removed.has(row.media_id)),
  );

  const imageUrls = useMemo(
    () => new Map(images.map((image) => [image.id, image.url])),
    [images],
  );
  const remaining = Math.max(0, maxGalleryPhotos - items.length);
  const slotWord = remaining === 1 ? 'slot' : 'slots';

  function addPhotos(selected: LibraryImage[]) {
    set((rows) => {
      const existing = new Set(rows.map((row) => row.media_id));
      const space = Math.max(0, maxGalleryPhotos - rows.length);
      const added = selected
        .filter((image) => !existing.has(image.id))
        .slice(0, space)
        .map((image) => ({ id: crypto.randomUUID(), media_id: image.id }));
      return added.length ? [...rows, ...added] : rows;
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground tabular-nums">
          {items.length} of {maxGalleryPhotos} photos
        </span>
        <span role="status" className="text-muted-foreground">
          {remaining > 0
            ? `${remaining} ${slotWord} remaining`
            : 'Gallery full. Remove a photo to free a slot.'}
        </span>
      </div>

      {items.length === 0 ? (
        <Button
          type="button"
          variant="outline"
          aria-label="Choose or upload gallery photos"
          className="h-auto min-h-16 w-full justify-start gap-3 rounded-xl border-dashed p-4 whitespace-normal"
          onClick={() => setOpen(true)}>
          <ImagePlusIcon data-icon="inline-start" />
          <span>Choose or upload gallery photos</span>
        </Button>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={remaining === 0}
            aria-label="Add gallery photos"
            className="h-auto min-h-10 max-w-full whitespace-normal"
            onClick={() => setOpen(true)}>
            <ImagePlusIcon data-icon="inline-start" />
            Add gallery photos
          </Button>
        </div>
      )}

      <MediaPickerDialog
        open={open}
        onOpenChange={setOpen}
        title="Select gallery photos"
        description={`Choose up to ${remaining} saved ${remaining === 1 ? 'image' : 'images'} without using more storage, or upload new files.`}
        weddingId={media.weddingId}
        category="gallery"
        exclude={items.map((item) => item.media_id)}
        multiple
        maxSelect={remaining}
        onConfirm={addPhotos}
      />

      <ReorderList
        title="Gallery photos"
        items={items}
        onChange={set}
        label={(row) => row.caption || 'Photo ' + (items.indexOf(row) + 1)}>
        {(row, index) => {
          const url = media.urls[row.media_id] ?? imageUrls.get(row.media_id);
          return (
            <div className="flex flex-col gap-3">
              {url && (
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="bg-muted block w-fit overflow-hidden rounded-lg border">
                  <picture>
                    <img
                      src={url}
                      alt={'View photo ' + (index + 1)}
                      className="h-28 max-w-full object-contain"
                      loading="lazy"
                    />
                  </picture>
                </a>
              )}
              <TextField
                label="Caption"
                value={row.caption}
                onChange={(caption) =>
                  set((rows) =>
                    rows.map((item) =>
                      item.id === row.id ? { ...item, caption } : item,
                    ),
                  )
                }
              />
              <div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={'Remove photo ' + (index + 1)}
                  onClick={() =>
                    set((rows) => rows.filter((item) => item.id !== row.id))
                  }>
                  <XIcon data-icon="inline-start" />
                  Remove
                </Button>
              </div>
            </div>
          );
        }}
      </ReorderList>

      <Save
        label="Gallery"
        submit={() => saveContent(media.weddingId, { gallery_items: items })}
      />
    </div>
  );
}
