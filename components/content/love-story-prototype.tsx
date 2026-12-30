'use client';
// fallow-ignore-next-line added-suppression
/* eslint-disable @next/next/no-img-element, no-restricted-syntax */

/**
 * PROTOTYPE (throwaway) — Issue #163: Love Story Page Layout Redesign
 *
 * Three radically different variants of the Love Story page, switchable via `?variant=A|B|C`,
 * on the existing `/dashboard/weddings/[weddingId]/love-story` route:
 *   - A: Editorial Timeline (flat canvas vertical spine, date nodes, 4:3 photo + narrative)
 *   - B: Storyboard List (single flat `divide-y` card, compact horizontal photo + story rows)
 *   - C: Chapter Magazine Grid (flat canvas 2-column editorial spread cards, 16:10 photo header)
 *
 * All mutations are in-memory only.
 */

import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { MotionConfig, motion } from 'motion/react';
import {
  BookHeart,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Heart,
  ImagePlus,
  MoreHorizontal,
  Pencil,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CompactReorderArrows,
  CompactReorderHandle,
  CompactReorderHelp,
  CompactReorderItem,
  CompactReorderRoot,
  compactReorderStyles,
} from '@/components/compact-reorder';
import { MediaPickerDialog } from '@/components/media-picker';
import { useStorage } from '@/components/media-storage';
import type { Media } from '@/components/content/fields';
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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

export type PrototypeLoveStoryItem = {
  id: string;
  dateLabel: string;
  title: string;
  story: string;
  photoMediaId: string | null;
  photoUrl: string | null;
};

type VariantKey = 'A' | 'B' | 'C';

const VARIANTS: { key: VariantKey; name: string }[] = [
  { key: 'A', name: 'Editorial Timeline' },
  { key: 'B', name: 'Storyboard List' },
  { key: 'C', name: 'Chapter Magazine Grid' },
];

const SAMPLE_MILESTONES: PrototypeLoveStoryItem[] = [
  {
    id: 'sample-1',
    dateLabel: 'May 2021',
    title: 'First Coffee in Kemang',
    story:
      'What was supposed to be a quick 30-minute catch-up turned into four hours of talking about architecture, travel playlists, and our favorite street food.',
    photoMediaId: null,
    photoUrl:
      'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'sample-2',
    dateLabel: 'December 2022',
    title: 'Rainy Road Trip to Bandung',
    story:
      'We got caught in a sudden downpour on the way up to Lembang, pulled over at a tiny warung for hot bandrek, and realized we never wanted to travel with anyone else.',
    photoMediaId: null,
    photoUrl: null,
  },
  {
    id: 'sample-3',
    dateLabel: 'August 2024',
    title: 'The Proposal at Sunset',
    story:
      'On a quiet cliffside overlooking the ocean in Uluwatu, with both of our families waiting back at the villa, he asked the easiest question of my life.',
    photoMediaId: null,
    photoUrl:
      'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'sample-4',
    dateLabel: 'October 2024',
    title: 'Engagement Dinner',
    story:
      'Both families met over long tables and warm candlelight in Menteng to celebrate the beginning of our next chapter together.',
    photoMediaId: null,
    photoUrl:
      'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'sample-5',
    dateLabel: 'February 2025',
    title: 'Pre-Wedding in Kyoto',
    story:
      'Waking up at 5 AM to walk through Arashiyama before the crowds arrived, laughing through the winter chill with warm matcha in hand.',
    photoMediaId: null,
    photoUrl:
      'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'sample-6',
    dateLabel: 'September 2025',
    title: 'Counting Down to Forever',
    story:
      'Everything is finally coming together, and we cannot wait to welcome our closest friends and family to celebrate with us.',
    photoMediaId: null,
    photoUrl: null,
  },
];

function isVariantKey(v: string | null): v is VariantKey {
  return v === 'A' || v === 'B' || v === 'C';
}

/* -------------------------------------------------------------------------- */
/*  Shared: Empty State                                                       */
/* -------------------------------------------------------------------------- */

function EmptyStoryState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="border-border bg-muted/20 flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-14 text-center">
      <div className="bg-muted text-muted-foreground mb-3 flex size-12 items-center justify-center rounded-full">
        <BookHeart className="size-5" />
      </div>
      <h2 className="text-foreground text-base font-medium">
        No milestones yet
      </h2>
      <p className="text-muted-foreground mt-1 max-w-sm text-sm">
        Share how you met, favorite memories, and the proposal to bring your
        invitation to life.
      </p>
      <Button className="mt-5" onClick={onAdd}>
        <Plus className="size-4" />
        Add first milestone
      </Button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Shared: Milestone Photo Picker (for Edit Sheet)                           */
