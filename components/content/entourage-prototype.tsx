'use client';
// fallow-ignore-next-line added-suppression
/* eslint-disable @next/next/no-img-element, no-restricted-syntax */

/**
 * PROTOTYPE (throwaway) — Issue #162: Entourage Page Layout Redesign
 *
 * Three radically different variants of the Entourage page, switchable via `?variant=A|B|C`,
 * on the existing `/dashboard/weddings/[weddingId]/entourage` route:
 *   - A: Portrait Roster (single flat `divide-y` Card, horizontal photo-first rows)
 *   - B: Portrait Gallery Grid (flat canvas 3-col portrait cards, no outer wrapper card)
 *   - C: Editorial Lineup Strip & Hairline Table (borderless flat canvas rows + top avatar order strip)
 *
 * All mutations are in-memory only.
 */

import { useCallback, useEffect, useId, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { MotionConfig, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  GripVertical,
  ImagePlus,
  MoreHorizontal,
  Pencil,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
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
import { Card } from '@/components/ui/card';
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

export type PrototypeEntourageMember = {
  id: string;
  name: string;
  role: string;
  photoMediaId?: string | null;
  photoUrl: string | null;
};

type VariantKey = 'A' | 'B' | 'C';

const VARIANTS: { key: VariantKey; name: string }[] = [
  { key: 'A', name: 'Portrait Roster Card' },
  { key: 'B', name: 'Portrait Gallery Grid' },
  { key: 'C', name: 'Editorial Strip & Table' },
];

const SAMPLE_PORTRAITS = [
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop&crop=faces',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&h=400&fit=crop&crop=faces',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&h=400&fit=crop&crop=faces',
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&h=400&fit=crop&crop=faces',
  'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=400&h=400&fit=crop&crop=faces',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400&h=400&fit=crop&crop=faces',
];

const SAMPLE_MEMBERS: PrototypeEntourageMember[] = [
  {
    id: 'sample-1',
    name: 'Raka Pratama',
    role: 'Best Man',
    photoUrl: SAMPLE_PORTRAITS[0],
  },
  {
    id: 'sample-2',
    name: 'Nadia Kusuma',
    role: 'Maid of Honor',
    photoUrl: SAMPLE_PORTRAITS[1],
  },
  {
    id: 'sample-3',
    name: 'Dimas Wijaya',
    role: 'Groomsman',
    photoUrl: SAMPLE_PORTRAITS[2],
  },
  {
    id: 'sample-4',
    name: 'Siti Rahma',
    role: 'Bridesmaid',
    photoUrl: SAMPLE_PORTRAITS[3],
  },
  {
    id: 'sample-5',
    name: 'Bima Santoso',
    role: 'Groomsman',
    photoUrl: null,
  },
  {
    id: 'sample-6',
    name: 'Alya Putri',
    role: 'Bridesmaid',
    photoUrl: SAMPLE_PORTRAITS[5],
  },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function MemberPortrait({
  name,
  photoUrl,
  className = 'size-14 rounded-lg',
}: {
  name: string;
  photoUrl: string | null;
  className?: string;
}) {
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={name || 'Entourage member'}
        className={`bg-muted shrink-0 object-cover ${className}`}
      />
    );
  }
  return (
    <div
      className={`bg-muted text-muted-foreground flex shrink-0 items-center justify-center text-sm font-medium select-none ${className}`}
      aria-hidden="true">
      {getInitials(name)}
    </div>
  );
}

function EmptyEntourageState({
  onAdd,
  onLoadSample,
}: {
  onAdd: () => void;
  onLoadSample: () => void;
}) {
  return (
    <div className="border-border/80 bg-muted/20 flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-14 text-center">
      <div className="bg-muted text-muted-foreground mb-3 flex size-12 items-center justify-center rounded-full">
        <Users className="size-5" />
      </div>
      <h2 className="text-base font-semibold tracking-tight">
        No entourage members yet
      </h2>
      <p className="text-muted-foreground mt-1 max-w-sm text-sm">
        Introduce your wedding party with portraits, names, and roles. Drag or
        use arrows to set the order shown on your invitation.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <Button onClick={onAdd}>
          <UserPlus className="size-4" />
          Add member
        </Button>
        <Button variant="outline" onClick={onLoadSample}>
          Load sample party
        </Button>
      </div>
    </div>
  );
}

interface VariantProps {
  members: PrototypeEntourageMember[];
  onAdd: () => void;
  onEdit: (member: PrototypeEntourageMember) => void;
  onDeleteRequest: (member: PrototypeEntourageMember) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onSetOrder: (orderedIds: string[]) => void;
  onLoadSample: () => void;
}

/**
 * Variant A: Portrait Roster Card
 * Single flat `divide-y` Card on the canvas. Photo-first horizontal rows with explicit
 * drag grip + up/down arrows, prominent rounded portrait, Name + Role, Edit button, and
 * MoreHorizontal menu.
 */
function VariantA({
  members,
  onAdd,
  onEdit,
  onDeleteRequest,
  onMove,
  onReorder,
  onLoadSample,
}: VariantProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  if (members.length === 0) {
    return <EmptyEntourageState onAdd={onAdd} onLoadSample={onLoadSample} />;
  }

  return (
    <Card className="overflow-hidden p-0">
      <div className="text-muted-foreground flex items-center justify-between border-b px-4 py-3 text-xs font-medium">
        <span>Wedding party ({members.length})</span>
        <span>Drag or use arrows to reorder</span>
      </div>
      <ul className="divide-y">
        {members.map((member, index) => (
          <li
            key={member.id}
            draggable
            onDragStart={() => setDragIndex(index)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIndex !== null && dragIndex !== index) {
                onReorder(dragIndex, index);
              }
              setDragIndex(null);
            }}
            onDragEnd={() => setDragIndex(null)}
            className={`group hover:bg-muted/30 flex items-center gap-3 px-4 py-3 transition-colors ${
              dragIndex === index ? 'opacity-50' : ''
            }`}>
            <div className="text-muted-foreground flex items-center gap-1">
              <span
                className="hover:text-foreground cursor-grab p-1 active:cursor-grabbing"
                title="Drag to reorder">
                <GripVertical className="size-4" />
              </span>
              <div className="flex flex-col">
                <Button
                  variant="ghost"
                  size="icon-xs"
                  disabled={index === 0}
                  onClick={() => onMove(index, -1)}
                  aria-label={`Move ${member.name} up`}>
                  <ArrowUp className="size-3" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  disabled={index === members.length - 1}
                  onClick={() => onMove(index, 1)}
                  aria-label={`Move ${member.name} down`}>
                  <ArrowDown className="size-3" />
                </Button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onEdit(member)}
              className="flex min-w-0 flex-1 items-center gap-3.5 text-left">
              <MemberPortrait
                name={member.name}
                photoUrl={member.photoUrl}
                className="size-14 rounded-lg border"
              />
              <div className="min-w-0 flex-1">
                <p className="text-foreground truncate font-medium">
                  {member.name}
                </p>
                <p className="text-muted-foreground truncate text-sm">
                  {member.role}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onEdit(member)}>
                Edit
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`More actions for ${member.name}`}
                    />
                  }>
                  <MoreHorizontal className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => onEdit(member)}>
                    <Pencil className="size-4" />
                    Edit details
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={index === 0}
                    onClick={() => onMove(index, -1)}>
                    <ArrowUp className="size-4" />
                    Move up
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={index === members.length - 1}
                    onClick={() => onMove(index, 1)}>
                    <ArrowDown className="size-4" />
                    Move down
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => onDeleteRequest(member)}>
                    <Trash2 className="size-4" />
                    Remove member
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/**
 * Variant B: Portrait Gallery Grid
 * No outer wrapper card. Each member is a single-layer portrait card directly on the
 * flat canvas in a responsive 1/2/3-column grid, with a tall aspect-4/3 portrait frame,
 * overlaid drag grip + order badge, and compact footer controls.
 */
