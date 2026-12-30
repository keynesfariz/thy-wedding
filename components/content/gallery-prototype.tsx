'use client';
// fallow-ignore-next-line added-suppression
/* eslint-disable @next/next/no-img-element, no-restricted-syntax */

/**
 * PROTOTYPE (throwaway) — Issue #164: Photo Gallery Page Layout Redesign (Round 2)
 *
 * Three compact, draggable photo-first variants on `/dashboard/weddings/[weddingId]/gallery`:
 *   - A: Compact Draggable Contact Sheet (5-col dense grid, all 20 photos in 4 rows, drag-to-reorder, compact inline caption)
 *   - B: Grid + Sticky Inspector Studio (4-col draggable grid left + right-sized 4:3 inspector & caption right — no oversized hero)
 *   - C: Ultra-Dense Grid + Top Caption Bar (5-col pure-photo draggable grid + compact sticky caption bar for selected photo)
 *
 * All mutations are in-memory only.
 */

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { MotionConfig, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Expand,
  EyeOff,
  GripVertical,
  ImagePlus,
  Images,
  MessageSquareText,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { MediaPickerDialog } from '@/components/media-picker';
import { useStorage } from '@/components/media-storage';
import type { Media } from '@/components/content/fields';
import { maxGalleryPhotos } from '@/lib/content/schema';
import type { LibraryImage } from '@/lib/media/common';
import { cn } from '@/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

export type PrototypeGalleryItem = {
  id: string;
  mediaId: string;
  url: string;
  caption: string;
};

type VariantKey = 'A' | 'B' | 'C';

const VARIANTS: { key: VariantKey; name: string }[] = [
  { key: 'A', name: 'Compact Contact Sheet' },
  { key: 'B', name: 'Grid + Sticky Inspector' },
  { key: 'C', name: 'Dense Grid + Caption Bar' },
];

const SAMPLE_PHOTOS: PrototypeGalleryItem[] = [
  {
    id: 'sample-1',
    mediaId: 'sample-media-1',
    url: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1000&q=80',
    caption: 'Golden hour portraits at the conservatory',
  },
  {
    id: 'sample-2',
    mediaId: 'sample-media-2',
    url: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1000&q=80',
    caption: 'Walking through the courtyard right after the proposal',
  },
  {
    id: 'sample-3',
    mediaId: 'sample-media-3',
    url: 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=1000&q=80',
    caption: '',
  },
  {
    id: 'sample-4',
    mediaId: 'sample-media-4',
    url: 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=1000&q=80',
    caption: 'Morning coffee in Ubud before our shoot',
  },
  {
    id: 'sample-5',
    mediaId: 'sample-media-5',
    url: 'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=1000&q=80',
    caption: 'Quiet moment by the lakeside',
  },
  {
    id: 'sample-6',
    mediaId: 'sample-media-6',
    url: 'https://images.unsplash.com/photo-1606216794074-735e91aa2c92?auto=format&fit=crop&w=1000&q=80',
    caption: '',
  },
];

function buildFullSampleSet(): PrototypeGalleryItem[] {
  const result: PrototypeGalleryItem[] = [];
  for (let i = 0; i < maxGalleryPhotos; i++) {
    const base = SAMPLE_PHOTOS[i % SAMPLE_PHOTOS.length];
    result.push({
      id: `full-${i + 1}`,
      mediaId: `full-media-${i + 1}`,
      url: base.url,
      caption:
        i < SAMPLE_PHOTOS.length
          ? base.caption
          : i % 3 === 0
            ? `Moment #${i + 1}`
            : '',
    });
  }
  return result;
}

function formatIndex(index: number) {
  return String(index + 1).padStart(2, '0');
}

function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/* -------------------------------------------------------------------------- */
/*  Lightweight Grid Drag-and-Drop Hook (prototype)                           */
/* -------------------------------------------------------------------------- */

function useGridDragReorder(
  items: PrototypeGalleryItem[],
  onReorder: (next: PrototypeGalleryItem[]) => void,
) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const handleDragStart = useCallback((id: string, e: React.DragEvent) => {
    setDraggingId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  }, []);

  const handleDragOver = useCallback(
    (targetId: string, e: React.DragEvent) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (!draggingId || draggingId === targetId) return;
      setOverId(targetId);

      const fromIdx = items.findIndex((i) => i.id === draggingId);
      const toIdx = items.findIndex((i) => i.id === targetId);
      if (fromIdx !== -1 && toIdx !== -1 && fromIdx !== toIdx) {
        onReorder(moveItem(items, fromIdx, toIdx));
      }
    },
    [draggingId, items, onReorder],
  );

  const handleDragEnd = useCallback(() => {
    setDraggingId(null);
    setOverId(null);
  }, []);

  return {
    draggingId,
    overId,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
  };
}

