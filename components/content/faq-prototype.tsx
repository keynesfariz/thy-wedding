'use client';
// fallow-ignore-next-line added-suppression
/* eslint-disable no-restricted-syntax */

/**
 * PROTOTYPE (throwaway) — Issue #165: FAQ Page Layout Redesign
 *
 * Three radically different variants of the FAQ page, switchable via `?variant=A|B|C`,
 * on the existing `/dashboard/weddings/[weddingId]/faqs` route:
 *   - A: Editorial Ledger (flat canvas `border-y divide-y`, index + Q&A preview + metadata pills + drag/arrows)
 *   - B: Grouped Topic Index (flat canvas grouped by Category with section headers + compact Q&A rows)
 *   - C: Split Q&A Reader (ultra-scannable draggable question list + sticky full-answer preview inspector)
 *
 * All mutations are in-memory only.
 */

import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { MotionConfig, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Globe,
  GripVertical,
  HelpCircle,
  Lock,
  Pencil,
  Plus,
  Redo2,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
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
import type { FaqItem, FaqOccasion } from '@/components/content/faqs';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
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

type VariantKey = 'A' | 'B' | 'C';

const VARIANTS: { key: VariantKey; name: string }[] = [
  { key: 'A', name: 'Editorial Ledger' },
  { key: 'B', name: 'Grouped Topic Index' },
  { key: 'C', name: 'Split Q&A Reader' },
];

const SAMPLE_OCCASIONS: FaqOccasion[] = [
  { id: 'occ-ceremony', title: 'Holy Matrimony', visibility: 'public' },
  { id: 'occ-dinner', title: 'Intimate Dinner', visibility: 'invite_only' },
  { id: 'occ-reception', title: 'Evening Reception', visibility: 'public' },
];

const SAMPLE_FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    question: 'What is the dress code for the wedding?',
    answer:
      'Formal garden attire. We encourage pastel or earth-toned outfits, breathable fabrics, and block heels or dress flats since the ceremony takes place on the lawn.',
    category: 'Dress code',
    occasion_id: null,
    sort_order: 0,
  },
  {
    id: 'faq-2',
    question: 'Is parking available at the venue?',
    answer:
      'Complimentary valet parking is available at the main lobby entrance. If you are taking a ride-share, please use the South Pavilion drop-off point.',
    category: 'Travel & Parking',
    occasion_id: null,
    sort_order: 1,
  },
  {
    id: 'faq-3',
    question: 'Can I bring a plus-one or children?',
    answer:
      'Due to venue capacity, we can only accommodate guests named on your invitation. Your RSVP card will show the exact number of seats reserved for your party.',
    category: 'RSVP & Guests',
    occasion_id: null,
    sort_order: 2,
  },
  {
    id: 'faq-4',
    question: 'What time should I arrive for the Intimate Dinner?',
    answer:
      'Doors open at 18:00 for welcome drinks on the terrace. Seated dinner begins promptly at 18:45 — please let us know in your RSVP if you have any dietary restrictions.',
    category: 'Schedule',
    occasion_id: 'occ-dinner',
    sort_order: 3,
  },
  {
    id: 'faq-5',
    question: 'Will the ceremony be indoors or outdoors?',
    answer:
      'The Holy Matrimony is planned for the open-air courtyard, with an adjacent glass conservatory ready as our rain backup.',
    category: 'Travel & Parking',
    occasion_id: 'occ-ceremony',
    sort_order: 4,
  },
];

type AudienceMeta = {
  label: string;
  shortLabel: string;
  variant: 'default' | 'secondary' | 'outline';
  isInviteOnly: boolean;
  helperText: string;
};

function getAudienceMeta(
  occasionId: string | null,
  occasionMap: Map<string, FaqOccasion>,
): AudienceMeta {
  if (!occasionId) {
    return {
      label: 'All guests',
      shortLabel: 'All guests',
      variant: 'secondary',
      isInviteOnly: false,
      helperText: 'Visible to everyone who can open the invitation.',
    };
  }
  const occ = occasionMap.get(occasionId);
  if (!occ) {
    return {
      label: 'All guests',
      shortLabel: 'All guests',
      variant: 'secondary',
      isInviteOnly: false,
      helperText: 'Visible to everyone who can open the invitation.',
    };
  }
  if (occ.visibility === 'invite_only') {
    return {
      label: `${occ.title} · Invite-only`,
      shortLabel: occ.title,
      variant: 'default',
      isInviteOnly: true,
      helperText: `Visible only to Guests invited to ${occ.title}. Never shown in the public shell.`,
    };
  }
  return {
    label: `${occ.title} · Public`,
    shortLabel: occ.title,
    variant: 'outline',
    isInviteOnly: false,
    helperText: `Visible to all Guests because ${occ.title} is a public Event.`,
  };
}

function FaqRowActions({
  item,
  onEdit,
  onDelete,
}: {
  item: FaqItem;
  onEdit: (item: FaqItem) => void;
  onDelete: (item: FaqItem) => void;
}) {
  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Edit ${item.question}`}
              onClick={() => onEdit(item)}
            />
          }>
          <Pencil className="size-3.5" />
        </TooltipTrigger>
        <TooltipContent>Edit</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Delete ${item.question}`}
              onClick={() => onDelete(item)}
            />
          }>
          <Trash2 className="size-3.5" />
        </TooltipTrigger>
        <TooltipContent>Delete</TooltipContent>
      </Tooltip>
    </>
  );
}