function VariantB({
  members,
  onAdd,
  onEdit,
  onDeleteRequest,
  onMove,
  onReorder,
  onLoadSample,
}: VariantProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  if (members.length === 0) {
    return <EmptyEntourageState onAdd={onAdd} onLoadSample={onLoadSample} />;
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {members.map((member, index) => (
        <Card
          key={member.id}
          draggable
          onDragStart={() => setDragIndex(index)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={() => {
            if (dragIndex !== null && dragIndex !== index) {
              onReorder(dragIndex, index);
            }
            setDragIndex(null);
          }}
          onDragEnd={() => setDragIndex(null)}
          className={`group overflow-hidden p-0 transition-shadow hover:shadow-sm ${
            dragIndex === index ? 'opacity-50' : ''
          }`}>
          <div className="bg-muted relative aspect-4/3 w-full overflow-hidden">
            {member.photoUrl ? (
              <img
                src={member.photoUrl}
                alt={member.name}
                onClick={() => onEdit(member)}
                className="size-full cursor-pointer object-cover transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <button
                type="button"
                onClick={() => onEdit(member)}
                className="text-muted-foreground hover:text-foreground flex size-full flex-col items-center justify-center gap-1.5">
                <span className="bg-background/80 flex size-14 items-center justify-center rounded-full text-base font-semibold">
                  {getInitials(member.name)}
                </span>
                <span className="text-xs">Add portrait</span>
              </button>
            )}

            <div className="bg-background/90 absolute top-2.5 left-2.5 flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium shadow-xs backdrop-blur-xs">
              <GripVertical className="text-muted-foreground size-3.5 cursor-grab active:cursor-grabbing" />
              <span>#{index + 1}</span>
            </div>

            <div className="absolute top-2.5 right-2.5">
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="secondary"
                      size="icon-xs"
                      className="bg-background/90 hover:bg-background rounded-full shadow-xs backdrop-blur-xs"
                      aria-label={`More actions for ${member.name}`}
                    />
                  }>
                  <MoreHorizontal className="size-3.5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => onEdit(member)}>
                    <Pencil className="size-4" />
                    Edit member
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => onDeleteRequest(member)}>
                    <Trash2 className="size-4" />
                    Remove member
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 p-3.5">
            <button
              type="button"
              onClick={() => onEdit(member)}
              className="min-w-0 flex-1 text-left">
              <p className="text-foreground truncate leading-tight font-semibold">
                {member.name}
              </p>
              <p className="text-muted-foreground mt-0.5 truncate text-xs">
                {member.role}
              </p>
            </button>

            <div className="flex items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon-xs"
                disabled={index === 0}
                onClick={() => onMove(index, -1)}
                aria-label={`Move ${member.name} earlier`}>
                <ArrowLeft className="size-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                disabled={index === members.length - 1}
                onClick={() => onMove(index, 1)}
                aria-label={`Move ${member.name} later`}>
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
          </div>
        </Card>
      ))}

      <button
        type="button"
        onClick={onAdd}
        className="border-border/80 bg-muted/10 text-muted-foreground hover:border-foreground/30 hover:bg-muted/30 hover:text-foreground flex min-h-56 flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-6 transition-colors">
        <div className="bg-muted flex size-10 items-center justify-center rounded-full">
          <UserPlus className="size-4" />
        </div>
        <span className="text-sm font-medium">Add member</span>
      </button>
    </div>
  );
}