type SharedVariantProps = {
  items: PrototypeGalleryItem[];
  remaining: number;
  onAddClick: () => void;
  onUpdateCaption: (id: string, caption: string) => void;
  onMove: (from: number, to: number) => void;
  onReorder: (next: PrototypeGalleryItem[]) => void;
  onRequestRemove: (item: PrototypeGalleryItem) => void;
  onPreview: (item: PrototypeGalleryItem) => void;
};

/* -------------------------------------------------------------------------- */
/*  Shared Empty State                                                        */
/* -------------------------------------------------------------------------- */

function GalleryEmptyState({ onAddClick }: { onAddClick: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-14 text-center">
      <div className="bg-muted text-muted-foreground mb-3 flex size-11 items-center justify-center rounded-full">
        <Images className="size-5" />
      </div>
      <h2 className="text-sm font-medium">No photos in your gallery yet</h2>
      <p className="text-muted-foreground mt-1 max-w-sm text-xs/relaxed">
        Add up to {maxGalleryPhotos} favorite engagement or pre-wedding photos.
        Drag thumbnails to reorder and add optional captions anytime.
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-4"
        onClick={onAddClick}>
        <ImagePlus data-icon="inline-start" />
        Choose or upload photos
      </Button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Variant A — Compact Draggable Contact Sheet (5-col, 4 rows for 20)        */
/* -------------------------------------------------------------------------- */

function VariantA({
  items,
  remaining,
  onAddClick,
  onUpdateCaption,
  onReorder,
  onRequestRemove,
  onPreview,
}: SharedVariantProps) {
  const { draggingId, handleDragStart, handleDragOver, handleDragEnd } =
    useGridDragReorder(items, onReorder);

  if (items.length === 0) {
    return <GalleryEmptyState onAddClick={onAddClick} />;
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-xs">
        Drag any photo to reorder. Click below a photo to add or edit its
        caption.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {items.map((item, index) => {
          const isDragging = draggingId === item.id;
          return (
            <motion.div
              key={item.id}
              layout
              transition={{ duration: 0.18 }}
              draggable
              onDragStart={(e) =>
                handleDragStart(
                  item.id,
                  e as unknown as React.DragEvent<HTMLDivElement>,
                )
              }
              onDragOver={(e) =>
                handleDragOver(
                  item.id,
                  e as unknown as React.DragEvent<HTMLDivElement>,
                )
              }
              onDragEnd={handleDragEnd}
              className={cn(
                'group flex flex-col gap-1.5',
                isDragging && 'opacity-40',
              )}>
              <div className="bg-muted relative aspect-square w-full cursor-grab overflow-hidden rounded-lg border active:cursor-grabbing">
                <img
                  src={item.url}
                  alt={item.caption || `Gallery photo ${index + 1}`}
                  draggable={false}
                  className="size-full object-cover select-none"
                  loading="lazy"
                />
                <span className="bg-background/85 text-foreground pointer-events-none absolute top-1.5 left-1.5 flex items-center gap-0.5 rounded-sm px-1.5 py-0.5 font-mono text-xs font-medium backdrop-blur-xs">
                  <GripVertical className="text-muted-foreground size-2.5" />
                  {formatIndex(index)}
                </span>

                <div className="bg-background/90 absolute top-1.5 right-1.5 flex items-center gap-0.5 rounded-md border p-0.5 shadow-xs backdrop-blur-xs transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Preview photo ${index + 1}`}
                          onClick={() => onPreview(item)}
                        />
                      }>
                      <Expand className="size-3" />
                    </TooltipTrigger>
                    <TooltipContent>Preview</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          className="text-muted-foreground hover:text-destructive"
                          aria-label={`Remove photo ${index + 1}`}
                          onClick={() => onRequestRemove(item)}
                        />
                      }>
                      <Trash2 className="size-3" />
                    </TooltipTrigger>
                    <TooltipContent>Remove</TooltipContent>
                  </Tooltip>
                </div>
              </div>

              <Input
                value={item.caption}
                onChange={(e) => onUpdateCaption(item.id, e.target.value)}
                placeholder="Caption..."
                aria-label={`Caption for photo ${index + 1}`}
                className="hover:border-border focus-visible:border-input focus-visible:bg-background h-7 border-transparent bg-transparent px-1.5 text-xs shadow-none"
              />
            </motion.div>
          );
        })}

        {remaining > 0 && (
          <button
            type="button"
            onClick={onAddClick}
            className="text-muted-foreground hover:border-foreground/30 hover:text-foreground flex aspect-square flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed text-xs transition-colors">
            <ImagePlus className="size-4" />
            <span>Add ({remaining})</span>
          </button>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Variant B — Grid + Sticky Inspector Studio (Side-by-Side)                 */
/* -------------------------------------------------------------------------- */

function VariantB({
  items,
  remaining,
  onAddClick,
  onUpdateCaption,
  onMove,
  onReorder,
  onRequestRemove,
  onPreview,
}: SharedVariantProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    items[0]?.id ?? null,
  );
  const { draggingId, handleDragStart, handleDragOver, handleDragEnd } =
    useGridDragReorder(items, onReorder);

  const selectedIndex = useMemo(() => {
    const idx = items.findIndex((item) => item.id === selectedId);
    return idx >= 0 ? idx : 0;
  }, [items, selectedId]);

  const activeItem = items[selectedIndex] ?? null;

  if (items.length === 0 || !activeItem) {
    return <GalleryEmptyState onAddClick={onAddClick} />;
  }

  return (
    <div className="flex flex-col items-start gap-6 lg:flex-row">
      {/* Left: Compact Draggable Grid (all 20 visible, flush-aligned with inspector) */}
      <div className="grid w-full min-w-0 flex-1 grid-cols-3 gap-2.5 sm:grid-cols-4">
        {items.map((item, index) => {
          const isSelected = item.id === activeItem.id;
          const isDragging = draggingId === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              layout
              transition={{ duration: 0.18 }}
              draggable
              onDragStart={(e) =>
                handleDragStart(
                  item.id,
                  e as unknown as React.DragEvent<HTMLButtonElement>,
                )
              }
              onDragOver={(e) =>
                handleDragOver(
                  item.id,
                  e as unknown as React.DragEvent<HTMLButtonElement>,
                )
              }
              onDragEnd={handleDragEnd}
              onClick={() => setSelectedId(item.id)}
              className={cn(
                'bg-muted group relative aspect-square w-full cursor-grab overflow-hidden rounded-lg border text-left transition-all active:cursor-grabbing',
                isSelected
                  ? 'ring-primary ring-2 ring-offset-2'
                  : 'opacity-85 hover:opacity-100',
                isDragging && 'opacity-35',
              )}>
              <img
                src={item.url}
                alt={item.caption || `Gallery photo ${index + 1}`}
                draggable={false}
                className="size-full object-cover select-none"
                loading="lazy"
              />
              <span className="bg-background/85 text-foreground pointer-events-none absolute top-2 left-2 flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-xs font-medium shadow-xs backdrop-blur-xs">
                <GripVertical className="text-muted-foreground size-3.5" />
                {formatIndex(index)}
              </span>
              {item.caption.trim().length > 0 && (
                <span
                  title={item.caption}
                  className="bg-primary text-primary-foreground pointer-events-none absolute right-2 bottom-2 flex size-6 items-center justify-center rounded-full shadow-xs">
                  <MessageSquareText className="size-3.5" />
                </span>
              )}
            </motion.button>
          );
        })}

        {remaining > 0 && (
          <button
            type="button"
            onClick={onAddClick}
            className="text-muted-foreground hover:border-foreground/30 hover:text-foreground flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-xs transition-colors">
            <ImagePlus className="size-4" />
            <span>Add</span>
          </button>
        )}
      </div>

      {/* Right: Sticky Compact Inspector + Helper Hint */}
      <div className="flex w-full shrink-0 flex-col gap-2.5 lg:sticky lg:top-6 lg:w-76">
        <aside className="flex flex-col gap-3 rounded-xl border p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono font-medium">
              Photo {formatIndex(selectedIndex)} of {items.length}
            </span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                disabled={selectedIndex === 0}
                aria-label="Previous photo"
                onClick={() =>
                  setSelectedId(items[selectedIndex - 1]?.id ?? null)
                }>
                <ChevronLeft className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                disabled={selectedIndex === items.length - 1}
                aria-label="Next photo"
                onClick={() =>
                  setSelectedId(items[selectedIndex + 1]?.id ?? null)
                }>
                <ChevronRight className="size-3.5" />
              </Button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onPreview(activeItem)}
            className="bg-muted group relative aspect-4/3 w-full overflow-hidden rounded-lg border"
            aria-label="Open full-size preview">
            <img
              src={activeItem.url}
              alt={activeItem.caption || `Gallery photo ${selectedIndex + 1}`}
              className="size-full object-cover"
            />
            <span className="bg-background/85 text-foreground absolute right-2 bottom-2 flex items-center gap-1 rounded-md px-2 py-1 text-xs opacity-0 backdrop-blur-xs transition-opacity group-hover:opacity-100">
              <Expand className="size-3" />
              Full size
            </span>
          </button>

          <div className="space-y-1.5">
            <Label htmlFor="studio-caption" className="text-xs">
              Caption
            </Label>
            <Textarea
              id="studio-caption"
              rows={3}
              value={activeItem.caption}
              onChange={(e) => onUpdateCaption(activeItem.id, e.target.value)}
              placeholder="Add a short caption (optional)..."
              className="min-h-20 resize-none text-xs/relaxed"
            />
          </div>

          <div className="flex items-center justify-between border-t pt-2.5">
            <div className="flex items-center gap-1">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-xs"
                      disabled={selectedIndex === 0}
                      aria-label="Move photo earlier"
                      onClick={() => onMove(selectedIndex, selectedIndex - 1)}
                    />
                  }>
                  <ArrowLeft className="size-3.5" />
                </TooltipTrigger>
                <TooltipContent>Move earlier</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-xs"
                      disabled={selectedIndex === items.length - 1}
                      aria-label="Move photo later"
                      onClick={() => onMove(selectedIndex, selectedIndex + 1)}
                    />
                  }>
                  <ArrowRight className="size-3.5" />
                </TooltipTrigger>
                <TooltipContent>Move later</TooltipContent>
              </Tooltip>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="text-muted-foreground hover:text-destructive"
              onClick={() => onRequestRemove(activeItem)}>
              <Trash2 data-icon="inline-start" className="size-3.5" />
              Remove
            </Button>
          </div>
        </aside>

        <p className="text-muted-foreground px-1 text-xs/relaxed">
          Drag thumbnails to reorder. Click any photo to inspect and edit its
          caption.
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Variant C — Ultra-Dense Grid + Sticky Top Caption Bar                     */
/* -------------------------------------------------------------------------- */

function VariantC({
  items,
  remaining,
  onAddClick,
  onUpdateCaption,
  onMove,
  onReorder,
  onRequestRemove,
  onPreview,
}: SharedVariantProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    items[0]?.id ?? null,
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const { draggingId, handleDragStart, handleDragOver, handleDragEnd } =
    useGridDragReorder(items, onReorder);

  const selectedIndex = useMemo(() => {
    const idx = items.findIndex((item) => item.id === selectedId);
    return idx >= 0 ? idx : 0;
  }, [items, selectedId]);

  const activeItem = items[selectedIndex] ?? null;

  if (items.length === 0 || !activeItem) {
    return <GalleryEmptyState onAddClick={onAddClick} />;
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Compact Sticky Caption & Action Bar for Selected Photo */}
      <div className="bg-background/95 sticky top-3 z-20 flex flex-wrap items-center gap-3 rounded-xl border p-2.5 shadow-xs backdrop-blur-md">
        <button
          type="button"
          onClick={() => onPreview(activeItem)}
          className="bg-muted relative size-11 shrink-0 overflow-hidden rounded-md border"
          aria-label="Preview selected photo">
          <img
            src={activeItem.url}
            alt={activeItem.caption || `Photo ${selectedIndex + 1}`}
            className="size-full object-cover"
          />
        </button>

        <div className="min-w-0 flex-1">
          <div className="mb-0.5 flex items-center gap-2 text-xs">
            <span className="font-mono font-medium">
              Photo {formatIndex(selectedIndex)} / {items.length}
            </span>
            <span className="text-muted-foreground">
              Click any tile below to switch · Drag tiles to reorder
            </span>
          </div>
          <Input
            ref={inputRef}
            value={activeItem.caption}
            onChange={(e) => onUpdateCaption(activeItem.id, e.target.value)}
            placeholder="Write a caption for the selected photo (optional)..."
            aria-label={`Caption for photo ${selectedIndex + 1}`}
            className="h-8 text-xs"
          />
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  disabled={selectedIndex === 0}
                  aria-label="Move photo earlier"
                  onClick={() => onMove(selectedIndex, selectedIndex - 1)}
                />
              }>
              <ArrowLeft className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent>Move earlier</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  disabled={selectedIndex === items.length - 1}
                  aria-label="Move photo later"
                  onClick={() => onMove(selectedIndex, selectedIndex + 1)}
                />
              }>
              <ArrowRight className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent>Move later</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Preview full size"
                  onClick={() => onPreview(activeItem)}
                />
              }>
              <Expand className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent>Full size</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  className="text-muted-foreground hover:text-destructive"
                  aria-label="Remove selected photo"
                  onClick={() => onRequestRemove(activeItem)}
                />
              }>
              <Trash2 className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent>Remove</TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* Pure-Photo Ultra-Dense 5-Column Draggable Grid */}
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-5">
        {items.map((item, index) => {
          const isSelected = item.id === activeItem.id;
          const isDragging = draggingId === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              layout
              transition={{ duration: 0.18 }}
              draggable
              onDragStart={(e) =>
                handleDragStart(
                  item.id,
                  e as unknown as React.DragEvent<HTMLButtonElement>,
                )
              }
              onDragOver={(e) =>
                handleDragOver(
                  item.id,
                  e as unknown as React.DragEvent<HTMLButtonElement>,
                )
              }
              onDragEnd={handleDragEnd}
              onClick={() => {
                setSelectedId(item.id);
                inputRef.current?.focus();
              }}
              className={cn(
                'bg-muted group relative aspect-square w-full cursor-grab overflow-hidden rounded-lg border text-left transition-all active:cursor-grabbing',
                isSelected
                  ? 'ring-primary ring-2 ring-offset-2'
                  : 'opacity-85 hover:opacity-100',
                isDragging && 'opacity-35',
              )}>
              <img
                src={item.url}
                alt={item.caption || `Gallery photo ${index + 1}`}
                draggable={false}
                className="size-full object-cover select-none"
                loading="lazy"
              />
              <span className="bg-background/85 text-foreground pointer-events-none absolute top-1.5 left-1.5 flex items-center gap-0.5 rounded-sm px-1 py-0.5 font-mono text-xs font-medium backdrop-blur-xs">
                <GripVertical className="text-muted-foreground size-2.5" />
                {formatIndex(index)}
              </span>
              {item.caption.trim().length > 0 && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 via-black/35 px-2 pt-5 pb-1.5">
                  <p className="truncate text-xs text-white">{item.caption}</p>
                </div>
              )}
            </motion.button>
          );
        })}

        {remaining > 0 && (
          <button
            type="button"
            onClick={onAddClick}
            className="text-muted-foreground hover:border-foreground/30 hover:text-foreground flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-xs transition-colors">
            <ImagePlus className="size-4" />
            <span>Add ({remaining})</span>
          </button>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Main Prototype Shell                                                      */
/* -------------------------------------------------------------------------- */

function GalleryPrototypeHeader({
  remaining,
  isVisible,
  onAddClick,
  onSettingsClick,
  onVisibleChange,
}: {
  remaining: number;
  isVisible: boolean;
  onAddClick: () => void;
  onSettingsClick: () => void;
  onVisibleChange: (visible: boolean) => void;
}) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Photo Gallery</h1>
        <p className="text-muted-foreground text-sm">
          Upload, caption, and reorder photos shown on your invitation.
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          size="sm"
          disabled={remaining === 0}
          onClick={onAddClick}>
          <ImagePlus data-icon="inline-start" />
          Add photos
        </Button>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Photo Gallery display settings"
                onClick={onSettingsClick}
              />
            }>
            <SlidersHorizontal className="size-4" />
          </TooltipTrigger>
          <TooltipContent>Display settings</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger
            render={
              <div className="flex items-center pl-1">
                <Switch
                  checked={isVisible}
                  onCheckedChange={onVisibleChange}
                  aria-label="Show Photo Gallery on invitation"
                />
              </div>
            }
          />
          <TooltipContent>
            {isVisible ? 'Visible on invitation' : 'Hidden from invitation'}
          </TooltipContent>
        </Tooltip>
      </div>
    </header>
  );
}

