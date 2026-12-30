'use client';

/**
 * PROTOTYPE (Throwaway) — Issue #157: Partners / Couple Page Layout Redesign
 * Plan: Three structurally different variants of the Couple page, switchable via `?variant=`,
 * on the existing `/dashboard/weddings/[weddingId]/partners` route.
 * Mutations are stubbed in memory (no persistence).
 */

import { MediaPickerDialog } from '@/components/media-picker';
import { useStorage } from '@/components/media-storage';
import { prunePortraits, useMediaDraft } from '@/components/media-upload';
import {
  PrototypeSwitcher,
  type PrototypeVariant,
} from '@/components/prototype-switcher';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  derivePartnerLabels,
  ROLE_SUGGESTIONS,
  type PartnerLabels,
} from '@/lib/content/partner-labels';
import { partners as partnersSchema } from '@/lib/content/schema';
import type { Tables } from '@/lib/supabase/database.types';
import {
  ArrowLeftRight,
  Camera,
  Check,
  ImagePlus,
  RotateCcw,
  Save,
  UserRound,
  X,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useId, useState } from 'react';
import type { z } from 'zod';
import { Photo, TextField, type Media } from './fields';

type Partner = z.infer<typeof partnersSchema>[number];

const VARIANTS: readonly PrototypeVariant[] = [
  { key: 'A', name: 'Split Twin Cards' },
  { key: 'B', name: 'Tabbed Focus + Couple Strip' },
  { key: 'C', name: 'Flat Editorial Sections' },
];

const COMPARED_FIELDS: readonly (keyof Partner)[] = [
  'role_label',
  'full_name',
  'nickname',
  'social_handle',
  'parent_attribution',
  'photo_media_id',
];

function samePartner(a: Partner, b: Partner) {
  return COMPARED_FIELDS.every((key) => (a[key] ?? '') === (b[key] ?? ''));
}

interface VariantProps {
  rows: Partner[];
  labels: PartnerLabels[];
  listId: string;
  media: Media;
  dirty: boolean;
  savedMessage: string;
  onUpdate: (index: number, fields: Partial<Partner>) => void;
  onSwap: () => void;
  onSave: () => void;
  onCancel: () => void;
}

function resolvePortraitUrl(
  id: string | null | undefined,
  media: Media,
  images: readonly { id: string; url: string }[],
) {
  if (!id) return undefined;
  return media.urls[id] ?? images.find((m) => m.id === id)?.url;
}

function PartnerAvatarPreview({
  partner,
  media,
  fallbackLabel,
}: {
  partner: Partner;
  media: Media;
  fallbackLabel: string;
}) {
  const storage = useStorage();
  const url = resolvePortraitUrl(partner.photo_media_id, media, storage.images);

  return (
    <div className="bg-muted text-muted-foreground flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full border">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={partner.nickname || partner.full_name || fallbackLabel}
          className="size-full object-cover"
        />
      ) : (
        <UserRound className="size-5" />
      )}
    </div>
  );
}

function IntegratedPortraitAvatar({
  partner,
  media,
  label,
  fallbackLabel,
  onChange,
}: {
  partner: Partner;
  media: Media;
  label: string;
  fallbackLabel: string;
  onChange: (id: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const storage = useStorage();
  const id = partner.photo_media_id;
  const url = resolvePortraitUrl(id, media, storage.images);
  const actionLabel = id ? `Replace ${label}` : `Choose or upload ${label}`;
  const altText = partner.nickname || partner.full_name || fallbackLabel;

  return (
    <>
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={actionLabel}
          title={actionLabel}
          className="group bg-muted text-muted-foreground hover:border-primary/60 focus-visible:ring-ring relative flex size-24 items-center justify-center overflow-hidden rounded-full border-2 border-dashed transition-colors focus-visible:ring-2 focus-visible:outline-none data-[has-photo=true]:border-solid"
          data-has-photo={Boolean(id)}>
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={altText} className="size-full object-cover" />
          ) : (
            <div className="flex flex-col items-center justify-center gap-1 px-2 text-center">
              <ImagePlus className="size-5" />
              <span className="text-[10px] leading-tight font-medium">
                Add photo
              </span>
            </div>
          )}
          <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
            <Camera className="size-5" />
          </span>
        </button>

        {id && (
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label={`Remove ${label}`}
            title={`Remove ${label}`}
            className="bg-background text-muted-foreground hover:text-destructive absolute -top-0.5 -right-0.5 flex size-6 items-center justify-center rounded-full border shadow-xs transition-colors">
            <X className="size-3.5" />
          </button>
        )}
      </div>

      <MediaPickerDialog
        open={open}
        onOpenChange={setOpen}
        title={`Select ${label}`}
        weddingId={media.weddingId}
        category="partner"
        exclude={id ? [id] : []}
        onConfirm={(selected) => {
          if (selected[0]) onChange(selected[0].id);
        }}
      />
    </>
  );
}