/**
 * Variant C: Editorial Strip & Hairline Table
 * Zero card chrome. Top horizontal circular avatar lineup strip (click any avatar to
 * jump straight into the edit Sheet), above a borderless `border-y divide-y` editorial
 * table directly on the flat canvas.
 */
function VariantC({
  members,
  onAdd,
  onEdit,
  onDeleteRequest,
  onSetOrder,
  onLoadSample,
}: VariantProps) {
  const helpId = useId();

  if (members.length === 0) {
    return <EmptyEntourageState onAdd={onAdd} onLoadSample={onLoadSample} />;
  }

  const lookup = new Map(members.map((member) => [member.id, member]));

  return (
    <div className="flex flex-col gap-6">
      {/* Live lineup strip — padded so hover ring-2 and index badge are never clipped */}
      <div className="flex flex-col gap-2">
        <div className="text-muted-foreground flex items-center justify-between text-xs">
          <span className="font-medium tracking-wider uppercase">
            Display order ({members.length})
          </span>
          <span>Click any portrait to edit</span>
        </div>
        <div className="-mx-1.5 flex items-center gap-3 overflow-x-auto px-1.5 py-2">
          {members.map((member, index) => (
            <button
              key={member.id}
              type="button"
              onClick={() => onEdit(member)}
              className="group flex shrink-0 flex-col items-center gap-1.5 text-center">
              <div className="relative">
                <MemberPortrait
                  name={member.name}
                  photoUrl={member.photoUrl}
                  className="group-hover:ring-primary size-16 rounded-full ring-2 ring-transparent transition-all"
                />
                <span className="bg-background absolute -right-0.5 -bottom-0.5 flex size-5 items-center justify-center rounded-full border text-xs font-semibold">
                  {index + 1}
                </span>
              </div>
              <span className="text-foreground max-w-20 truncate text-xs font-medium">
                {member.name.split(' ')[0]}
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={onAdd}
            className="text-muted-foreground hover:text-foreground flex shrink-0 flex-col items-center gap-1.5">
            <span className="border-border bg-muted/20 hover:bg-muted/50 flex size-16 items-center justify-center rounded-full border border-dashed transition-colors">
              <UserPlus className="size-5" />
            </span>
            <span className="text-xs font-medium">Add</span>
          </button>
        </div>
      </div>

      {/* Borderless hairline editorial rows with Home Order & Features drag animation */}
      <MotionConfig reducedMotion="user">
        <CompactReorderHelp id={helpId} />
        <CompactReorderRoot
          aria-label="Entourage members"
          value={members.map((member) => member.id)}
          onValueChange={onSetOrder}
          getLabel={(id) => lookup.get(id)?.name ?? id}>
          {({ order, active }) => (
            <ol aria-label="Entourage members" className="divide-y border-y">
              {order.map((id, index) => {
                const member = lookup.get(id);
                if (!member) return null;
                return (
                  <CompactReorderItem
                    key={id}
                    value={id}
                    data-landing={`Position ${index + 1} of ${order.length}`}
                    className={cn(
                      compactReorderStyles.row,
                      'bg-background hover:bg-muted/20 transition-colors',
                    )}>
                    <motion.div
                      layout={active === id ? false : 'position'}
                      transition={{ duration: 0.16, ease: 'easeOut' }}
                      className={cn(
                        compactReorderStyles.line,
                        'flex items-center gap-3 py-3.5',
                      )}>
                      <CompactReorderHandle
                        value={id}
                        name={member.name}
                        describedBy={helpId}
                      />

                      <button
                        type="button"
                        onClick={() => onEdit(member)}
                        className="flex min-w-0 flex-1 items-center gap-3.5 text-left">
                        <MemberPortrait
                          name={member.name}
                          photoUrl={member.photoUrl}
                          className="size-11 rounded-full"
                        />
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
                          <span className="text-foreground truncate font-medium">
                            {member.name}
                          </span>
                          <Badge
                            variant="secondary"
                            className="w-fit font-normal">
                            {member.role}
                          </Badge>
                        </div>
                      </button>

                      <div className="flex items-center gap-1">
                        <div className={compactReorderStyles.controls}>
                          <CompactReorderArrows
                            value={id}
                            name={member.name}
                            index={index}
                            total={order.length}
                          />
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`More actions for ${member.name}`}
                              />
                            }>
                            <MoreHorizontal className="size-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => onEdit(member)}>
                              <Pencil className="size-4" />
                              Edit member
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => onDeleteRequest(member)}>
                              <Trash2 className="size-4" />
                              Remove member
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </motion.div>
                  </CompactReorderItem>
                );
              })}
            </ol>
          )}
        </CompactReorderRoot>
      </MotionConfig>
    </div>
  );
}