function AudienceBadge({
  audience,
  compact = false,
}: {
  audience: AudienceMeta;
  compact?: boolean;
}) {
  return (
    <Badge variant={audience.variant} className="gap-1 font-normal">
      {audience.isInviteOnly ? (
        <Lock className="size-3" aria-hidden="true" />
      ) : (
        <Globe className="size-3" aria-hidden="true" />
      )}
      <span>{compact ? audience.shortLabel : audience.label}</span>
    </Badge>
  );
}

// ---------------------------------------------------------------------------
// Shared Chrome: Header, Hidden Banner, Empty State, Display Settings, Sheet
// ---------------------------------------------------------------------------

function PrototypeHeader({
  visible,
  onToggleVisible,
  onOpenSettings,
  onAdd,
  count,
}: {
  visible: boolean;
  onToggleVisible: (next: boolean) => void;
  onOpenSettings: () => void;
  onAdd: () => void;
  count: number;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight">FAQ</h1>
          {count > 0 && (
            <span className="text-muted-foreground text-sm tabular-nums">
              {count}
            </span>
          )}
        </div>
        <p className="text-muted-foreground text-sm">
          Answer common guest questions for everyone or for specific events.
        </p>
      </div>

      <div className="flex items-center gap-2">
        <Button type="button" size="sm" onClick={onAdd}>
          <Plus className="size-4" aria-hidden="true" />
          Add question
        </Button>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="FAQ display settings"
                onClick={onOpenSettings}
              />
            }>
            <SlidersHorizontal className="size-4" aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent>Display settings</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger render={<div className="flex items-center pl-1" />}>
            <Switch
              aria-label={
                visible ? 'Hide FAQ from invitation' : 'Show FAQ on invitation'
              }
              checked={visible}
              onCheckedChange={onToggleVisible}
            />
          </TooltipTrigger>
          <TooltipContent>
            {visible ? 'Shown on invitation' : 'Hidden from invitation'}
          </TooltipContent>
        </Tooltip>
      </div>
    </header>
  );
}

function HiddenStatusBanner({ onShow }: { onShow: () => void }) {
  return (
    <div
      role="status"
      className="bg-muted/40 border-border flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-3 text-sm">
      <div className="flex items-center gap-2.5">
        <EyeOff className="text-muted-foreground size-4 shrink-0" />
        <p className="text-muted-foreground">
          <span className="text-foreground font-medium">FAQ is hidden</span> —
          guests won&apos;t see this section on your invitation until you turn
          it back on.
        </p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onShow}>
        Show on invitation
      </Button>
    </div>
  );
}

function FaqEmptyState({
  onAdd,
  onLoadSample,
}: {
  onAdd: () => void;
  onLoadSample: () => void;
}) {
  return (
    <div className="border-border flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-14 text-center">
      <div className="bg-muted mb-3 flex size-11 items-center justify-center rounded-full">
        <HelpCircle className="text-muted-foreground size-5" />
      </div>
      <h2 className="text-base font-medium">No questions yet</h2>
      <p className="text-muted-foreground mt-1 max-w-sm text-sm">
        Share dress code, parking, travel tips, or event-specific details so
        guests don&apos;t have to text you the night before.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <Button type="button" size="sm" onClick={onAdd}>
          <Plus className="size-4" aria-hidden="true" />
          Add first question
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onLoadSample}>
          <Sparkles className="size-4" aria-hidden="true" />
          Load sample FAQs
        </Button>
      </div>
    </div>
  );
}