function PrototypeSwitcherBar({
  currentVariantMeta,
  itemCount,
  onCycle,
  onSelectPreset,
}: {
  currentVariantMeta: { key: VariantKey; name: string };
  itemCount: number;
  onCycle: (delta: number) => void;
  onSelectPreset: (preset: 'sample' | 'empty' | 'full') => void;
}) {
  if (process.env.NODE_ENV === 'production') return null;
  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border bg-zinc-950/95 px-2.5 py-1.5 text-xs text-zinc-100 shadow-lg backdrop-blur-md">
      <button
        type="button"
        onClick={() => onCycle(-1)}
        aria-label="Previous variant"
        className="flex size-6 items-center justify-center rounded-full hover:bg-zinc-800">
        <ChevronLeft className="size-3.5" />
      </button>
      <span className="min-w-44 text-center font-medium">
        {currentVariantMeta.key} ({currentVariantMeta.name})
      </span>
      <button
        type="button"
        onClick={() => onCycle(1)}
        aria-label="Next variant"
        className="flex size-6 items-center justify-center rounded-full hover:bg-zinc-800">
        <ChevronRight className="size-3.5" />
      </button>

      <span className="h-4 w-px bg-zinc-700" />

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onSelectPreset('sample')}
          className={cn(
            'rounded-full px-2 py-0.5 text-xs transition-colors',
            itemCount > 0 && itemCount < maxGalleryPhotos
              ? 'bg-zinc-100 font-medium text-zinc-950'
              : 'text-zinc-300 hover:bg-zinc-800',
          )}>
          Sample (6)
        </button>
        <button
          type="button"
          onClick={() => onSelectPreset('empty')}
          className={cn(
            'rounded-full px-2 py-0.5 text-xs transition-colors',
            itemCount === 0
              ? 'bg-zinc-100 font-medium text-zinc-950'
              : 'text-zinc-300 hover:bg-zinc-800',
          )}>
          Empty
        </button>
        <button
          type="button"
          onClick={() => onSelectPreset('full')}
          className={cn(
            'rounded-full px-2 py-0.5 text-xs transition-colors',
            itemCount === maxGalleryPhotos
              ? 'bg-zinc-100 font-medium text-zinc-950'
              : 'text-zinc-300 hover:bg-zinc-800',
          )}>
          Full ({maxGalleryPhotos})
        </button>
      </div>
    </div>
  );
}