function IntegratedPortraitField({
  name,
  resolvedUrl,
  onOpenPicker,
  onRemove,
}: {
  name: string;
  resolvedUrl: string | null;
  onOpenPicker: () => void;
  onRemove: () => void;
}) {
  const hasPhoto = Boolean(resolvedUrl);
  const actionLabel = hasPhoto
    ? 'Replace member portrait'
    : 'Choose or upload member portrait';

  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={onOpenPicker}
          aria-label={actionLabel}
          title={actionLabel}
          className="group bg-muted text-muted-foreground hover:border-primary/60 focus-visible:ring-ring relative flex size-24 items-center justify-center overflow-hidden rounded-full border-2 border-dashed transition-colors focus-visible:ring-2 focus-visible:outline-none data-[has-photo=true]:border-solid"
          data-has-photo={hasPhoto}>
          {resolvedUrl ? (
            <img
              src={resolvedUrl}
              alt={name || 'Entourage member'}
              className="size-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-1 px-2 text-center">
              <ImagePlus className="size-5" />
              <span className="text-xs/tight font-medium">Add photo</span>
            </div>
          )}
          <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
            <Camera className="size-5" />
          </span>
        </button>

        {hasPhoto && (
          <button
            type="button"
            onClick={onRemove}
            aria-label="Remove member portrait"
            title="Remove member portrait"
            className="bg-background text-muted-foreground hover:text-destructive absolute -top-0.5 -right-0.5 flex size-6 items-center justify-center rounded-full border shadow-xs transition-colors">
            <X className="size-3.5" />
          </button>
        )}
      </div>

      <div className="min-w-0">
        <p className="text-foreground text-sm font-medium">Portrait</p>
        <p className="text-muted-foreground mt-0.5 text-xs">
          {hasPhoto
            ? 'Click photo to replace or remove'
            : 'Choose or upload member portrait'}
        </p>
      </div>
    </div>
  );
}