/* -------------------------------------------------------------------------- */

function IntegratedMilestonePhoto({
  photoMediaId,
  photoUrl,
  media,
  onPick,
  onRemove,
}: {
  photoMediaId: string | null;
  photoUrl: string | null;
  media: Media;
  onPick: (mediaId: string, url: string | null) => void;
  onRemove: () => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <div className="space-y-2">
      <Label>Milestone photo (optional)</Label>
      <div className="border-border bg-muted/30 relative overflow-hidden rounded-xl border">
        {photoUrl ? (
          <div className="group relative aspect-16/10 w-full">
            <img
              src={photoUrl}
              alt="Milestone preview"
              className="size-full object-cover"
            />
            <div className="absolute inset-0 flex items-end justify-between bg-linear-to-t from-black/60 via-transparent to-transparent p-3">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setPickerOpen(true)}>
                <Camera className="size-3.5" />
                Change photo
              </Button>
              <Button
                type="button"
                size="icon-sm"
                variant="destructive"
                aria-label="Remove photo"
                onClick={onRemove}>
                <X className="size-3.5" />
              </Button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="text-muted-foreground hover:bg-muted/50 hover:text-foreground flex aspect-16/10 w-full flex-col items-center justify-center gap-2 transition-colors">
            <div className="bg-background ring-border flex size-10 items-center justify-center rounded-full shadow-xs ring-1">
              <ImagePlus className="size-4" />
            </div>
            <span className="text-sm font-medium">Choose or upload photo</span>
            <span className="text-muted-foreground text-xs">
              Landscape 4:3 or 16:10 works best
            </span>
          </button>
        )}
      </div>

      <MediaPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        title="Select milestone photo"
        weddingId={media.weddingId}
        category="love_story"
        exclude={photoMediaId ? [photoMediaId] : []}
        onConfirm={(selected) => {
          const picked = selected[0];
          if (picked) {
            const url = media.urls[picked.id] ?? picked.url ?? null;
            onPick(picked.id, url);
          }
          setPickerOpen(false);
        }}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Shared: Edit / Create Sheet                                               */
/* -------------------------------------------------------------------------- */

type MilestoneDraft = {
  dateLabel: string;
  title: string;
  story: string;
  photoMediaId: string | null;
  photoUrl: string | null;
};

function createMilestoneDraft(
  item: PrototypeLoveStoryItem | null,
): MilestoneDraft {
  if (!item) {
    return {
      dateLabel: '',
      title: '',
      story: '',
      photoMediaId: null,
      photoUrl: null,
    };
  }
  return {
    dateLabel: item.dateLabel,
    title: item.title,
    story: item.story,
    photoMediaId: item.photoMediaId,
    photoUrl: item.photoUrl,
  };
}

function MilestoneSheet({
  open,
  onOpenChange,
  item,
  media,
  onSave,
  onRequestDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: PrototypeLoveStoryItem | null;
  media: Media;
  onSave: (next: PrototypeLoveStoryItem) => void;
  onRequestDelete?: (item: PrototypeLoveStoryItem) => void;
}) {
  const isNew = !item;
  const [draft, setDraft] = useState<MilestoneDraft>(() =>
    createMilestoneDraft(item),
  );

  const canSave = draft.title.trim().length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    onSave({
      id: item?.id ?? crypto.randomUUID(),
      dateLabel: draft.dateLabel.trim() || 'Date TBD',
      title: draft.title.trim(),
      story: draft.story.trim(),
      photoMediaId: draft.photoMediaId,
      photoUrl: draft.photoUrl,
    });
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex size-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-border shrink-0 border-b px-6 py-5">
          <SheetTitle>{isNew ? 'Add milestone' : 'Edit milestone'}</SheetTitle>
          <SheetDescription>
            {isNew
              ? 'Add a moment to your love story timeline.'
              : 'Update the date, narrative, or photo for this milestone.'}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <IntegratedMilestonePhoto
              photoMediaId={draft.photoMediaId}
              photoUrl={draft.photoUrl}
              media={media}
              onPick={(photoMediaId, photoUrl) =>
                setDraft((prev) => ({ ...prev, photoMediaId, photoUrl }))
              }
              onRemove={() =>
                setDraft((prev) => ({
                  ...prev,
                  photoMediaId: null,
                  photoUrl: null,
                }))
              }
            />

            <div className="space-y-2">
              <Label htmlFor="ms-date">Date label</Label>
              <Input
                id="ms-date"
                value={draft.dateLabel}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, dateLabel: e.target.value }))
                }
                placeholder="e.g. May 2021"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="ms-title">Title</Label>
              <Input
                id="ms-title"
                value={draft.title}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="e.g. First Coffee"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="ms-story">Story</Label>
              <Textarea
                id="ms-story"
                rows={4}
                value={draft.story}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, story: e.target.value }))
                }
                placeholder="Share what made this moment special"
              />
            </div>
          </div>

          <SheetFooter className="border-border shrink-0 flex-row items-center justify-between border-t px-6 py-4">
            {item && onRequestDelete ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => {
                  onOpenChange(false);
                  onRequestDelete(item);
                }}>
                <Trash2 className="size-4" />
                Delete
              </Button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!canSave}>
                {isNew ? 'Add milestone' : 'Save changes'}
              </Button>
            </div>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