function DisplaySettingsSheet({
  open,
  onOpenChange,
  visible,
  onToggleVisible,
  heading,
  onChangeHeading,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  visible: boolean;
  onToggleVisible: (next: boolean) => void;
  heading: string;
  onChangeHeading: (value: string) => void;
}) {
  const headingId = useId();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full p-0 sm:max-w-md">
        <SheetHeader className="border-b px-6 py-4">
          <SheetTitle>FAQ display settings</SheetTitle>
          <SheetDescription>
            Control how the FAQ section appears on your wedding invitation.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <Label className="text-sm font-medium">Show on invitation</Label>
              <p className="text-muted-foreground text-xs">
                When off, guests cannot see the FAQ section or its navigation
                link.
              </p>
            </div>
            <Switch checked={visible} onCheckedChange={onToggleVisible} />
          </div>

          <div className="space-y-2">
            <Label htmlFor={headingId}>Custom section title</Label>
            <Input
              id={headingId}
              placeholder="Frequently Asked Questions"
              value={heading}
              onChange={(e) => onChangeHeading(e.target.value)}
            />
            <p className="text-muted-foreground text-xs">
              Leave blank to use the default &ldquo;FAQ&rdquo; heading.
            </p>
          </div>
        </div>
        <SheetFooter className="border-t px-6 py-4">
          <Button type="button" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

type FaqDraft = {
  id?: string;
  question: string;
  answer: string;
  category: string;
  occasion_id: string | null;
};

function FaqEditorSheet({
  draft,
  occasions,
  occasionMap,
  existingCategories,
  onSave,
  onClose,
}: {
  draft: FaqDraft | null;
  occasions: FaqOccasion[];
  occasionMap: Map<string, FaqOccasion>;
  existingCategories: string[];
  onSave: (draft: FaqDraft) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<FaqDraft>(
    draft ?? { question: '', answer: '', category: '', occasion_id: null },
  );
  const [error, setError] = useState<string | null>(null);
  const qId = useId();
  const aId = useId();
  const cId = useId();
  const oId = useId();

  const audience = getAudienceMeta(form.occasion_id, occasionMap);
  const isEditing = Boolean(form.id);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.question.trim() || !form.answer.trim()) {
      setError('Both question and answer are required.');
      return;
    }
    onSave({
      ...form,
      question: form.question.trim(),
      answer: form.answer.trim(),
      category: form.category.trim(),
    });
  }

  return (
    <Sheet open={draft !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="flex max-h-dvh w-full flex-col overflow-hidden p-0 sm:max-w-lg">
        <SheetHeader className="border-b px-6 py-4">
          <SheetTitle>
            {isEditing ? 'Edit question' : 'Add question'}
          </SheetTitle>
          <SheetDescription>
            Fields marked with * are required. Audience controls which guests
            can read this answer.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
            {error && (
              <p className="text-destructive bg-destructive/10 rounded-md px-3 py-2 text-sm">
                {error}
              </p>
            )}

            <div className="space-y-2">
              <Label htmlFor={qId}>
                Question <span className="text-destructive">*</span>
              </Label>
              <Input
                id={qId}
                placeholder="e.g. What is the dress code?"
                value={form.question}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, question: e.target.value }))
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor={aId}>
                Answer <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id={aId}
                rows={5}
                placeholder="Write a clear, helpful answer for your guests…"
                value={form.answer}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, answer: e.target.value }))
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor={cId}>Category</Label>
              <Input
                id={cId}
                placeholder="e.g. Dress code, Travel & Parking, Schedule"
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, category: e.target.value }))
                }
              />
              {existingCategories.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {existingCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, category: cat }))
                      }
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 text-xs transition-colors',
                        form.category === cat
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-muted/50 text-muted-foreground hover:text-foreground border-transparent',
                      )}>
                      {cat}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor={oId}>Audience</Label>
              <NativeSelect
                id={oId}
                className="w-full"
                value={form.occasion_id ?? ''}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    occasion_id: e.target.value || null,
                  }))
                }>
                <NativeSelectOption value="">All guests</NativeSelectOption>
                {occasions.map((occ) => (
                  <NativeSelectOption key={occ.id} value={occ.id}>
                    {occ.title}
                    {occ.visibility === 'invite_only'
                      ? ' · Invite-only'
                      : ' · Public'}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <p className="text-muted-foreground text-xs">
                {audience.helperText}
              </p>
            </div>
          </div>

          <SheetFooter className="flex-row justify-end gap-2 border-t px-6 py-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">
              {isEditing ? 'Save changes' : 'Add question'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Variant A: Editorial Ledger
// ---------------------------------------------------------------------------

function VariantAEditorialLedger({
  items,
  occasionMap,
  onReorder,
  onEdit,
  onDelete,
}: {
  items: FaqItem[];
  occasionMap: Map<string, FaqOccasion>;
  onReorder: (nextIds: string[]) => void;
  onEdit: (item: FaqItem) => void;
  onDelete: (item: FaqItem) => void;
}) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const helpId = useId();
  const itemIds = useMemo(() => items.map((i) => i.id), [items]);
  const itemById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  const categories = useMemo(
    () =>
      Array.from(
        new Set(items.map((i) => i.category).filter(Boolean) as string[]),
      ),
    [items],
  );

  const isFiltered = query.trim().length > 0 || categoryFilter !== 'all';

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (
        categoryFilter !== 'all' &&
        (item.category ?? '') !== categoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        (item.category ?? '').toLowerCase().includes(q)
      );
    });
  }, [items, query, categoryFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-56 flex-1 sm:max-w-xs">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter questions…"
            className="h-8 px-8 text-sm"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery('')}
              className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2">
              <X className="size-3.5" />
            </button>
          )}
        </div>

        {categories.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={cn(
                'rounded-full px-2.5 py-1 text-xs font-medium transition-colors',
                categoryFilter === 'all'
                  ? 'bg-foreground text-background'
                  : 'bg-muted/60 text-muted-foreground hover:text-foreground',
              )}>
              All ({items.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={cn(
                  'rounded-full px-2.5 py-1 text-xs font-medium transition-colors',
                  categoryFilter === cat
                    ? 'bg-foreground text-background'
                    : 'bg-muted/60 text-muted-foreground hover:text-foreground',
                )}>
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {visibleItems.length === 0 ? (
        <div className="border-border rounded-lg border border-dashed py-10 text-center text-sm">
          <p className="text-muted-foreground">
            No questions match your filter.
          </p>
          <Button
            type="button"
            variant="link"
            size="sm"
            onClick={() => {
              setQuery('');
              setCategoryFilter('all');
            }}>
            Reset filters
          </Button>
        </div>
      ) : isFiltered ? (
        <div className="space-y-2">
          <p className="text-muted-foreground text-xs">
            Clear filters to reorder questions.
          </p>
          <div className="border-border divide-border divide-y border-y">
            {visibleItems.map((item) => {
              const audience = getAudienceMeta(item.occasion_id, occasionMap);
              return (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-4 py-4">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-sm/snug font-medium">{item.question}</p>
                    <p className="text-muted-foreground line-clamp-2 text-xs/relaxed">
                      {item.answer}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {item.category && (
                        <Badge variant="outline" className="font-normal">
                          {item.category}
                        </Badge>
                      )}
                      <AudienceBadge audience={audience} />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <FaqRowActions
                      item={item}
                      onEdit={onEdit}
                      onDelete={onDelete}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <CompactReorderRoot
          value={itemIds}
          onValueChange={onReorder}
          getLabel={(key) => itemById.get(key)?.question ?? key}>
          <CompactReorderHelp id={helpId} />
          <ul className="border-border divide-border divide-y border-y">
            {items.map((item, index) => {
              const audience = getAudienceMeta(item.occasion_id, occasionMap);
              return (
                <CompactReorderItem
                  key={item.id}
                  value={item.id}
                  className={cn(
                    'bg-background flex items-start gap-3 py-4 transition-colors',
                    compactReorderStyles.row,
                  )}>
                  <motion.div
                    layout="position"
                    className="flex w-full items-start gap-3">
                    <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                      <CompactReorderHandle
                        value={item.id}
                        name={item.question}
                        describedBy={helpId}
                      />
                      <span className="text-muted-foreground w-5 text-xs font-medium tabular-nums">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="text-sm/snug font-medium">
                        {item.question}
                      </p>
                      <p className="text-muted-foreground line-clamp-2 text-xs/relaxed">
                        {item.answer}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {item.category && (
                          <Badge variant="outline" className="font-normal">
                            {item.category}
                          </Badge>
                        )}
                        <AudienceBadge audience={audience} />
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <CompactReorderArrows
                        value={item.id}
                        name={item.question}
                        index={index}
                        total={items.length}
                      />
                      <FaqRowActions
                        item={item}
                        onEdit={onEdit}
                        onDelete={onDelete}
                      />
                    </div>
                  </motion.div>
                </CompactReorderItem>
              );
            })}
          </ul>
        </CompactReorderRoot>
      )}
    </div>
  );
}

function VariantBTopicRow({
  item,
  groupName,
  groupCategory,
  globalIndex,
  total,
  audience,
  isFiltered,
  draggingId,
  overRow,
  onStartDrag,
  onClearDrag,
  onHoverRow,
  onDropItem,
  onMoveItem,
  onEdit,
  onDelete,
}: {
  item: FaqItem;
  groupName: string;
  groupCategory: string | null;
  globalIndex: number;
  total: number;
  audience: AudienceMeta;
  isFiltered: boolean;
  draggingId: string | null;
  overRow: { id: string; position: 'before' | 'after' } | null;
  onStartDrag: (id: string) => void;
  onClearDrag: () => void;
  onHoverRow: (group: string, id: string, position: 'before' | 'after') => void;
  onDropItem: (
    draggedId: string,
    targetCategory: string | null,
    targetItemId: string | null,
    position: 'before' | 'after',
  ) => void;
  onMoveItem: (id: string, direction: 'up' | 'down') => void;
  onEdit: (item: FaqItem) => void;
  onDelete: (item: FaqItem) => void;
}) {
  const isDragging = draggingId === item.id;
  const dropPosition =
    !isDragging && overRow?.id === item.id ? overRow.position : null;

  return (
    <div
      draggable={!isFiltered}
      onDragStart={(e) => {
        if (isFiltered) return;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', item.id);
        onStartDrag(item.id);
      }}
      onDragEnd={onClearDrag}
      onDragOver={(e) => {
        if (isFiltered || !draggingId || draggingId === item.id) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = e.currentTarget.getBoundingClientRect();
        const position =
          e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
        onHoverRow(groupName, item.id, position);
      }}
      onDrop={(e) => {
        if (isFiltered || !draggingId) return;
        e.preventDefault();
        e.stopPropagation();
        onDropItem(draggingId, groupCategory, item.id, dropPosition ?? 'after');
        onClearDrag();
      }}
      className={cn(
        'group relative flex items-start justify-between gap-3 py-3.5 transition-opacity',
        isDragging && 'opacity-40',
        dropPosition === 'before' &&
          'before:bg-primary before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:content-[""]',
        dropPosition === 'after' &&
          'after:bg-primary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:content-[""]',
      )}>
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        {!isFiltered && (
          <span
            aria-hidden="true"
            className="text-muted-foreground/60 hover:text-foreground mt-0.5 shrink-0 cursor-grab active:cursor-grabbing">
            <GripVertical className="size-4" />
          </span>
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm/snug font-medium">{item.question}</p>
            <AudienceBadge audience={audience} compact />
          </div>
          <p className="text-muted-foreground line-clamp-2 text-xs/relaxed">
            {item.answer}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        {!isFiltered && (
          <>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={globalIndex <= 0}
                    aria-label={`Move ${item.question} up`}
                    onClick={() => onMoveItem(item.id, 'up')}
                  />
                }>
                <ArrowUp className="size-3.5" />
              </TooltipTrigger>
              <TooltipContent>Move up</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={globalIndex >= total - 1}
                    aria-label={`Move ${item.question} down`}
                    onClick={() => onMoveItem(item.id, 'down')}
                  />
                }>
                <ArrowDown className="size-3.5" />
              </TooltipTrigger>
              <TooltipContent>Move down</TooltipContent>
            </Tooltip>
          </>
        )}
        <FaqRowActions item={item} onEdit={onEdit} onDelete={onDelete} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Variant B: Grouped Topic Index
// ---------------------------------------------------------------------------

function VariantBGroupedTopicIndex({
  items,
  occasionMap,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onMoveItem,
  onDropItem,
  onEdit,
  onDelete,
  onAddInCategory,
}: {
  items: FaqItem[];
  occasionMap: Map<string, FaqOccasion>;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onMoveItem: (id: string, direction: 'up' | 'down') => void;
  onDropItem: (
    draggedId: string,
    targetCategory: string | null,
    targetItemId: string | null,
    position: 'before' | 'after',
  ) => void;
  onEdit: (item: FaqItem) => void;
  onDelete: (item: FaqItem) => void;
  onAddInCategory: (category: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overRow, setOverRow] = useState<{
    id: string;
    position: 'before' | 'after';
  } | null>(null);
  const [overGroup, setOverGroup] = useState<string | null>(null);

  const isFiltered = query.trim().length > 0;

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        (item.category ?? '').toLowerCase().includes(q),
    );
  }, [items, query]);

  const groups = useMemo(() => {
    const map = new Map<string, FaqItem[]>();
    for (const item of visibleItems) {
      const key = item.category?.trim() || 'General';
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [visibleItems]);

  function clearDragState() {
    setDraggingId(null);
    setOverRow(null);
    setOverGroup(null);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="flex min-w-0 flex-1 flex-nowrap items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter questions…"
              className="h-8 px-8 text-sm"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery('')}
                className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2">
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    disabled={!canUndo}
                    aria-label="Undo"
                    onClick={onUndo}
                  />
                }>
                <Undo2 className="size-3.5" />
              </TooltipTrigger>
              <TooltipContent>Undo</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    disabled={!canRedo}
                    aria-label="Redo"
                    onClick={onRedo}
                  />
                }>
                <Redo2 className="size-3.5" />
              </TooltipTrigger>
              <TooltipContent>Redo</TooltipContent>
            </Tooltip>
          </div>
        </div>

        <p className="text-muted-foreground text-xs">
          {isFiltered
            ? 'Clear search to drag questions within or between topics.'
            : 'Drag questions to reorder within a topic or move to another topic.'}
        </p>
      </div>

      {groups.length === 0 ? (
        <div className="border-border rounded-lg border border-dashed py-10 text-center text-sm">
          <p className="text-muted-foreground">
            No questions match &ldquo;{query}&rdquo;.
          </p>
          <Button
            type="button"
            variant="link"
            size="sm"
            onClick={() => setQuery('')}>
            Clear search
          </Button>
        </div>
      ) : (
        <div className="space-y-7">
          {groups.map(([groupName, groupItems]) => {
            const groupCategory = groupName === 'General' ? null : groupName;
            const isGroupDropTarget =
              overGroup === groupName &&
              overRow === null &&
              draggingId !== null;

            return (
              <section
                key={groupName}
                onDragOver={(e) => {
                  if (isFiltered || !draggingId) return;
                  e.preventDefault();
                  setOverGroup(groupName);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    if (overGroup === groupName) setOverGroup(null);
                  }
                }}
                onDrop={(e) => {
                  if (isFiltered || !draggingId) return;
                  e.preventDefault();
                  onDropItem(draggingId, groupCategory, null, 'after');
                  clearDragState();
                }}
                className={cn(
                  'space-y-2 rounded-lg transition-colors',
                  isGroupDropTarget &&
                    'bg-primary/5 ring-primary/30 -m-2 p-2 ring-1',
                )}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-primary text-xs font-semibold tracking-wider uppercase">
                      {groupName}
                    </h2>
                    <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs font-medium tabular-nums">
                      {groupItems.length}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="text-muted-foreground h-6 text-xs"
                    onClick={() => onAddInCategory(groupCategory ?? '')}>
                    <Plus className="size-3" aria-hidden="true" />
                    Add to {groupName}
                  </Button>
                </div>

                <div className="border-border divide-border divide-y border-y">
                  {groupItems.map((item) => (
                    <VariantBTopicRow
                      key={item.id}
                      item={item}
                      groupName={groupName}
                      groupCategory={groupCategory}
                      globalIndex={items.findIndex((i) => i.id === item.id)}
                      total={items.length}
                      audience={getAudienceMeta(item.occasion_id, occasionMap)}
                      isFiltered={isFiltered}
                      draggingId={draggingId}
                      overRow={overRow}
                      onStartDrag={setDraggingId}
                      onClearDrag={clearDragState}
                      onHoverRow={(group, id, position) => {
                        setOverGroup(group);
                        setOverRow({ id, position });
                      }}
                      onDropItem={onDropItem}
                      onMoveItem={onMoveItem}
                      onEdit={onEdit}
                      onDelete={onDelete}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Variant C: Split Q&A Reader & Sticky Inspector
// ---------------------------------------------------------------------------

function VariantCSplitReader({
  items,
  occasionMap,
  onReorder,
  onMoveItem,
  onEdit,
  onDelete,
}: {
  items: FaqItem[];
  occasionMap: Map<string, FaqOccasion>;
  onReorder: (nextIds: string[]) => void;
  onMoveItem: (id: string, direction: 'up' | 'down') => void;
  onEdit: (item: FaqItem) => void;
  onDelete: (item: FaqItem) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(
    items[0]?.id ?? null,
  );
  const helpId = useId();
  const itemIds = useMemo(() => items.map((i) => i.id), [items]);
  const itemById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  const selectedIndex = useMemo(() => {
    if (!selectedId) return 0;
    const idx = items.findIndex((i) => i.id === selectedId);
    return idx >= 0 ? idx : 0;
  }, [items, selectedId]);

  const selectedItem = items[selectedIndex] ?? null;
  const selectedAudience = selectedItem
    ? getAudienceMeta(selectedItem.occasion_id, occasionMap)
    : null;

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <div className="min-w-0 flex-1">
        <CompactReorderRoot
          value={itemIds}
          onValueChange={onReorder}
          getLabel={(key) => itemById.get(key)?.question ?? key}>
          <CompactReorderHelp id={helpId} />
          <ul className="border-border divide-border divide-y border-y">
            {items.map((item) => {
              const isSelected = selectedItem?.id === item.id;
              const audience = getAudienceMeta(item.occasion_id, occasionMap);
              return (
                <CompactReorderItem
                  key={item.id}
                  value={item.id}
                  className={cn(
                    'flex items-center gap-2.5 px-2 py-3 transition-colors',
                    isSelected ? 'bg-muted/70' : 'hover:bg-muted/30',
                    compactReorderStyles.row,
                  )}>
                  <CompactReorderHandle
                    value={item.id}
                    name={item.question}
                    describedBy={helpId}
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left">
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          'truncate text-sm',
                          isSelected ? 'font-semibold' : 'font-medium',
                        )}>
                        {item.question}
                      </p>
                      <div className="text-muted-foreground mt-0.5 flex items-center gap-2 text-xs">
                        <span>{item.category || 'General'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          {audience.isInviteOnly ? (
                            <Lock className="size-3" />
                          ) : (
                            <Globe className="size-3" />
                          )}
                          {audience.shortLabel}
                        </span>
                      </div>
                    </div>
                    <ChevronRight
                      className={cn(
                        'size-4 shrink-0 transition-opacity',
                        isSelected
                          ? 'text-foreground opacity-100'
                          : 'text-muted-foreground opacity-40',
                      )}
                    />
                  </button>
                </CompactReorderItem>
              );
            })}
          </ul>
        </CompactReorderRoot>
      </div>

      {selectedItem && selectedAudience && (
        <aside className="w-full shrink-0 lg:sticky lg:top-6 lg:w-88">
          <div className="bg-card border-border rounded-xl border p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground text-xs font-medium tabular-nums">
                Question {selectedIndex + 1} of {items.length}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={selectedIndex <= 0}
                  aria-label="Previous question"
                  onClick={() => setSelectedId(items[selectedIndex - 1].id)}>
                  <ChevronLeft className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={selectedIndex >= items.length - 1}
                  aria-label="Next question"
                  onClick={() => setSelectedId(items[selectedIndex + 1].id)}>
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>

            <div className="mt-3 space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {selectedItem.category && (
                  <Badge variant="outline" className="font-normal">
                    {selectedItem.category}
                  </Badge>
                )}
                <AudienceBadge audience={selectedAudience} />
              </div>

              <h2 className="text-base/snug font-semibold">
                {selectedItem.question}
              </h2>

              <p className="text-muted-foreground text-sm/relaxed whitespace-pre-wrap">
                {selectedItem.answer}
              </p>

              <p className="text-muted-foreground border-border border-t pt-3 text-xs">
                {selectedAudience.helperText}
              </p>
            </div>

            <div className="border-border mt-4 flex items-center justify-between gap-2 border-t pt-4">
              <div className="flex items-center gap-1">
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        disabled={selectedIndex <= 0}
                        aria-label="Move question earlier"
                        onClick={() => onMoveItem(selectedItem.id, 'up')}
                      />
                    }>
                    <ArrowUp className="size-3.5" />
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
                        disabled={selectedIndex >= items.length - 1}
                        aria-label="Move question later"
                        onClick={() => onMoveItem(selectedItem.id, 'down')}
                      />
                    }>
                    <ArrowDown className="size-3.5" />
                  </TooltipTrigger>
                  <TooltipContent>Move later</TooltipContent>
                </Tooltip>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onEdit(selectedItem)}>
                  <Pencil className="size-3.5" aria-hidden="true" />
                  Edit
                </Button>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete ${selectedItem.question}`}
                        onClick={() => onDelete(selectedItem)}
                      />
                    }>
                    <Trash2 className="size-3.5" />
                  </TooltipTrigger>
                  <TooltipContent>Delete</TooltipContent>
                </Tooltip>
              </div>
            </div>
          </div>
          <p className="text-muted-foreground mt-2 px-1 text-xs">
            Click any question on the left to preview its full answer, or drag
            to change guest display order.
          </p>
        </aside>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Floating Prototype Switcher
// ---------------------------------------------------------------------------

function PrototypeSwitcher({
  current,
  onChange,
  isEmpty,
  onToggleEmpty,
}: {
  current: VariantKey;
  onChange: (next: VariantKey) => void;
  isEmpty: boolean;
  onToggleEmpty: () => void;
}) {
  const index = VARIANTS.findIndex((v) => v.key === current);
  const currentMeta = VARIANTS[index] ?? VARIANTS[0];

  const cycle = useCallback(
    (delta: number) => {
      const nextIndex = (index + delta + VARIANTS.length) % VARIANTS.length;
      onChange(VARIANTS[nextIndex].key);
    },
    [index, onChange],
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        cycle(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        cycle(1);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cycle]);

  if (process.env.NODE_ENV === 'production') return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2">
      <div className="bg-foreground text-background flex items-center gap-1 rounded-full px-2 py-1.5 text-xs shadow-lg">
        <button
          type="button"
          onClick={() => cycle(-1)}
          aria-label="Previous variant"
          className="hover:bg-background/15 rounded-full p-1 transition-colors">
          <ChevronLeft className="size-3.5" />
        </button>

        <span className="px-2 font-medium whitespace-nowrap">
          {currentMeta.key} · {currentMeta.name}
        </span>

        <button
          type="button"
          onClick={() => cycle(1)}
          aria-label="Next variant"
          className="hover:bg-background/15 rounded-full p-1 transition-colors">
          <ChevronRight className="size-3.5" />
        </button>

        <span className="bg-background/20 mx-1 h-3.5 w-px" aria-hidden="true" />

        <button
          type="button"
          onClick={onToggleEmpty}
          className="hover:bg-background/15 rounded-full px-2 py-0.5 text-xs font-medium transition-colors">
          {isEmpty ? 'Load sample' : 'Empty state'}
        </button>
      </div>
    </div>
  );
}

function useFaqHistory(initialQuestions: FaqItem[]) {
  const [history, setHistory] = useState<{
    past: FaqItem[][];
    present: FaqItem[];
    future: FaqItem[][];
  }>(() => ({
    past: [],
    present: initialQuestions.length > 0 ? initialQuestions : SAMPLE_FAQS,
    future: [],
  }));

  const setItems = useCallback(
    (updater: FaqItem[] | ((prev: FaqItem[]) => FaqItem[])) => {
      setHistory((curr) => {
        const next =
          typeof updater === 'function' ? updater(curr.present) : updater;
        if (next === curr.present) return curr;
        return {
          past: [...curr.past, curr.present],
          present: next,
          future: [],
        };
      });
    },
    [],
  );

  const undo = useCallback(() => {
    setHistory((curr) => {
      if (curr.past.length === 0) return curr;
      return {
        past: curr.past.slice(0, -1),
        present: curr.past[curr.past.length - 1],
        future: [curr.present, ...curr.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setHistory((curr) => {
      if (curr.future.length === 0) return curr;
      const [next, ...rest] = curr.future;
      return {
        past: [...curr.past, curr.present],
        present: next,
        future: rest,
      };
    });
  }, []);

  return {
    items: history.present,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    setItems,
    undo,
    redo,
  };
}

function applyDropItem(
  prev: FaqItem[],
  draggedId: string,
  targetCategory: string | null,
  targetItemId: string | null,
  position: 'before' | 'after',
): FaqItem[] {
  const dragged = prev.find((i) => i.id === draggedId);
  if (!dragged) return prev;
  const updated: FaqItem = { ...dragged, category: targetCategory };
  const remaining = prev.filter((i) => i.id !== draggedId);

  if (targetItemId) {
    const targetIndex = remaining.findIndex((i) => i.id === targetItemId);
    if (targetIndex >= 0) {
      const insertAt = position === 'before' ? targetIndex : targetIndex + 1;
      remaining.splice(insertAt, 0, updated);
      return remaining.map((item, i) => ({ ...item, sort_order: i }));
    }
  }

  let lastInGroup = -1;
  remaining.forEach((item, idx) => {
    if ((item.category?.trim() || null) === targetCategory) {
      lastInGroup = idx;
    }
  });
  if (lastInGroup >= 0) {
    remaining.splice(lastInGroup + 1, 0, updated);
  } else {
    remaining.push(updated);
  }
  return remaining.map((item, i) => ({ ...item, sort_order: i }));
}

function applySaveDraft(prev: FaqItem[], draft: FaqDraft): FaqItem[] {
  if (draft.id) {
    return prev.map((item) =>
      item.id === draft.id
        ? {
            ...item,
            question: draft.question,
            answer: draft.answer,
            category: draft.category || null,
            occasion_id: draft.occasion_id,
          }
        : item,
    );
  }
  return [
    ...prev,
    {
      id: `proto-${Date.now()}`,
      question: draft.question,
      answer: draft.answer,
      category: draft.category || null,
      occasion_id: draft.occasion_id,
      sort_order: prev.length,
    },
  ];
}

function FaqVariantView({
  variant,
  items,
  occasionMap,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onReorder,
  onMoveItem,
  onDropItem,
  onEdit,
  onDelete,
  onAddInCategory,
}: {
  variant: VariantKey;
  items: FaqItem[];
  occasionMap: Map<string, FaqOccasion>;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onReorder: (nextIds: string[]) => void;
  onMoveItem: (id: string, direction: 'up' | 'down') => void;
  onDropItem: (
    draggedId: string,
    targetCategory: string | null,
    targetItemId: string | null,
    position: 'before' | 'after',
  ) => void;
  onEdit: (item: FaqItem) => void;
  onDelete: (item: FaqItem) => void;
  onAddInCategory: (category: string) => void;
}) {
  if (variant === 'B') {
    return (
      <VariantBGroupedTopicIndex
        items={items}
        occasionMap={occasionMap}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={onUndo}
        onRedo={onRedo}
        onMoveItem={onMoveItem}
        onDropItem={onDropItem}
        onEdit={onEdit}
        onDelete={onDelete}
        onAddInCategory={onAddInCategory}
      />
    );
  }
  if (variant === 'C') {
    return (
      <VariantCSplitReader
        items={items}
        occasionMap={occasionMap}
        onReorder={onReorder}
        onMoveItem={onMoveItem}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    );
  }
  return (
    <VariantAEditorialLedger
      items={items}
      occasionMap={occasionMap}
      onReorder={onReorder}
      onEdit={onEdit}
      onDelete={onDelete}
    />
  );
}

// ---------------------------------------------------------------------------
// Root Prototype Shell
// ---------------------------------------------------------------------------

export function FaqPrototype({
  initialQuestions,
  initialOccasions,
}: {
  initialQuestions: FaqItem[];
  initialOccasions: FaqOccasion[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const rawVariant = searchParams.get('variant')?.toUpperCase();
  const variant: VariantKey =
    rawVariant === 'B' || rawVariant === 'C' ? rawVariant : 'A';

  const setVariant = useCallback(
    (next: VariantKey) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('variant', next);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const occasions =
    initialOccasions.length > 0 ? initialOccasions : SAMPLE_OCCASIONS;

  const {
    items,
    canUndo,
    canRedo,
    setItems,
    undo: handleUndo,
    redo: handleRedo,
  } = useFaqHistory(initialQuestions);
  const [visible, setVisible] = useState(true);
  const [heading, setHeading] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editorDraft, setEditorDraft] = useState<FaqDraft | null>(null);
  const [deletingItem, setDeletingItem] = useState<FaqItem | null>(null);

  const occasionMap = useMemo(
    () => new Map(occasions.map((o) => [o.id, o])),
    [occasions],
  );

  const existingCategories = useMemo(
    () =>
      Array.from(
        new Set(items.map((i) => i.category).filter(Boolean) as string[]),
      ),
    [items],
  );

  function handleReorder(nextIds: string[]) {
    setItems((prev) => {
      const byId = new Map(prev.map((item) => [item.id, item]));
      return nextIds
        .map((id, idx) => {
          const found = byId.get(id);
          return found ? { ...found, sort_order: idx } : null;
        })
        .filter((x): x is FaqItem => x !== null);
    });
  }

  function handleMoveItem(id: string, direction: 'up' | 'down') {
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.id === id);
      if (idx < 0) return prev;
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy.map((item, i) => ({ ...item, sort_order: i }));
    });
  }

  function handleDropItem(
    draggedId: string,
    targetCategory: string | null,
    targetItemId: string | null,
    position: 'before' | 'after',
  ) {
    setItems((prev) =>
      applyDropItem(prev, draggedId, targetCategory, targetItemId, position),
    );
  }

  function handleSaveDraft(draft: FaqDraft) {
    setItems((prev) => applySaveDraft(prev, draft));
    setEditorDraft(null);
  }

  function handleConfirmDelete() {
    if (!deletingItem) return;
    setItems((prev) => prev.filter((i) => i.id !== deletingItem.id));
    setDeletingItem(null);
  }

  function openAddDraft(category = '') {
    setEditorDraft({
      question: '',
      answer: '',
      category,
      occasion_id: null,
    });
  }

  function openEditDraft(item: FaqItem) {
    setEditorDraft({
      id: item.id,
      question: item.question,
      answer: item.answer,
      category: item.category ?? '',
      occasion_id: item.occasion_id,
    });
  }

  return (
    <MotionConfig reducedMotion="user">
      <section className="flex min-w-0 flex-col gap-6 pb-16">
        <PrototypeHeader
          visible={visible}
          onToggleVisible={setVisible}
          onOpenSettings={() => setSettingsOpen(true)}
          onAdd={() => openAddDraft()}
          count={items.length}
        />

        {!visible && <HiddenStatusBanner onShow={() => setVisible(true)} />}

        {items.length === 0 ? (
          <FaqEmptyState
            onAdd={() => openAddDraft()}
            onLoadSample={() => setItems(SAMPLE_FAQS)}
          />
        ) : (
          <FaqVariantView
            variant={variant}
            items={items}
            occasionMap={occasionMap}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onReorder={handleReorder}
            onMoveItem={handleMoveItem}
            onDropItem={handleDropItem}
            onEdit={openEditDraft}
            onDelete={setDeletingItem}
            onAddInCategory={openAddDraft}
          />
        )}

        <DisplaySettingsSheet
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          visible={visible}
          onToggleVisible={setVisible}
          heading={heading}
          onChangeHeading={setHeading}
        />

        {editorDraft && (
          <FaqEditorSheet
            key={editorDraft.id ?? `new-${editorDraft.category}`}
            draft={editorDraft}
            occasions={occasions}
            occasionMap={occasionMap}
            existingCategories={existingCategories}
            onSave={handleSaveDraft}
            onClose={() => setEditorDraft(null)}
          />
        )}

        <AlertDialog
          open={deletingItem !== null}
          onOpenChange={(open) => !open && setDeletingItem(null)}>
          <AlertDialogContent size="sm">
            <AlertDialogHeader>
              <AlertDialogTitle>Delete question?</AlertDialogTitle>
              <AlertDialogDescription>
                {deletingItem
                  ? `Remove “${deletingItem.question}” from your wedding FAQ. This cannot be undone.`
                  : ''}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setDeletingItem(null)}>
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={handleConfirmDelete}>
                Delete question
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <PrototypeSwitcher
          current={variant}
          onChange={setVariant}
          isEmpty={items.length === 0}
          onToggleEmpty={() =>
            setItems((prev) => (prev.length === 0 ? SAMPLE_FAQS : []))
          }
        />
      </section>
    </MotionConfig>
  );
}
