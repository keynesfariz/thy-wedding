import { useId, useState } from 'react';
import {
  ColorPicker,
  ColorPickerInput,
  ColorPickerSwatch,
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerSlider,
  ColorPickerSliderThumb,
} from '@ui-sdk/react/color-picker';
import { MediaUpload } from '@/components/media-upload';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { photoIds, type Dress } from '@/lib/events/schema';
import {
  DEFAULT_EVENT_LABELS,
  EVENT_LABEL_KEYS,
  resolveEventLabels,
  type EventLabelsDraft,
} from '@/lib/events/labels';
import { Text } from './fields';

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

function Palette({
  colors,
  set,
}: {
  colors: string[];
  set: (value: string[]) => void;
}) {
  const [ids, setIds] = useState(() => colors.map((_, i) => String(i)));
  return (
    <>
      {colors.map((color, index) => (
        <ColorPicker
          key={ids[index] ?? String(index)}
          aria-label={'Color ' + (index + 1)}
          format="hex"
          value={color}
          onValueChange={(value) =>
            set(colors.map((c, i) => (index === i ? value : c)))
          }
          className="flex flex-col gap-3">
          <ColorPickerArea className="relative h-20 bg-(image:--color-area-background)">
            <ColorPickerAreaThumb className="border-background size-4 rounded-full border-2 bg-(--color-picker-color)" />
          </ColorPickerArea>
          <ColorPickerSlider
            channel="hue"
            className="relative h-4 bg-(image:--color-slider-background)">
            <ColorPickerSliderThumb className="border-background size-4 rounded-full border-2 bg-(--color-picker-color)" />
          </ColorPickerSlider>
          <div className="flex items-center gap-3">
            <ColorPickerSwatch className="size-8 bg-(--color-picker-color)" />
            <ColorPickerInput
              aria-label={'Hex color ' + (index + 1)}
              className="w-28 border p-2"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            aria-label={'Remove color ' + (index + 1)}
            onClick={() => {
              setIds(ids.filter((_, i) => i !== index));
              set(colors.filter((_, i) => i !== index));
            }}>
            Remove color
          </Button>
        </ColorPicker>
      ))}
      <Button
        type="button"
        disabled={colors.length >= 6}
        variant="outline"
        onClick={() => {
          setIds([...ids, crypto.randomUUID()]);
          set([...colors, '#c99882']);
        }}>
        Add color
      </Button>
    </>
  );
}

type DressUpdater = Dress | null | ((prev: Dress | null) => Dress | null);

function PhotoGroup({
  groupKey,
  data,
  onChange,
  id,
  urls,
}: {
  groupKey: 'women' | 'men';
  data: Dress;
  onChange: (next: DressUpdater) => void;
  id: string;
  urls: Record<string, string>;
}) {
  const group = data[groupKey] ?? { photo_media_ids: [] };
  const ids = group.photo_media_ids;
  const label = groupKey === 'women' ? 'For Women' : 'For Men';

  function updatePhotos(edit: (photos: string[]) => string[]) {
    onChange((prev) => {
      const current = prev ?? { title: '', summary: '', color_palette: [] };
      const currentGroup = current[groupKey] ?? { photo_media_ids: [] };
      return {
        ...current,
        [groupKey]: {
          ...currentGroup,
          photo_media_ids: edit(currentGroup.photo_media_ids),
        },
      };
    });
  }

  return (
    <FieldGroup>
      <Text
        label={label}
        value={group.description ?? ''}
        onChange={(e) => {
          const description = e.target.value;
          onChange((prev) => {
            const current = prev ?? {
              title: '',
              summary: '',
              color_palette: [],
            };
            const currentGroup = current[groupKey] ?? { photo_media_ids: [] };
            return {
              ...current,
              [groupKey]: { ...currentGroup, description },
            };
          });
        }}
      />
      {ids.map((asset, i) => (
        <div key={asset} className="flex flex-wrap items-center gap-2">
          {urls[asset] && (
            <picture>
              <img
                src={urls[asset]}
                alt={label + ' inspiration ' + (i + 1)}
                className="size-24 object-cover"
              />
            </picture>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              updatePhotos((photos) => photos.filter((x) => asset !== x))
            }>
            Detach photo
          </Button>
        </div>
      ))}
      {ids.length < 3 && (
        <MediaUpload
          weddingId={id}
          category="dress_code"
          exclude={photoIds(data)}
          label={'Photo ' + label}
          onUploaded={(asset) =>
            updatePhotos((photos) => [...photos, asset.id])
          }
        />
      )}
    </FieldGroup>
  );
}

export function Attire({
  draft,
  saved,
  defaults,
  onChange,
  dirty,
  onSave,
  event,
  id,
  urls,
  invalid = false,
}: {
  draft: Dress | null;
  saved: Dress | null;
  defaults?: Dress | null;
  onChange: (next: DressUpdater) => void;
  dirty: boolean;
  onSave: () => void;
  event?: string;
  id: string;
  urls: Record<string, string>;
  invalid?: boolean;
}) {
  const customId = useId();
  if (invalid) return <p role="alert">Invalid dress code. Editing disabled.</p>;

  const active =
    draft ?? (event ? null : { title: '', summary: '', color_palette: [] });
  const custom = active !== null;

  function toggleCustom(checked: boolean) {
    if (checked) {
      onChange(
        defaults
          ? structuredClone(defaults)
          : { title: '', summary: '', color_palette: [] },
      );
      return;
    }
    onChange(null);
  }

  return (
    <FieldGroup>
      {event && (
        <Field orientation="horizontal">
          <Checkbox
            id={customId}
            checked={custom}
            onCheckedChange={(v) => toggleCustom(v === true)}
          />
          <FieldLabel htmlFor={customId}>Customize for this Event</FieldLabel>
        </Field>
      )}
      {active ? (
        <>
          <Text
            label="Dress code title"
            value={active.title ?? ''}
            onChange={(e) => onChange({ ...active, title: e.target.value })}
          />
          <Text
            label="Summary"
            value={active.summary ?? ''}
            onChange={(e) => onChange({ ...active, summary: e.target.value })}
          />
          <Palette
            colors={active.color_palette}
            set={(color_palette) => onChange({ ...active, color_palette })}
          />
          {(['women', 'men'] as const).map((groupKey) => (
            <PhotoGroup
              key={groupKey}
              groupKey={groupKey}
              data={active}
              onChange={onChange}
              id={id}
              urls={urls}
            />
          ))}
          <div className="flex justify-end border-t pt-4">
            <Button type="button" disabled={!dirty} onClick={onSave}>
              Save dress code
            </Button>
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-muted-foreground text-sm">
            Uses the default dress code from General Settings.
          </p>
          {dirty && (
            <div className="flex justify-end border-t pt-4">
              <Button
                type="button"
                onClick={() => {
                  if (
                    !saved ||
                    confirm('Remove custom dress code and inspiration photos?')
                  ) {
                    onSave();
                  }
                }}>
                Use Wedding default
              </Button>
            </div>
          )}
        </div>
      )}
    </FieldGroup>
  );
}