type VariantProps = {
  items: PrototypeLoveStoryItem[];
  onSetOrder: (ids: string[]) => void;
  onEdit: (item: PrototypeLoveStoryItem) => void;
  onDelete: (item: PrototypeLoveStoryItem) => void;
  onAdd: () => void;
};

function MilestoneReorderList({
  items,
  onSetOrder,
  label,
  listClassName,
  listPrefix,
  itemClassName,
  renderItem,
}: {
  items: PrototypeLoveStoryItem[];
  onSetOrder: (ids: string[]) => void;
  label: string;
  listClassName: string;
  listPrefix?: React.ReactNode;
  itemClassName: (isActive: boolean) => string;
  renderItem: (ctx: {
    item: PrototypeLoveStoryItem;
    index: number;
    total: number;
    isActive: boolean;
  }) => React.ReactNode;
}) {
  const lookup = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items],
  );
  const ids = useMemo(() => items.map((item) => item.id), [items]);
  const getLabel = useCallback(
    (id: string) => lookup.get(id)?.title ?? id,
    [lookup],
  );

  return (
    <CompactReorderRoot
      aria-label={label}
      value={ids}
      onValueChange={onSetOrder}
      getLabel={getLabel}>
      {({ order, active }) => (
        <ol aria-label={label} className={listClassName}>
          {listPrefix}
          {order.map((id, index) => {
            const item = lookup.get(id);
            if (!item) return null;
            const isActive = active === id;
            return (
              <CompactReorderItem
                key={id}
                value={id}
                data-landing={`Position ${index + 1} of ${order.length}`}
                className={itemClassName(isActive)}>
                {renderItem({ item, index, total: order.length, isActive })}
              </CompactReorderItem>
            );
          })}
        </ol>
      )}
    </CompactReorderRoot>
  );
}

/* -------------------------------------------------------------------------- */
/*  Variant A: Editorial Timeline (Flat Canvas Vertical Spine)                */
/* -------------------------------------------------------------------------- */