function resolveMemberPhotoUrl(
  photoMediaId: string | null,
  photoUrl: string | null,
  media: Media,
  images: { id: string; url: string }[],
): string | null {
  if (!photoMediaId) return photoUrl;
  return (
    media.urls[photoMediaId] ??
    images.find((img) => img.id === photoMediaId)?.url ??
    photoUrl
  );
}

const EMPTY_DRAFT = {
  name: '',
  role: '',
  photoMediaId: null as string | null,
  photoUrl: null as string | null,
};

function EntourageEditSheet({
  open,
  member,
  media,
  onOpenChange,
  onSave,
  onDeleteRequest,
}: {
  open: boolean;
  member: PrototypeEntourageMember | null;
  media: Media;
  onOpenChange: (open: boolean) => void;
  onSave: (draft: PrototypeEntourageMember) => void;
  onDeleteRequest: (member: PrototypeEntourageMember) => void;
}) {
  const isNew = member === null;
  const initial = member ?? EMPTY_DRAFT;
  const [name, setName] = useState(initial.name);
  const [role, setRole] = useState(initial.role);
  const [photoMediaId, setPhotoMediaId] = useState<string | null>(
    initial.photoMediaId ?? null,
  );
  const [photoUrl, setPhotoUrl] = useState<string | null>(initial.photoUrl);
  const [pickerOpen, setPickerOpen] = useState(false);
  const storage = useStorage();

  const resolvedUrl = resolveMemberPhotoUrl(
    photoMediaId,
    photoUrl,
    media,
    storage.images,
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !role.trim()) return;
    onSave({
      id: member?.id ?? crypto.randomUUID(),
      name: name.trim(),
      role: role.trim(),
      photoMediaId,
      photoUrl: resolvedUrl,
    });
    onOpenChange(false);
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="flex flex-col sm:max-w-md">
          <SheetHeader>
            <SheetTitle>
              {isNew ? 'Add entourage member' : 'Edit entourage member'}
            </SheetTitle>
            <SheetDescription>
              Update their portrait, name, and wedding party role.
            </SheetDescription>
          </SheetHeader>

          <form
            id="entourage-member-form"
            onSubmit={handleSubmit}
            className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-2">
            <IntegratedPortraitField
              name={name}
              resolvedUrl={resolvedUrl}
              onOpenPicker={() => setPickerOpen(true)}
              onRemove={() => {
                setPhotoMediaId(null);
                setPhotoUrl(null);
              }}
            />

            <div className="flex flex-col gap-2">
              <Label htmlFor="entourage-name">Name</Label>
              <Input
                id="entourage-name"
                required
                placeholder="e.g. Alex Rivera"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="entourage-role">Role</Label>
              <Input
                id="entourage-role"
                required
                placeholder="e.g. Best Man, Bridesmaid"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              />
            </div>
          </form>

          <SheetFooter className="flex-row items-center justify-between gap-2 border-t pt-4">
            {!isNew && member ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                onClick={() => {
                  onOpenChange(false);
                  onDeleteRequest(member);
                }}>
                <Trash2 className="size-4" />
                Remove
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
              <Button type="submit" form="entourage-member-form">
                {isNew ? 'Add member' : 'Save changes'}
              </Button>
            </div>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <MediaPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        title="Select member portrait"
        weddingId={media.weddingId}
        category="entourage"
        exclude={photoMediaId ? [photoMediaId] : []}
        onConfirm={(selected) => {
          if (selected[0]) {
            setPhotoMediaId(selected[0].id);
            setPhotoUrl(null);
          }
        }}
      />
    </>
  );
}