function GalleryPrototypeOverlays({
  media,
  items,
  remaining,
  pickerOpen,
  onPickerOpenChange,
  onAddPhotos,
  previewItem,
  onClosePreview,
  pendingRemove,
  onCloseRemove,
  onConfirmRemove,
  settingsOpen,
  onSettingsOpenChange,
  isVisible,
  onVisibleChange,
  sectionTitle,
  onSectionTitleChange,
}: {
  media: Media;
  items: PrototypeGalleryItem[];
  remaining: number;
  pickerOpen: boolean;
  onPickerOpenChange: (open: boolean) => void;
  onAddPhotos: (selected: LibraryImage[]) => void;
  previewItem: PrototypeGalleryItem | null;
  onClosePreview: () => void;
  pendingRemove: PrototypeGalleryItem | null;
  onCloseRemove: () => void;
  onConfirmRemove: () => void;
  settingsOpen: boolean;
  onSettingsOpenChange: (open: boolean) => void;
  isVisible: boolean;
  onVisibleChange: (visible: boolean) => void;
  sectionTitle: string;
  onSectionTitleChange: (title: string) => void;
}) {
  const settingsTitleId = useId();
  const settingsVisibleId = useId();
  const imageWord = remaining === 1 ? 'image' : 'images';

  return (
    <>
      <MediaPickerDialog
        open={pickerOpen}
        onOpenChange={onPickerOpenChange}
        title="Select gallery photos"
        description={`Choose up to ${remaining} saved ${imageWord} without using more storage, or upload new files.`}
        weddingId={media.weddingId}
        category="gallery"
        exclude={items.map((item) => item.mediaId)}
        multiple
        maxSelect={remaining}
        onConfirm={onAddPhotos}
      />

      <Dialog
        open={previewItem !== null}
        onOpenChange={(open) => !open && onClosePreview()}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{previewItem?.caption || 'Photo preview'}</DialogTitle>
            <DialogDescription>
              Full-size preview of this gallery photo.
            </DialogDescription>
          </DialogHeader>
          {previewItem && (
            <div className="bg-muted overflow-hidden rounded-lg border">
              <img
                src={previewItem.url}
                alt={previewItem.caption || 'Gallery photo preview'}
                className="max-h-128 w-full object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={pendingRemove !== null}
        onOpenChange={(open) => !open && onCloseRemove()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove photo from gallery?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the photo from your gallery list. The original image
              stays in your Media Library.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={onConfirmRemove}>
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Sheet open={settingsOpen} onOpenChange={onSettingsOpenChange}>
        <SheetContent className="sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Photo Gallery display settings</SheetTitle>
            <SheetDescription>
              Control how this section appears on your wedding invitation.
            </SheetDescription>
          </SheetHeader>

          <div className="flex flex-col gap-5 px-6 py-4">
            <div className="flex items-center justify-between gap-4 rounded-lg border p-3.5">
              <div className="space-y-0.5">
                <Label htmlFor={settingsVisibleId} className="text-sm">
                  Show on invitation
                </Label>
                <p className="text-muted-foreground text-xs">
                  Hide this section without deleting your photos.
                </p>
              </div>
              <Switch
                id={settingsVisibleId}
                checked={isVisible}
                onCheckedChange={onVisibleChange}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor={settingsTitleId}>Section heading</Label>
              <Input
                id={settingsTitleId}
                value={sectionTitle}
                onChange={(e) => onSectionTitleChange(e.target.value)}
                placeholder="Photo Gallery"
              />
            </div>
          </div>

          <SheetFooter className="px-6">
            <Button type="button" onClick={() => onSettingsOpenChange(false)}>
              Done
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  );
}

const VARIANT_RENDERERS: Record<
  VariantKey,
  (props: SharedVariantProps) => React.ReactNode
> = {
  A: (props) => <VariantA {...props} />,
  B: (props) => <VariantB {...props} />,
  C: (props) => <VariantC {...props} />,
};

export function PhotoGalleryPrototype({
  initialItems,
  media,
}: {
  initialItems: PrototypeGalleryItem[];
  media: Media;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { images } = useStorage();

  const rawVariant = searchParams.get('variant');
  const variant: VariantKey =
    rawVariant === 'B' || rawVariant === 'C' ? rawVariant : 'A';

  const [items, setItems] = useState<PrototypeGalleryItem[]>(() =>
    initialItems.length > 0 ? initialItems : buildFullSampleSet(),
  );
  const [isVisible, setIsVisible] = useState(true);
  const [sectionTitle, setSectionTitle] = useState('Photo Gallery');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [previewItem, setPreviewItem] = useState<PrototypeGalleryItem | null>(
    null,
  );
  const [pendingRemove, setPendingRemove] =
    useState<PrototypeGalleryItem | null>(null);
  const [savedFeedback, setSavedFeedback] = useState(false);

  const remaining = Math.max(0, maxGalleryPhotos - items.length);
  const slotWord = remaining === 1 ? 'slot' : 'slots';

  const setVariant = useCallback(
    (next: VariantKey) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('variant', next);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const cycleVariant = useCallback(
    (delta: number) => {
      const idx = VARIANTS.findIndex((v) => v.key === variant);
      const next =
        VARIANTS[(idx + delta + VARIANTS.length) % VARIANTS.length].key;
      setVariant(next);
    },
    [setVariant, variant],
  );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        cycleVariant(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        cycleVariant(1);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cycleVariant]);

  const handleAddPhotos = useCallback((selected: LibraryImage[]) => {
    setItems((prev) => {
      const existing = new Set(prev.map((row) => row.mediaId));
      const space = Math.max(0, maxGalleryPhotos - prev.length);
      const added = selected
        .filter((img) => !existing.has(img.id))
        .slice(0, space)
        .map((img) => ({
          id: crypto.randomUUID(),
          mediaId: img.id,
          url: img.url,
          caption: '',
        }));
      return added.length ? [...prev, ...added] : prev;
    });
  }, []);

  const handleUpdateCaption = useCallback((id: string, caption: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, caption } : item)),
    );
  }, []);

  const handleMove = useCallback((from: number, to: number) => {
    setItems((prev) => moveItem(prev, from, to));
  }, []);

  const handleConfirmRemove = useCallback(() => {
    if (!pendingRemove) return;
    setItems((prev) => prev.filter((item) => item.id !== pendingRemove.id));
    setPendingRemove(null);
  }, [pendingRemove]);

  const handleSavePrototype = useCallback(() => {
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 1800);
  }, []);

  const handleSelectPreset = useCallback(
    (preset: 'sample' | 'empty' | 'full') => {
      if (preset === 'empty') setItems([]);
      else if (preset === 'full') setItems(buildFullSampleSet());
      else setItems(SAMPLE_PHOTOS);
    },
    [],
  );

  const currentVariantMeta =
    VARIANTS.find((v) => v.key === variant) ?? VARIANTS[0];

  const sharedProps: SharedVariantProps = {
    items,
    remaining,
    onAddClick: () => setPickerOpen(true),
    onUpdateCaption: handleUpdateCaption,
    onMove: handleMove,
    onReorder: setItems,
    onRequestRemove: setPendingRemove,
    onPreview: setPreviewItem,
  };

  return (
    <MotionConfig reducedMotion="user">
      <section className="flex min-w-0 flex-col gap-5 pb-24">
        <GalleryPrototypeHeader
          remaining={remaining}
          isVisible={isVisible}
          onAddClick={() => setPickerOpen(true)}
          onSettingsClick={() => setSettingsOpen(true)}
          onVisibleChange={setIsVisible}
        />

        {!isVisible && (
          <div
            role="status"
            className="bg-muted/40 text-muted-foreground flex items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-3 text-sm">
            <div className="flex items-center gap-2.5">
              <EyeOff className="size-4 shrink-0" />
              <span>
                Photo Gallery is hidden from your invitation. You can still edit
                photos here.
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsVisible(true)}>
              Show section
            </Button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="font-mono tabular-nums">
              {items.length} / {maxGalleryPhotos} photos
            </Badge>
            <span className="text-muted-foreground">
              {remaining > 0
                ? `${remaining} ${slotWord} remaining`
                : 'Gallery full — remove a photo to free a slot.'}
            </span>
          </div>
          {images.length > 0 && (
            <span className="text-muted-foreground">
              {images.length} images in Media Library
            </span>
          )}
        </div>

        {VARIANT_RENDERERS[variant](sharedProps)}

        <div className="flex items-center justify-between border-t pt-4">
          <span className="text-muted-foreground text-xs">
            Prototype mode — changes stay in memory.
          </span>
          <Button type="button" size="sm" onClick={handleSavePrototype}>
            {savedFeedback ? (
              <>
                <Check data-icon="inline-start" />
                Saved (prototype)
              </>
            ) : (
              'Save Gallery'
            )}
          </Button>
        </div>

        <GalleryPrototypeOverlays
          media={media}
          items={items}
          remaining={remaining}
          pickerOpen={pickerOpen}
          onPickerOpenChange={setPickerOpen}
          onAddPhotos={handleAddPhotos}
          previewItem={previewItem}
          onClosePreview={() => setPreviewItem(null)}
          pendingRemove={pendingRemove}
          onCloseRemove={() => setPendingRemove(null)}
          onConfirmRemove={handleConfirmRemove}
          settingsOpen={settingsOpen}
          onSettingsOpenChange={setSettingsOpen}
          isVisible={isVisible}
          onVisibleChange={setIsVisible}
          sectionTitle={sectionTitle}
          onSectionTitleChange={setSectionTitle}
        />

        <PrototypeSwitcherBar
          currentVariantMeta={currentVariantMeta}
          itemCount={items.length}
          onCycle={cycleVariant}
          onSelectPreset={handleSelectPreset}
        />
      </section>
    </MotionConfig>
  );
}
