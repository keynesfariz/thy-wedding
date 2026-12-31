'use client';
import { useId, useLayoutEffect, useMemo, useState } from 'react';
import {
  ImagePlusIcon,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Expand,
  GripVertical,
  MessageSquareText,
  Trash2,
} from 'lucide-react';
import type { z } from 'zod';
import { gallery, maxGalleryPhotos } from '@/lib/content/schema';
import { saveContent } from '@/lib/content/actions';
import type { LibraryImage } from '@/lib/media/common';
import { MediaPickerDialog } from '@/components/media-picker';
import { useMediaDraft, useStorage } from '@/components/media-storage';
import { cn } from 'cn';
import {
  Card,
  CardHeader,
  CardTitle,
  CardAction,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import { Empty, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Field, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Save, type Media } from './fields';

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
  const [selectedId, select] = useState<string>();
  const index = Math.max(
    0,
    items.findIndex((item) => item.id === selectedId),
  );
  const selected = items[index];
  function photoUrl(item: Photo) {
    return media.urls[item.media_id] ?? imageUrls.get(item.media_id);
  }
  function move(from: number, to: number) {
    const next = [...items];
    const [photo] = next.splice(from, 1);
    next.splice(to, 0, photo);
    select(photo.id);
    set(next);
  }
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
        {selected && (
          <Button
            type="button"
            variant="outline"
            disabled={remaining === 0}
            onClick={() => setOpen(true)}>
            <ImagePlusIcon data-icon="inline-start" />
            Add gallery photos
          </Button>
        )}
      </div>
      {selected ? (
        <div className="flex flex-col items-start gap-6 lg:flex-row">
          <PhotoGrid
            items={items}
            photoUrl={photoUrl}
            selectedId={selected.id}
            select={select}
            move={move}
            onAdd={() => setOpen(true)}
          />
          <Inspector
            photo={selected}
            url={photoUrl(selected)}
            index={index}
            count={items.length}
            onStep={(target) => select(items[target].id)}
            onMove={(target) => move(index, target)}
            onCaption={(caption) =>
              set(
                items.map((item) =>
                  item.id === selected.id ? { ...item, caption } : item,
                ),
              )
            }
            onRemove={() => {
              const next = items.filter((item) => item.id !== selected.id);
              select(next[Math.min(index, next.length - 1)]?.id);
              set(next);
            }}
          />
        </div>
      ) : (
        <Empty className="border px-4">
          <EmptyHeader>
            <EmptyTitle>No photos yet</EmptyTitle>
          </EmptyHeader>
          <Button
            type="button"
            className="h-auto max-w-full whitespace-normal"
            onClick={() => setOpen(true)}>
            <ImagePlusIcon data-icon="inline-start" />
            Choose or upload gallery photos
          </Button>
        </Empty>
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

      <Save
        label="Gallery"
        submit={() => saveContent(media.weddingId, { gallery_items: items })}
      />
    </div>
  );
}

type Photo = z.infer<typeof gallery>[number];

function PhotoGrid({
  items,
  photoUrl,
  selectedId,
  select,
  move,
  onAdd,
}: {
  items: Photo[];
  photoUrl: (item: Photo) => string | undefined;
  selectedId: string;
  select: (id: string) => void;
  move: (from: number, to: number) => void;
  onAdd: () => void;
}) {
  const [dragging, setDragging] = useState<string>();
  return (
    <section
      aria-label="Gallery photos"
      className="grid w-full min-w-0 grid-cols-3 gap-2.5 sm:grid-cols-4 lg:flex-1">
      {items.map((item, index) => {
        const url = photoUrl(item);
        return (
          <Button
            variant="thumbnail"
            type="button"
            key={item.id}
            aria-label={`Select photo ${index + 1}`}
            aria-pressed={selectedId === item.id}
            draggable
            onDragStart={(event) => {
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData('text/plain', item.id);
              setDragging(item.id);
            }}
            onDragOver={(event) => {
              if (dragging) event.preventDefault();
            }}
            onDrop={(event) => {
              event.preventDefault();
              const from = items.findIndex((photo) => photo.id === dragging);
              if (from >= 0 && from !== index) move(from, index);
              setDragging(undefined);
            }}
            onDragEnd={() => setDragging(undefined)}
            onClick={() => select(item.id)}
            className={cn(
              'aria-pressed:ring-primary relative aspect-square h-auto w-full min-w-0 cursor-grab overflow-hidden rounded-lg p-0 active:cursor-grabbing aria-pressed:ring-2 aria-pressed:ring-offset-2',
              dragging === item.id && 'opacity-35',
            )}>
            {url && (
              <picture>
                <img
                  className="absolute inset-0 size-full object-cover"
                  src={url}
                  alt=""
                  draggable={false}
                  loading="lazy"
                />
              </picture>
            )}
            <span className="bg-background/85 pointer-events-none absolute top-2 left-2 flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-xs font-medium shadow-xs backdrop-blur-xs">
              <GripVertical className="text-muted-foreground size-3.5" />
              {String(index + 1).padStart(2, '0')}
            </span>
            {item.caption?.trim() && (
              <span
                title={item.caption}
                className="bg-primary text-primary-foreground absolute right-2 bottom-2 flex size-6 items-center justify-center rounded-full shadow-xs">
                <MessageSquareText className="size-3.5" />
              </span>
            )}
          </Button>
        );
      })}
      {items.length < maxGalleryPhotos && (
        <Button
          variant="outline"
          className="aspect-square h-auto flex-col rounded-lg border-dashed"
          onClick={onAdd}>
          <ImagePlusIcon />
          Add
        </Button>
      )}
    </section>
  );
}

function Inspector({
  photo,
  url,
  index,
  count,
  onStep,
  onMove,
  onCaption,
  onRemove,
}: {
  photo: Photo;
  url?: string;
  index: number;
  count: number;
  onStep: (target: number) => void;
  onMove: (target: number) => void;
  onCaption: (value: string) => void;
  onRemove: () => void;
}) {
  const captionId = useId();
  const [removing, setRemoving] = useState(false);
  const [preview, setPreview] = useState(false);
  useLayoutEffect(
    () => () => {
      setRemoving(false);
      setPreview(false);
    },
    [],
  );
  return (
    <section
      aria-label="Photo inspector"
      className="flex w-full min-w-0 shrink-0 flex-col gap-2.5 lg:sticky lg:top-20 lg:w-76">
      <Card size="sm">
        <CardHeader className="items-center">
          <CardTitle aria-live="polite">
            Photo {String(index + 1).padStart(2, '0')} of {count}
          </CardTitle>
          <CardAction className="flex gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Previous photo"
              disabled={index === 0}
              onClick={() => onStep(index - 1)}>
              <ChevronLeft />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Next photo"
              disabled={index === count - 1}
              onClick={() => onStep(index + 1)}>
              <ChevronRight />
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {url ? (
            <Dialog open={preview} onOpenChange={setPreview}>
              <DialogTrigger
                aria-label="Open full-size preview"
                className="group bg-muted relative aspect-4/3 w-full overflow-hidden rounded-lg border">
                <picture>
                  <img
                    src={url}
                    alt={'View photo ' + (index + 1)}
                    className="absolute inset-0 size-full object-cover"
                  />
                </picture>
                <span className="bg-background/85 absolute right-2 bottom-2 flex items-center gap-1 rounded-md px-2 py-1 text-xs">
                  <Expand className="size-3" />
                  Full size
                </span>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[90vw]">
                <DialogTitle className="sr-only">
                  Photo {index + 1} preview
                </DialogTitle>
                <picture>
                  <img
                    src={url}
                    alt={photo.caption || 'Gallery photo ' + (index + 1)}
                    className="max-h-[80dvh] w-full object-contain"
                  />
                </picture>
              </DialogContent>
            </Dialog>
          ) : (
            <p>Preview unavailable</p>
          )}
          <Field>
            <FieldLabel htmlFor={captionId}>Caption</FieldLabel>
            <Textarea
              className="field-sizing-fixed"
              id={captionId}
              rows={3}
              value={photo.caption ?? ''}
              onChange={(e) => onCaption(e.target.value)}
              placeholder="Add a short caption (optional)"
            />
          </Field>
        </CardContent>
        <CardFooter className="gap-1 border-t">
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Move photo earlier"
            title="Move earlier"
            disabled={index === 0}
            onClick={() => onMove(index - 1)}>
            <ArrowLeft />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Move photo later"
            title="Move later"
            disabled={index === count - 1}
            onClick={() => onMove(index + 1)}>
            <ArrowRight />
          </Button>
          <AlertDialog open={removing} onOpenChange={setRemoving}>
            <AlertDialogTrigger
              render={
                <Button
                  className="ml-auto"
                  variant="ghost"
                  size="sm"
                  aria-label={'Remove photo ' + (index + 1)}
                />
              }>
              <Trash2 data-icon="inline-start" />
              Remove
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  Remove photo {index + 1} from the gallery?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  The image will stay in your media library.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={() => {
                    setRemoving(false);
                    onRemove();
                  }}>
                  Remove
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardFooter>
      </Card>
      <p className="text-muted-foreground px-1 text-xs/relaxed">
        Drag thumbnails to reorder. Select any photo to preview it and edit its
        caption.
      </p>
    </section>
  );
}