function PrototypeSwitcher({
  current,
  onSelect,
  isEmpty,
  onToggleEmpty,
}: {
  current: VariantKey;
  onSelect: (key: VariantKey) => void;
  isEmpty: boolean;
  onToggleEmpty: () => void;
}) {
  const index = VARIANTS.findIndex((v) => v.key === current);
  const currentVariant = VARIANTS[index] ?? VARIANTS[0];

  const prev = useCallback(() => {
    const nextIdx = (index - 1 + VARIANTS.length) % VARIANTS.length;
    onSelect(VARIANTS[nextIdx].key);
  }, [index, onSelect]);

  const next = useCallback(() => {
    const nextIdx = (index + 1) % VARIANTS.length;
    onSelect(VARIANTS[nextIdx].key);
  }, [index, onSelect]);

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
        prev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [prev, next]);

  if (process.env.NODE_ENV === 'production') return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-zinc-700 bg-zinc-950/95 px-2.5 py-1.5 text-xs text-zinc-100 shadow-lg backdrop-blur-sm">
      <button
        type="button"
        onClick={prev}
        className="flex size-6 items-center justify-center rounded-full hover:bg-zinc-800"
        aria-label="Previous variant">
        <ChevronLeft className="size-4" />
      </button>
      <span className="min-w-44 text-center font-medium">
        {currentVariant.key} ({currentVariant.name})
      </span>
      <button
        type="button"
        onClick={next}
        className="flex size-6 items-center justify-center rounded-full hover:bg-zinc-800"
        aria-label="Next variant">
        <ChevronRight className="size-4" />
      </button>
      <span className="h-4 w-px bg-zinc-700" aria-hidden="true" />
      <button
        type="button"
        onClick={onToggleEmpty}
        className="rounded-full bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-700">
        {isEmpty ? 'Show sample' : 'Preview empty'}
      </button>
    </div>
  );
}

const VARIANT_COMPONENTS: Record<
  VariantKey,
  React.ComponentType<VariantProps>
> = {
  A: VariantA,
  B: VariantB,
  C: VariantC,
};

function parseVariant(raw: string | null): VariantKey {
  const upper = raw?.toUpperCase();
  if (upper === 'A' || upper === 'B' || upper === 'C') return upper;
  return 'A';
}