function PrototypeActionBar({
  dirty,
  savedMessage,
  onSwap,
  onSave,
  onCancel,
}: {
  dirty: boolean;
  savedMessage: string;
  onSwap?: () => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
      <div className="flex items-center gap-2 text-sm">
        {dirty ? (
          <span className="text-amber-600 dark:text-amber-400">
            Unsaved changes
          </span>
        ) : savedMessage ? (
          <span className="text-muted-foreground flex items-center gap-1.5">
            <Check className="size-4 text-emerald-600" />
            {savedMessage}
          </span>
        ) : (
          <span className="text-muted-foreground">
            Fields marked with <span className="text-destructive">*</span> are
            required.
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {onSwap && (
          <Button type="button" variant="outline" onClick={onSwap}>
            <ArrowLeftRight className="size-4" />
            Swap order
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          disabled={!dirty}
          onClick={onCancel}>
          <RotateCcw className="size-4" />
          Cancel
        </Button>
        <Button type="button" onClick={onSave}>
          <Save className="size-4" />
          Save Couple
        </Button>
      </div>
    </div>
  );
}

/**
 * Variant A: Split Twin Cards
 * No outer wrapper card — two sibling cards directly on the flat canvas,
 * each with an identity header, portrait, and grouped fields.
 */
function VariantA({
  rows,
  labels,
  listId,
  media,
  dirty,
  savedMessage,
  onUpdate,
  onSwap,
  onSave,
  onCancel,
}: VariantProps) {
  return (
    <div className="flex flex-col gap-5 pb-16">
      <div className="grid gap-6 lg:grid-cols-2">
        {rows.map((item, index) => (
          <Card key={index} className="min-w-0">
            <CardContent className="flex flex-col gap-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-4">
                  <IntegratedPortraitAvatar
                    partner={item}
                    media={media}
                    label={labels[index].portrait}
                    fallbackLabel={`Partner ${index + 1}`}
                    onChange={(photo_media_id) =>
                      onUpdate(index, { photo_media_id })
                    }
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-lg font-semibold">
                        {item.nickname ||
                          item.full_name ||
                          `Partner ${index + 1}`}
                      </h2>
                      <Badge>{item.role_label || `Partner ${index + 1}`}</Badge>
                    </div>
                    {!item.photo_media_id && (
                      <p className="text-muted-foreground mt-1 text-xs">
                        Choose or upload {labels[index].portrait}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <Separator />

              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  label="Role"
                  list={listId}
                  required
                  value={item.role_label}
                  onChange={(role_label) => onUpdate(index, { role_label })}
                />
                <TextField
                  label="Nickname"
                  required
                  value={item.nickname}
                  onChange={(nickname) => onUpdate(index, { nickname })}
                />
              </div>

              <TextField
                label="Full name"
                required
                value={item.full_name}
                onChange={(full_name) => onUpdate(index, { full_name })}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  label="Social handle"
                  value={item.social_handle}
                  onChange={(social_handle) =>
                    onUpdate(index, { social_handle })
                  }
                />
                <TextField
                  label="Parent attribution"
                  value={item.parent_attribution}
                  onChange={(parent_attribution) =>
                    onUpdate(index, { parent_attribution })
                  }
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <PrototypeActionBar
        dirty={dirty}
        savedMessage={savedMessage}
        onSwap={onSwap}
        onSave={onSave}
        onCancel={onCancel}
      />
    </div>
  );
}

/**
 * Variant B: Tabbed Focus + Couple Preview Strip
 * Compact couple overview strip at top with swap order, plus line tabs
 * to focus on one partner at a time in a spacious 2-column layout.
 */
function VariantB({
  rows,
  labels,
  listId,
  media,
  dirty,
  savedMessage,
  onUpdate,
  onSwap,
  onSave,
  onCancel,
}: VariantProps) {
  const [activeTab, setActiveTab] = useState('0');

  return (
    <div className="flex flex-col gap-6 pb-16">
      {/* Couple Summary Strip */}
      <div className="bg-muted/40 flex flex-wrap items-center justify-between gap-4 rounded-xl border px-4 py-3">
        <div className="flex flex-wrap items-center gap-4">
          {rows.map((item, index) => (
            <button
              key={index}
              type="button"
              onClick={() => setActiveTab(String(index))}
              className={`flex items-center gap-3 rounded-lg px-2.5 py-1.5 text-left transition-colors ${
                activeTab === String(index)
                  ? 'bg-background ring-border shadow-xs ring-1'
                  : 'hover:bg-background/60'
              }`}>
              <PartnerAvatarPreview
                partner={item}
                media={media}
                fallbackLabel={`Partner ${index + 1}`}
              />
              <div>
                <div className="text-sm font-medium">
                  {item.nickname || item.full_name || `Partner ${index + 1}`}
                </div>
                <div className="text-muted-foreground text-xs">
                  {item.role_label || `Partner ${index + 1}`}
                </div>
              </div>
            </button>
          ))}
        </div>

        <Button type="button" variant="outline" size="sm" onClick={onSwap}>
          <ArrowLeftRight className="size-3.5" />
          Swap order
        </Button>
      </div>

      {/* Line Tabs for Focused Editing */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          if (v) setActiveTab(v);
        }}
        className="w-full">
        <TabsList variant="line" className="w-full justify-start border-b">
          {rows.map((item, index) => (
            <TabsTrigger key={index} value={String(index)}>
              Partner {index + 1}
              {item.nickname ? ` · ${item.nickname}` : ''}
            </TabsTrigger>
          ))}
        </TabsList>

        {rows.map((item, index) => (
          <TabsContent key={index} value={String(index)} className="pt-5">
            <Card>
              <CardContent className="grid gap-8 md:grid-cols-[240px_1fr]">
                {/* Portrait Column */}
                <div className="flex flex-col gap-3">
                  <div>
                    <h3 className="text-sm font-medium">Portrait</h3>
                    <p className="text-muted-foreground text-xs">
                      Shown in the Couple Intro section on your invitation.
                    </p>
                  </div>
                  <Photo
                    media={media}
                    category="partner"
                    label={labels[index].portrait}
                    id={item.photo_media_id}
                    onChange={(photo_media_id) =>
                      onUpdate(index, { photo_media_id })
                    }
                  />
                </div>

                {/* Form Fields Column */}
                <div className="flex flex-col gap-5">
                  <div className="space-y-4">
                    <h3 className="text-sm font-medium">Identity</h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <TextField
                        label="Role"
                        list={listId}
                        required
                        value={item.role_label}
                        onChange={(role_label) =>
                          onUpdate(index, { role_label })
                        }
                      />
                      <TextField
                        label="Nickname"
                        required
                        value={item.nickname}
                        onChange={(nickname) => onUpdate(index, { nickname })}
                      />
                    </div>
                    <TextField
                      label="Full name"
                      required
                      value={item.full_name}
                      onChange={(full_name) => onUpdate(index, { full_name })}
                    />
                  </div>

                  <Separator />

                  <div className="space-y-4">
                    <h3 className="text-sm font-medium">
                      Details &amp; Family
                    </h3>
                    <TextField
                      label="Parent attribution"
                      value={item.parent_attribution}
                      onChange={(parent_attribution) =>
                        onUpdate(index, { parent_attribution })
                      }
                    />
                    <TextField
                      label="Social handle"
                      value={item.social_handle}
                      onChange={(social_handle) =>
                        onUpdate(index, { social_handle })
                      }
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>

      <PrototypeActionBar
        dirty={dirty}
        savedMessage={savedMessage}
        onSwap={onSwap}
        onSave={onSave}
        onCancel={onCancel}
      />
    </div>
  );
}

/**
 * Variant C: Flat Editorial Sections
 * Zero cards — pure flat canvas with horizontal 1/3 + 2/3 split rows
 * separated by hairlines (Linear / Stripe settings style).
 */
function VariantC({
  rows,
  labels,
  listId,
  media,
  dirty,
  savedMessage,
  onUpdate,
  onSave,
  onCancel,
}: VariantProps) {
  return (
    <div className="flex flex-col gap-8 pb-16">
      {rows.map((item, index) => (
        <div key={index} className="flex flex-col gap-8">
          <div className="grid gap-6 md:grid-cols-[260px_1fr]">
            {/* Left Meta + Portrait */}
            <div className="flex flex-col gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold">
                    Partner {index + 1}
                  </h2>
                  {item.role_label && (
                    <Badge variant="outline" className="text-xs font-normal">
                      {item.role_label}
                    </Badge>
                  )}
                </div>
                <p className="text-muted-foreground mt-1 text-sm">
                  Name, role, family attribution, and portrait for{' '}
                  {item.nickname || `Partner ${index + 1}`}.
                </p>
              </div>

              <Photo
                media={media}
                category="partner"
                label={labels[index].portrait}
                id={item.photo_media_id}
                onChange={(photo_media_id) =>
                  onUpdate(index, { photo_media_id })
                }
              />
            </div>

            {/* Right Fields */}
            <div className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  label="Role"
                  list={listId}
                  required
                  value={item.role_label}
                  onChange={(role_label) => onUpdate(index, { role_label })}
                />
                <TextField
                  label="Nickname"
                  required
                  value={item.nickname}
                  onChange={(nickname) => onUpdate(index, { nickname })}
                />
              </div>

              <TextField
                label="Full name"
                required
                value={item.full_name}
                onChange={(full_name) => onUpdate(index, { full_name })}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  label="Social handle"
                  value={item.social_handle}
                  onChange={(social_handle) =>
                    onUpdate(index, { social_handle })
                  }
                />
                <TextField
                  label="Parent attribution"
                  value={item.parent_attribution}
                  onChange={(parent_attribution) =>
                    onUpdate(index, { parent_attribution })
                  }
                />
              </div>
            </div>
          </div>

          <Separator />
        </div>
      ))}

      <PrototypeActionBar
        dirty={dirty}
        savedMessage={savedMessage}
        onSwap={onSwap}
        onSave={onSave}
        onCancel={onCancel}
      />
    </div>
  );
}

export function PartnersPrototype({
  partners: raw,
  media,
}: {
  partners: Tables<'weddings'>['partners'];
  media: Media;
}) {
  const searchParams = useSearchParams();
  const variant = searchParams.get('variant') ?? 'A';
  const listId = useId();

  const emptyCouple: Partner[] = [
    { full_name: '', nickname: '', role_label: 'Partner' },
    { full_name: '', nickname: '', role_label: 'Partner' },
  ];
  const parsed =
    Array.isArray(raw) && raw.length === 0
      ? ({ success: true, data: emptyCouple } as const)
      : partnersSchema.safeParse(raw);

  const initial = parsed.success ? parsed.data : emptyCouple;
  const [saved, setSaved] = useMediaDraft(initial, prunePortraits);
  const [rows, setRows] = useMediaDraft(initial, prunePortraits);
  const [savedMessage, setSavedMessage] = useState('');

  const labels = derivePartnerLabels(rows);
  const dirty = rows.some((row, index) => !samePartner(row, saved[index]));

  function handleUpdate(index: number, fields: Partial<Partner>) {
    setSavedMessage('');
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...fields } : row)),
    );
  }

  function handleSwap() {
    setSavedMessage('');
    setRows((prev) => (prev.length === 2 ? [prev[1], prev[0]] : prev));
  }

  function handleSave() {
    setSaved(rows);
    setSavedMessage('Couple saved (prototype — in memory only)');
  }

  function handleCancel() {
    setRows(saved);
    setSavedMessage('');
  }

  const sharedProps: VariantProps = {
    rows,
    labels,
    listId,
    media,
    dirty,
    savedMessage,
    onUpdate: handleUpdate,
    onSwap: handleSwap,
    onSave: handleSave,
    onCancel: handleCancel,
  };

  return (
    <>
      <datalist id={listId}>
        {ROLE_SUGGESTIONS.map((role) => (
          <option key={role} value={role} />
        ))}
      </datalist>

      {variant === 'B' ? (
        <VariantB {...sharedProps} />
      ) : variant === 'C' ? (
        <VariantC {...sharedProps} />
      ) : (
        <VariantA {...sharedProps} />
      )}

      <PrototypeSwitcher variants={VARIANTS} current={variant} />
    </>
  );
}
