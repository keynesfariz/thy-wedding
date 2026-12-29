import { useId, useMemo, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { MediaPickerDialog } from '@/components/media-picker';
import { useStorage } from '@/components/media-storage';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { photoIds, type Dress } from '@/lib/events/schema';
import {
  DEFAULT_EVENT_LABELS,
  EVENT_LABEL_KEYS,
  resolveEventLabels,
  type EventLabelsDraft,
} from '@/lib/events/labels';
import { Text } from './fields';

const MAX_COLORS = 6;
const MAX_PHOTOS = 3;
const EMPTY_DRESS: Dress = { title: '', summary: '', color_palette: [] };
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const GROUPS = [
  { key: 'women', label: 'For Women' },
  { key: 'men', label: 'For Men' },
] as const;

type GroupKey = (typeof GROUPS)[number]['key'];
type DressUpdater = Dress | null | ((prev: Dress | null) => Dress | null);

function cloneDress(source?: Dress | null): Dress {
  return source
    ? structuredClone(source)
    : { ...EMPTY_DRESS, color_palette: [] };
}

function hasDressContent(code: Dress): boolean {
  return Boolean(
    code.title?.trim() ||
    code.summary?.trim() ||
    code.color_palette.length ||
    code.women?.description?.trim() ||
    code.women?.photo_media_ids.length ||
    code.men?.description?.trim() ||
    code.men?.photo_media_ids.length,
  );
}

export function Labels({
  value,
  onChange,
  onSave,
  dirty,
  locale,
  invalid = false,
}: {
  value: EventLabelsDraft;
  onChange: (next: EventLabelsDraft) => void;
  onSave: () => void;
  dirty: boolean;
  locale: string;
  invalid?: boolean;
}) {
  if (invalid) return <p role="alert">Check saved labels before editing.</p>;

  const fallback =
    locale === 'id' ? DEFAULT_EVENT_LABELS.id : DEFAULT_EVENT_LABELS.en;
  const resolved = resolveEventLabels(locale, value);
  const languageName = locale === 'id' ? 'Indonesian' : 'English';

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}>
      <FieldGroup className="gap-4">
        <p className="text-muted-foreground text-sm">
          All events use these headings. Clear a field to use the {languageName}{' '}
          label.
        </p>
        {EVENT_LABEL_KEYS.map((key) => (
          <div
            key={key}
            className="grid items-end gap-1 sm:grid-cols-2 sm:gap-5">
            <Text
              label={DEFAULT_EVENT_LABELS.en[key]}
              name={key}
              placeholder={fallback[key]}
              value={value[key] ?? ''}
              onChange={(e) => onChange({ ...value, [key]: e.target.value })}
            />
            <p className="py-2 text-sm">
              <span className="text-muted-foreground">Guests see </span>
              <strong>{resolved[key]}</strong>
            </p>
          </div>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <Button type="button" variant="outline" onClick={() => onChange({})}>
            Reset all labels
          </Button>
          <Button type="submit" disabled={!dirty}>
            Save labels
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}

function PalettePreview({ colors }: { colors: string[] }) {
  if (!colors.length) return null;
  return (
    <div
      aria-label="Color palette"
      className="flex flex-wrap items-center gap-2">
      {colors.map((color, index) => (
        <span
          key={`${color}-${index}`}
          title={color}
          aria-label={color}
          className="size-8 rounded-full border"
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
  );
}

function PaletteEditor({
  colors,
  onChange,
}: {
  colors: string[];
  onChange: (value: string[]) => void;
}) {
  const [ids, setIds] = useState(() => colors.map((_, i) => String(i)));

  function updateAt(index: number, value: string) {
    onChange(colors.map((c, i) => (index === i ? value : c)));
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">Color palette</span>
        <span className="text-muted-foreground text-xs tabular-nums">
          {colors.length} of {MAX_COLORS} colors
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {colors.map((color, index) => (
          <div
            key={ids[index] ?? String(index)}
            className="flex items-center gap-1.5 rounded-lg border px-2 py-1">
            <Input
              type="color"
              aria-label={`Color ${index + 1}`}
              value={HEX_COLOR.test(color) ? color : '#000000'}
              onChange={(e) => updateAt(index, e.target.value)}
              className="size-7 cursor-pointer border-0 p-0"
            />
            <Input
              aria-label={`Hex color ${index + 1}`}
              value={color}
              onChange={(e) => updateAt(index, e.target.value)}
              className="h-7 w-20 px-1.5 font-mono text-xs"
            />
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label={`Remove color ${index + 1}`}
              onClick={() => {
                setIds((prev) => prev.filter((_, i) => i !== index));
                onChange(colors.filter((_, i) => i !== index));
              }}>
              <X />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={colors.length >= MAX_COLORS}
          onClick={() => {
            setIds((prev) => [...prev, crypto.randomUUID()]);
            onChange([...colors, '#c99882']);
          }}>
          <Plus data-icon="inline-start" />
          Add color
        </Button>
      </div>
    </div>
  );
}

function PhotoThumb({
  src,
  alt,
  index,
}: {
  src?: string;
  alt: string;
  index: number;
}) {
  if (!src) {
    return (
      <div className="bg-muted flex h-28 w-22 items-center justify-center rounded-lg border text-xs">
        Photo {index + 1}
      </div>
    );
  }
  return (
    <picture>
      <img
        src={src}
        alt={alt}
        className="h-28 w-22 rounded-lg border object-cover"
      />
    </picture>
  );
}

function PreviewPhotoGroup({
  label,
  group,
  urls,
}: {
  label: string;
  group?: Dress['women'];
  urls: Record<string, string>;
}) {
  const ids = group?.photo_media_ids ?? [];
  if (!group?.description?.trim() && ids.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <strong className="text-sm font-medium">{label}</strong>
      {group?.description && (
        <p className="text-muted-foreground text-sm">{group.description}</p>
      )}
      {ids.length > 0 && (
        <div
          aria-label={`${label} inspiration`}
          className="flex flex-wrap gap-2">
          {ids.map((asset, i) => (
            <PhotoThumb
              key={asset}
              src={urls[asset]}
              alt={`${label} inspiration ${i + 1}`}
              index={i}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function EditablePhotoGroup({
  groupKey,
  label,
  data,
  onChange,
  id,
  urls,
}: {
  groupKey: GroupKey;
  label: string;
  data: Dress;
  onChange: (next: DressUpdater) => void;
  id: string;
  urls: Record<string, string>;
}) {
  const { images } = useStorage();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [localUrls, setLocalUrls] = useState<Record<string, string>>({});
  const gridRef = useRef<HTMLDivElement>(null);

  const group = data[groupKey] ?? { photo_media_ids: [] };
  const ids = group.photo_media_ids;
  const remaining = MAX_PHOTOS - ids.length;
  const storageUrls = useMemo(
    () => new Map(images.map((img) => [img.id, img.url])),
    [images],
  );

  function updateGroup(
    edit: (current: NonNullable<Dress['women']>) => NonNullable<Dress['women']>,
  ) {
    onChange((prev) => {
      const current = prev ?? { ...EMPTY_DRESS, color_palette: [] };
      const currentGroup = current[groupKey] ?? { photo_media_ids: [] };
      return { ...current, [groupKey]: edit(currentGroup) };
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <Text
        label={label}
        value={group.description ?? ''}
        onChange={(e) => {
          const description = e.target.value;
          updateGroup((current) => ({ ...current, description }));
        }}
      />
      <p
        className="text-muted-foreground text-sm tabular-nums"
        aria-live="polite">
        {ids.length} of {MAX_PHOTOS} photos
      </p>
      <div
        ref={gridRef}
        tabIndex={-1}
        aria-label={`${label} inspiration`}
        className="flex flex-wrap gap-2">
        {ids.map((asset, i) => (
          <div key={asset} className="relative">
            <PhotoThumb
              src={urls[asset] ?? localUrls[asset] ?? storageUrls.get(asset)}
              alt={`${label} inspiration ${i + 1}`}
              index={i}
            />
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label={`Remove ${label} photo ${i + 1}`}
              className="bg-background/90 absolute top-1 right-1"
              onClick={() =>
                updateGroup((current) => ({
                  ...current,
                  photo_media_ids: current.photo_media_ids.filter(
                    (x) => x !== asset,
                  ),
                }))
              }>
              <X />
            </Button>
          </div>
        ))}
      </div>
      {remaining > 0 && (
        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={`Add photos · ${label}`}
            onClick={() => setPickerOpen(true)}>
            <Plus data-icon="inline-start" />
            Add photos
          </Button>
          <MediaPickerDialog
            open={pickerOpen}
            onOpenChange={setPickerOpen}
            weddingId={id}
            category="dress_code"
            exclude={photoIds(data)}
            multiple
            maxSelect={remaining}
            backLabel="Back"
            title={`Add photos · ${label}`}
            description={`Choose up to ${remaining} ${remaining === 1 ? 'photo' : 'photos'} for ${label}.`}
            onConfirm={(selected) => {
              setLocalUrls((prev) => ({
                ...prev,
                ...Object.fromEntries(selected.map((img) => [img.id, img.url])),
              }));
              const chosenIds = selected.map((img) => img.id);
              const nextCount = Math.min(
                MAX_PHOTOS,
                ids.length + chosenIds.length,
              );
              updateGroup((current) => ({
                ...current,
                photo_media_ids: [
                  ...current.photo_media_ids,
                  ...chosenIds,
                ].slice(0, MAX_PHOTOS),
              }));
              if (nextCount >= MAX_PHOTOS) {
                queueMicrotask(() => {
                  gridRef.current?.querySelector('button')?.focus();
                });
              }
            }}
          />
        </div>
      )}
    </div>
  );
}

function InheritedPreview({
  defaults,
  urls,
}: {
  defaults?: Dress | null;
  urls: Record<string, string>;
}) {
  const preview = defaults ?? EMPTY_DRESS;
  if (!hasDressContent(preview)) {
    return (
      <p className="text-muted-foreground text-sm">
        No default dress code configured in General Settings yet.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {(preview.title || preview.summary) && (
        <div className="flex flex-col gap-1">
          {preview.title && (
            <h3 className="text-base font-semibold">{preview.title}</h3>
          )}
          {preview.summary && (
            <p className="text-muted-foreground text-sm">{preview.summary}</p>
          )}
        </div>
      )}
      <PalettePreview colors={preview.color_palette} />
      <div className="grid gap-6 sm:grid-cols-2">
        {GROUPS.map(({ key, label }) => (
          <PreviewPhotoGroup
            key={key}
            label={label}
            group={preview[key]}
            urls={urls}
          />
        ))}
      </div>
    </div>
  );
}

function DressEditor({
  active,
  onChange,
  dirty,
  onSave,
  scopeText,
  id,
  urls,
}: {
  active: Dress;
  onChange: (next: DressUpdater) => void;
  dirty: boolean;
  onSave: () => void;
  scopeText: string;
  id: string;
  urls: Record<string, string>;
}) {
  const summaryId = useId();
  return (
    <>
      <Text
        label="Dress code title"
        value={active.title ?? ''}
        onChange={(e) => onChange({ ...active, title: e.target.value })}
      />
      <Field>
        <FieldLabel htmlFor={summaryId}>Summary</FieldLabel>
        <Textarea
          id={summaryId}
          rows={3}
          value={active.summary ?? ''}
          onChange={(e) => onChange({ ...active, summary: e.target.value })}
        />
      </Field>
      <PaletteEditor
        colors={active.color_palette}
        onChange={(color_palette) => onChange({ ...active, color_palette })}
      />
      <div className="grid gap-6 sm:grid-cols-2">
        {GROUPS.map(({ key, label }) => (
          <EditablePhotoGroup
            key={key}
            groupKey={key}
            label={label}
            data={active}
            onChange={onChange}
            id={id}
            urls={urls}
          />
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <p className="text-muted-foreground text-sm">{scopeText}</p>
        <Button type="button" disabled={!dirty} onClick={onSave}>
          Save dress code
        </Button>
      </div>
    </>
  );
}

export function Attire({
  draft,
  defaults,
  onChange,
  dirty,
  onSave,
  event,
  scope = 'Default dress code for all events.',
  id,
  urls,
  invalid = false,
}: {
  draft: Dress | null;
  saved?: Dress | null;
  defaults?: Dress | null;
  onChange: (next: DressUpdater) => void;
  dirty: boolean;
  onSave: () => void;
  event?: string;
  scope?: string;
  id: string;
  urls: Record<string, string>;
  invalid?: boolean;
}) {
  if (invalid) return <p role="alert">Invalid dress code. Editing disabled.</p>;

  const active =
    draft ?? (event ? null : { ...EMPTY_DRESS, color_palette: [] });

  if (!active) {
    return (
      <FieldGroup className="gap-5">
        <div className="bg-muted flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
          <p className="min-w-36 flex-1 text-sm font-medium">
            Uses the default dress code from General Settings.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => onChange(cloneDress(defaults))}>
            Customize for this event
          </Button>
        </div>
        <InheritedPreview defaults={defaults} urls={urls} />
        {dirty && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <p className="text-muted-foreground text-sm">{scope}</p>
            <Button type="button" onClick={onSave}>
              Restore default dress code
            </Button>
          </div>
        )}
      </FieldGroup>
    );
  }

  return (
    <FieldGroup className="gap-5">
      <div className="bg-muted flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
        <p className="min-w-36 flex-1 text-sm font-medium">{scope}</p>
        {event && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (!dirty || confirm('Discard unsaved dress code changes?')) {
                onChange(null);
              }
            }}>
            Use default dress code
          </Button>
        )}
      </div>
      <DressEditor
        active={active}
        onChange={onChange}
        dirty={dirty}
        onSave={onSave}
        scopeText={scope}
        id={id}
        urls={urls}
      />
    </FieldGroup>
  );
}