export function EntouragePrototype({
  initialMembers,
  media,
}: {
  initialMembers: PrototypeEntourageMember[];
  media: Media;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const variant = parseVariant(searchParams.get('variant'));
  const ActiveVariant = VARIANT_COMPONENTS[variant];

  const [members, setMembers] = useState<PrototypeEntourageMember[]>(() =>
    initialMembers.length > 0 ? initialMembers : SAMPLE_MEMBERS,
  );
  const [editingMember, setEditingMember] =
    useState<PrototypeEntourageMember | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [deletingMember, setDeletingMember] =
    useState<PrototypeEntourageMember | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [featureEnabled, setFeatureEnabled] = useState(true);

  const handleSelectVariant = useCallback(
    (next: VariantKey) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('variant', next);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const handleOpenAdd = () => {
    setEditingMember(null);
    setSheetOpen(true);
  };

  const handleOpenEdit = (member: PrototypeEntourageMember) => {
    setEditingMember(member);
    setSheetOpen(true);
  };

  const handleSave = (draft: PrototypeEntourageMember) => {
    setMembers((prev) => {
      const exists = prev.some((m) => m.id === draft.id);
      if (exists) {
        return prev.map((m) => (m.id === draft.id ? draft : m));
      }
      return [...prev, draft];
    });
  };

  const handleConfirmDelete = () => {
    if (!deletingMember) return;
    setMembers((prev) => prev.filter((m) => m.id !== deletingMember.id));
    setDeletingMember(null);
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= members.length) return;
    setMembers((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleReorder = (fromIndex: number, toIndex: number) => {
    setMembers((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
  };

  const handleSetOrder = (orderedIds: string[]) => {
    setMembers((prev) => {
      const lookup = new Map(prev.map((m) => [m.id, m]));
      return orderedIds
        .map((id) => lookup.get(id))
        .filter((m): m is PrototypeEntourageMember => Boolean(m));
    });
  };

  const handleToggleEmpty = () => {
    setMembers((prev) => (prev.length === 0 ? SAMPLE_MEMBERS : []));
  };

  const sharedProps: VariantProps = {
    members,
    onAdd: handleOpenAdd,
    onEdit: handleOpenEdit,
    onDeleteRequest: setDeletingMember,
    onMove: handleMove,
    onReorder: handleReorder,
    onSetOrder: handleSetOrder,
    onLoadSample: () => setMembers(SAMPLE_MEMBERS),
  };

  return (
    <section className="flex min-w-0 flex-col gap-5 pb-20">
      {/* Updated FeatureHeader pattern: 1 primary CTA with icon + unlabeled Switch (label in Tooltip) + MoreHorizontal */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">Entourage</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Manage wedding party members, roles, and portraits.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button onClick={handleOpenAdd}>
            <UserPlus className="size-4" />
            Add member
          </Button>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setSettingsOpen(true)}
                  aria-label="Display settings"
                />
              }>
              <SlidersHorizontal className="size-4" />
            </TooltipTrigger>
            <TooltipContent>Display settings</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={<span className="inline-flex items-center pl-0.5" />}>
              <Switch
                checked={featureEnabled}
                onCheckedChange={setFeatureEnabled}
                aria-label={
                  featureEnabled
                    ? 'Hide Entourage on invitation'
                    : 'Show Entourage on invitation'
                }
              />
            </TooltipTrigger>
            <TooltipContent>
              {featureEnabled
                ? 'Shown on invitation — click to hide'
                : 'Hidden on invitation — click to show'}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>

      {!featureEnabled && (
        <div className="border-border bg-muted/40 text-muted-foreground flex items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3 text-sm">
          <div className="flex items-center gap-2.5">
            <EyeOff className="size-4 shrink-0" />
            <span>Entourage is hidden from your live wedding invitation.</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setFeatureEnabled(true)}>
            Enable
          </Button>
        </div>
      )}

      <ActiveVariant {...sharedProps} />

      <EntourageEditSheet
        key={editingMember?.id ?? (sheetOpen ? 'new' : 'closed')}
        open={sheetOpen}
        member={editingMember}
        media={media}
        onOpenChange={setSheetOpen}
        onSave={handleSave}
        onDeleteRequest={setDeletingMember}
      />

      <Sheet open={settingsOpen} onOpenChange={setSettingsOpen}>
        <SheetContent className="sm:max-w-sm">
          <SheetHeader>
            <SheetTitle>Entourage display settings</SheetTitle>
            <SheetDescription>
              Customize the section heading and presentation on your live
              invitation.
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-5 px-6 py-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <Label htmlFor="entourage-enabled">Show on invitation</Label>
                <p className="text-muted-foreground text-xs">
                  Hide this section from your live invitation without deleting
                  your members.
                </p>
              </div>
              <Switch
                id="entourage-enabled"
                checked={featureEnabled}
                onCheckedChange={setFeatureEnabled}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="entourage-heading">Custom section title</Label>
              <Input
                id="entourage-heading"
                placeholder="Wedding Party"
                defaultValue=""
              />
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog
        open={deletingMember !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingMember(null);
        }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {deletingMember?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes them from your wedding party list.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleConfirmDelete}>
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <PrototypeSwitcher
        current={variant}
        onSelect={handleSelectVariant}
        isEmpty={members.length === 0}
        onToggleEmpty={handleToggleEmpty}
      />
    </section>
  );
}