function VariantAEditorialTimeline({
  items,
  onSetOrder,
  onEdit,
  onDelete,
  onAdd,
}: VariantProps) {
  const helpId = useId();

  if (items.length === 0) {
    return <EmptyStoryState onAdd={onAdd} />;
  }

  return (
    <div className="space-y-3">
      <div className="border-border flex items-center justify-between border-b pb-2.5">
        <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
          Timeline · {items.length}{' '}
          {items.length === 1 ? 'milestone' : 'milestones'}
        </p>
        <CompactReorderHelp id={helpId} />
      </div>

      <MilestoneReorderList
        items={items}
        onSetOrder={onSetOrder}
        label="Love story milestones"
        listClassName="border-border relative space-y-0 border-b"
        listPrefix={
          <div
            aria-hidden="true"
            className="bg-primary/25 pointer-events-none absolute inset-y-5 left-5 w-0.5 -translate-x-1/2"
          />
        }
        itemClassName={(isActive) =>
          cn(compactReorderStyles.row, 'group relative', isActive && 'z-10')
        }
        renderItem={({ item, index, total, isActive }) => (
          <motion.div
            layout={isActive ? false : 'position'}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className={cn(
              compactReorderStyles.line,
              'flex gap-4 py-4 first:pt-2 last:pb-4',
              isActive && 'bg-background rounded-xl shadow-md',
            )}>
            {/* Timeline node */}
            <div className="relative z-10 flex shrink-0 flex-col items-center pt-1">
              <div className="bg-background ring-background rounded-full ring-4">
                <div className="border-primary/40 bg-primary/10 text-primary flex size-10 items-center justify-center rounded-full border-2 text-xs font-semibold shadow-xs">
                  {String(index + 1).padStart(2, '0')}
                </div>
              </div>
            </div>

            {/* Content row on flat canvas */}
            <div className="border-border/70 flex min-w-0 flex-1 flex-col gap-3 border-b pb-5 group-last:border-b-0 group-last:pb-0 sm:flex-row sm:items-start sm:gap-5">
              {/* Photo or subtle placeholder */}
              {item.photoUrl ? (
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  className="border-border bg-muted relative aspect-4/3 w-full shrink-0 overflow-hidden rounded-lg border sm:w-44">
                  <img
                    src={item.photoUrl}
                    alt={item.title}
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  className="border-border/80 bg-muted/20 text-muted-foreground hover:border-border hover:bg-muted/40 flex aspect-4/3 w-full shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-xs transition-colors sm:w-44">
                  <ImagePlus className="size-4 opacity-60" />
                  <span>Add photo</span>
                </button>
              )}

              {/* Narrative */}
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="default" className="gap-1 font-normal">
                    <Calendar className="size-3" />
                    {item.dateLabel}
                  </Badge>
                </div>
                <div className="space-y-1 pl-1">
                  <h3 className="text-foreground text-base font-semibold tracking-tight">
                    {item.title}
                  </h3>
                  <p className="text-muted-foreground text-sm/relaxed">
                    {item.story}
                  </p>
                </div>
              </div>

              {/* Controls */}
              <div className="flex shrink-0 items-center gap-1 self-start">
                <CompactReorderHandle
                  value={item.id}
                  name={item.title}
                  describedBy={helpId}
                />
                <CompactReorderArrows
                  value={item.id}
                  name={item.title}
                  index={index}
                  total={total}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Edit ${item.title}`}
                  onClick={() => onEdit(item)}>
                  <Pencil className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground hover:text-destructive"
                  aria-label={`Delete ${item.title}`}
                  onClick={() => onDelete(item)}>
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Variant B: Storyboard List (Single Flat `divide-y` Card)                  */
/* -------------------------------------------------------------------------- */

function VariantBStoryboardList({
  items,
  onSetOrder,
  onEdit,
  onDelete,
  onAdd,
}: VariantProps) {
  const helpId = useId();

  if (items.length === 0) {
    return <EmptyStoryState onAdd={onAdd} />;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">
          {items.length} {items.length === 1 ? 'milestone' : 'milestones'} in
          display order
        </p>
        <CompactReorderHelp id={helpId} />
      </div>

      {/* Single flat card layer, divide-y rows, zero nested cards */}
      <div className="border-border bg-card overflow-hidden rounded-xl border">
        <MilestoneReorderList
          items={items}
          onSetOrder={onSetOrder}
          label="Love story milestones"
          listClassName="divide-border divide-y"
          itemClassName={() =>
            cn(
              compactReorderStyles.row,
              'bg-card hover:bg-muted/30 transition-colors',
            )
          }
          renderItem={({ item, index, total, isActive }) => (
            <motion.div
              layout={isActive ? false : 'position'}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className={cn(
                compactReorderStyles.line,
                'flex items-center gap-3.5 px-4 py-3.5',
                isActive && 'bg-background shadow-md',
              )}>
              <CompactReorderHandle
                value={item.id}
                name={item.title}
                describedBy={helpId}
              />

              {/* Compact square thumbnail */}
              <button
                type="button"
                onClick={() => onEdit(item)}
                className="border-border bg-muted/40 relative size-14 shrink-0 overflow-hidden rounded-lg border">
                {item.photoUrl ? (
                  <img
                    src={item.photoUrl}
                    alt={item.title}
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="text-muted-foreground/60 flex size-full items-center justify-center">
                    <Heart className="size-4" />
                  </div>
                )}
              </button>

              {/* Scannable text block */}
              <button
                type="button"
                onClick={() => onEdit(item)}
                className="min-w-0 flex-1 text-left">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground text-xs font-medium">
                    {item.dateLabel}
                  </span>
                  {!item.photoUrl && (
                    <span className="text-muted-foreground/70 text-xs">
                      · No photo
                    </span>
                  )}
                </div>
                <p className="text-foreground truncate text-sm font-medium">
                  {item.title}
                </p>
                <p className="text-muted-foreground line-clamp-1 text-xs">
                  {item.story}
                </p>
              </button>

              {/* Reorder arrows + overflow menu */}
              <div className="flex shrink-0 items-center gap-1">
                <CompactReorderArrows
                  value={item.id}
                  name={item.title}
                  index={index}
                  total={total}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onEdit(item)}>
                  Edit
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`More actions for ${item.title}`}
                      />
                    }>
                    <MoreHorizontal className="size-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => onEdit(item)}>
                      <Pencil className="size-4" />
                      Edit milestone
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() => onDelete(item)}>
                      <Trash2 className="size-4" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </motion.div>
          )}
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Variant C: Chapter Magazine Grid (Flat Canvas 2-Column Editorial Spread)  */
/* -------------------------------------------------------------------------- */

function VariantCChapterMagazineGrid({
  items,
  onSetOrder,
  onEdit,
  onDelete,
  onAdd,
}: VariantProps) {
  const helpId = useId();

  if (items.length === 0) {
    return <EmptyStoryState onAdd={onAdd} />;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">
          {items.length} {items.length === 1 ? 'chapter' : 'chapters'} · Drag or
          use arrows to reorder
        </p>
        <CompactReorderHelp id={helpId} />
      </div>

      {/* Flat canvas: standalone 1-layer editorial cards, no outer wrapper card */}
      <MilestoneReorderList
        items={items}
        onSetOrder={onSetOrder}
        label="Love story chapters"
        listClassName="grid grid-cols-1 gap-4 md:grid-cols-2"
        itemClassName={(isActive) =>
          cn(compactReorderStyles.row, isActive && 'z-10')
        }
        renderItem={({ item, index, total, isActive }) => (
          <motion.article
            layout={isActive ? false : 'position'}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className={cn(
              'group border-border bg-card flex h-full flex-col overflow-hidden rounded-xl border',
              isActive && 'ring-primary/30 shadow-lg ring-1',
            )}>
            {/* 16:10 Photo Header or Typographic Cover */}
            <button
              type="button"
              onClick={() => onEdit(item)}
              className="bg-muted/40 relative aspect-16/10 w-full overflow-hidden text-left">
              {item.photoUrl ? (
                <img
                  src={item.photoUrl}
                  alt={item.title}
                  className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="bg-muted/30 text-muted-foreground flex size-full flex-col items-center justify-center gap-1.5 p-6 text-center">
                  <ImagePlus className="size-5 opacity-60" />
                  <span className="text-xs font-medium">Add chapter photo</span>
                </div>
              )}
              <div className="absolute top-3 left-3 flex items-center gap-1.5">
                <span className="bg-background/90 text-foreground rounded-full px-2.5 py-0.5 text-xs font-medium shadow-2xs backdrop-blur-xs">
                  {String(index + 1).padStart(2, '0')} · {item.dateLabel}
                </span>
              </div>
            </button>

            {/* Story body */}
            <div className="flex flex-1 flex-col gap-1.5 p-4">
              <h3 className="text-foreground text-base font-semibold tracking-tight">
                {item.title}
              </h3>
              <p className="text-muted-foreground line-clamp-3 text-sm/relaxed">
                {item.story}
              </p>
            </div>

            {/* Quiet footer bar */}
            <div className="border-border/70 bg-muted/20 flex items-center justify-between border-t px-3 py-2">
              <div className="flex items-center gap-1">
                <CompactReorderHandle
                  value={item.id}
                  name={item.title}
                  describedBy={helpId}
                />
                <CompactReorderArrows
                  value={item.id}
                  name={item.title}
                  index={index}
                  total={total}
                />
              </div>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onEdit(item)}>
                  <Pencil className="size-3.5" />
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground hover:text-destructive"
                  aria-label={`Delete ${item.title}`}
                  onClick={() => onDelete(item)}>
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </div>
          </motion.article>
        )}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Floating Prototype Switcher                                               */
/* -------------------------------------------------------------------------- */

function PrototypeSwitcher({
  current,
  onSelect,
  isEmpty,
  onToggleEmpty,
}: {
  current: VariantKey;
  onSelect: (next: VariantKey) => void;
  isEmpty: boolean;
  onToggleEmpty: () => void;
}) {
  const idx = VARIANTS.findIndex((v) => v.key === current);
  const currentMeta = VARIANTS[idx] ?? VARIANTS[0];

  const goPrev = useCallback(() => {
    const nextIdx = (idx - 1 + VARIANTS.length) % VARIANTS.length;
    onSelect(VARIANTS[nextIdx].key);
  }, [idx, onSelect]);

  const goNext = useCallback(() => {
    const nextIdx = (idx + 1) % VARIANTS.length;
    onSelect(VARIANTS[nextIdx].key);
  }, [idx, onSelect]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goPrev, goNext]);

  if (process.env.NODE_ENV === 'production') {
    return null;
  }

  return (
    <div className="border-foreground/15 bg-foreground text-background fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-full border px-2 py-1.5 shadow-xl">
      <button
        type="button"
        onClick={goPrev}
        aria-label="Previous variant"
        className="hover:bg-background/15 flex size-7 items-center justify-center rounded-full transition-colors">
        <ChevronLeft className="size-4" />
      </button>
      <div className="flex items-center gap-2 px-2 text-xs font-medium whitespace-nowrap">
        <span className="bg-background/20 rounded-sm px-1.5 py-0.5 font-mono text-xs">
          {currentMeta.key}
        </span>
        <span>{currentMeta.name}</span>
      </div>
      <button
        type="button"
        onClick={goNext}
        aria-label="Next variant"
        className="hover:bg-background/15 flex size-7 items-center justify-center rounded-full transition-colors">
        <ChevronRight className="size-4" />
      </button>

      <div className="bg-background/20 mx-1 h-4 w-px" />

      <button
        type="button"
        onClick={onToggleEmpty}
        className="bg-background/15 hover:bg-background/25 flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-colors">
        <Sparkles className="size-3" />
        {isEmpty ? 'Load sample' : 'Preview empty'}
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Root Prototype Component                                                  */
/* -------------------------------------------------------------------------- */

const VARIANT_COMPONENTS = {
  A: VariantAEditorialTimeline,
  B: VariantBStoryboardList,
  C: VariantCChapterMagazineGrid,
} as const;

export function LoveStoryPrototype({
  initialItems,
  media,
}: {
  initialItems: PrototypeLoveStoryItem[];
  media: Media;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const storage = useStorage();

  const rawVariant = searchParams.get('variant');
  const variant: VariantKey = isVariantKey(rawVariant) ? rawVariant : 'A';
  const ActiveVariant = VARIANT_COMPONENTS[variant];

  const seeded = initialItems.length > 0 ? initialItems : SAMPLE_MILESTONES;
  const [items, setItems] = useState<PrototypeLoveStoryItem[]>(seeded);
  const [backupItems, setBackupItems] =
    useState<PrototypeLoveStoryItem[]>(seeded);

  // Header & Display Settings state (in-memory)
  const [enabled, setEnabled] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sectionTitle, setSectionTitle] = useState('Our Love Story');

  // Edit Sheet & Delete Dialog state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PrototypeLoveStoryItem | null>(
    null,
  );
  const [deletingItem, setDeletingItem] =
    useState<PrototypeLoveStoryItem | null>(null);

  const setVariant = useCallback(
    (next: VariantKey) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('variant', next);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const handleSetOrder = useCallback((ids: string[]) => {
    setItems((prev) => {
      const map = new Map(prev.map((item) => [item.id, item]));
      return ids
        .map((id) => map.get(id))
        .filter((item): item is PrototypeLoveStoryItem => Boolean(item));
    });
  }, []);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setSheetOpen(true);
  };

  const handleOpenEdit = (item: PrototypeLoveStoryItem) => {
    setEditingItem(item);
    setSheetOpen(true);
  };

  const handleSave = (saved: PrototypeLoveStoryItem) => {
    const resolvedUrl =
      saved.photoUrl ??
      (saved.photoMediaId
        ? (media.urls[saved.photoMediaId] ??
          storage.images.find((img) => img.id === saved.photoMediaId)?.url ??
          null)
        : null);
    const nextItem = { ...saved, photoUrl: resolvedUrl };

    setItems((prev) => {
      const exists = prev.some((i) => i.id === nextItem.id);
      if (exists) {
        return prev.map((i) => (i.id === nextItem.id ? nextItem : i));
      }
      return [...prev, nextItem];
    });
  };

  const handleConfirmDelete = () => {
    if (!deletingItem) return;
    setItems((prev) => prev.filter((i) => i.id !== deletingItem.id));
    setDeletingItem(null);
  };

  const handleToggleEmpty = () => {
    if (items.length > 0) {
      setBackupItems(items);
      setItems([]);
    } else {
      setItems(backupItems.length > 0 ? backupItems : SAMPLE_MILESTONES);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <section className="flex min-w-0 flex-col gap-5 pb-20">
        {/* Canonical FeatureHeader (#151 + #162): CTA -> SlidersHorizontal -> Switch */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <h1 className="text-foreground text-2xl font-semibold tracking-tight">
              Love Story
            </h1>
            <p className="text-muted-foreground text-sm">
              Share milestones from your story with dates and photos.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button onClick={handleOpenAdd}>
              <Plus className="size-4" />
              Add milestone
            </Button>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Display settings"
                    onClick={() => setSettingsOpen(true)}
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
                      checked={enabled}
                      onCheckedChange={setEnabled}
                      aria-label={
                        enabled
                          ? 'Hide Love Story on invitation'
                          : 'Show Love Story on invitation'
                      }
                    />
                  </div>
                }
              />
              <TooltipContent>
                {enabled ? 'Visible on invitation' : 'Hidden on invitation'}
              </TooltipContent>
            </Tooltip>
          </div>
        </header>

        {/* FeatureStatusBanner when disabled (#151) */}
        {!enabled && (
          <div className="border-border bg-muted/40 text-muted-foreground flex items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3 text-sm">
            <div className="flex items-center gap-2.5">
              <EyeOff className="size-4 shrink-0" />
              <span>
                Love Story is hidden from your live wedding invitation.
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEnabled(true)}>
              Enable
            </Button>
          </div>
        )}

        {/* Active Variant */}
        <ActiveVariant
          items={items}
          onSetOrder={handleSetOrder}
          onEdit={handleOpenEdit}
          onDelete={setDeletingItem}
          onAdd={handleOpenAdd}
        />

        {/* Edit / Add Milestone Sheet */}
        <MilestoneSheet
          key={editingItem?.id ?? (sheetOpen ? 'new' : 'closed')}
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          item={editingItem}
          media={media}
          onSave={handleSave}
          onRequestDelete={setDeletingItem}
        />

        {/* Display Settings Drawer (matches prototype/entourage-layout) */}
        <Sheet open={settingsOpen} onOpenChange={setSettingsOpen}>
          <SheetContent className="sm:max-w-md">
            <SheetHeader>
              <SheetTitle>Love Story display settings</SheetTitle>
              <SheetDescription>
                Customize the section heading and presentation on your live
                invitation.
              </SheetDescription>
            </SheetHeader>
            <div className="flex flex-col gap-5 px-6 py-2">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label htmlFor="ls-visible">Show on invitation</Label>
                  <p className="text-muted-foreground text-xs">
                    Hide this section from your live invitation without deleting
                    your milestones.
                  </p>
                </div>
                <Switch
                  id="ls-visible"
                  checked={enabled}
                  onCheckedChange={setEnabled}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="ls-heading">Custom section title</Label>
                <Input
                  id="ls-heading"
                  placeholder="Our Love Story"
                  value={sectionTitle}
                  onChange={(e) => setSectionTitle(e.target.value)}
                />
              </div>
            </div>
          </SheetContent>
        </Sheet>

        {/* Delete Confirmation Dialog */}
        <AlertDialog
          open={!!deletingItem}
          onOpenChange={(open) => {
            if (!open) setDeletingItem(null);
          }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete milestone?</AlertDialogTitle>
              <AlertDialogDescription>
                &ldquo;{deletingItem?.title}&rdquo; will be removed from your
                love story. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={handleConfirmDelete}>
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Floating Prototype Switcher */}
        <PrototypeSwitcher
          current={variant}
          onSelect={setVariant}
          isEmpty={items.length === 0}
          onToggleEmpty={handleToggleEmpty}
        />
      </section>
    </MotionConfig>
  );
}
