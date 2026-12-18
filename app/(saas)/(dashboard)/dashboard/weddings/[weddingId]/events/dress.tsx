import { photoIds } from '@/lib/events/schema';
import { useLayoutEffect, useRef, useState } from 'react';
import {
  ColorPicker,
  ColorPickerInput,
  ColorPickerSwatch,
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerSlider,
  ColorPickerSliderThumb,
} from '@ui-sdk/react/color-picker';
import { MediaUpload, useMediaDraft } from '@/components/media-upload';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { dress, labels, type Dress } from '@/lib/events/schema';
import { Text } from './fields';
import type { Save } from './types';

type Props = {
  save: Save;
  initial: unknown;
  event?: string;
  id: string;
  urls: Record<string, string>;
};
const en = {
  venue: 'Venue',
  rundown: 'Rundown',
  information: 'Information',
  dress_code: 'Dress Code',
  for_women: 'For Women',
  for_men: 'For Men',
  how_to_travel: 'How to Travel',
};
const translations = {
  venue: 'Lokasi',
  rundown: 'Susunan Acara',
  information: 'Informasi',
  dress_code: 'Kode Busana',
  for_women: 'Untuk Wanita',
  for_men: 'Untuk Pria',
  how_to_travel: 'Cara Menuju Lokasi',
};
export function Labels({
  save,
  initial,
  locale,
}: {
  save: Save;
  initial: unknown;
  locale: string;
}) {
  const data = labels.safeParse(initial);
  if (!data.success)
    return <p role="alert">Check saved labels before editing.</p>;
  const fallback = locale === 'id' ? translations : en;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save({
          kind: 'labels',
          value: Object.fromEntries(new FormData(e.currentTarget)),
        });
      }}>
      <FieldGroup>
        <h3>Event labels</h3>
        {(Object.keys(en) as (keyof typeof en)[]).map((key) => (
          <Text
            key={key}
            label={en[key]}
            name={key}
            placeholder={fallback[key]}
            defaultValue={data.data[key]}
          />
        ))}
        <Button type="submit">Save labels</Button>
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
          key={ids[index]}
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
export function Attire({ initial, event, save, id, urls }: Props) {
  const [custom, toggle] = useState(() => !event || initial !== null);
  const [data, set] = useMediaDraft<Dress | undefined>(
    () => {
      const value = dress.safeParse(initial ?? { color_palette: [] }).data;
      if (!value) return;
      return { title: '', summary: '', ...value };
    },
    (draft, removed) => {
      if (!draft) return;
      const next = { ...draft };
      for (const key of ['women', 'men'] as const) {
        const group = draft[key];
        if (group)
          next[key] = {
            ...group,
            photo_media_ids: group.photo_media_ids.filter(
              (id) => !removed.has(id),
            ),
          };
      }
      return next;
    },
  );
  const latest = useRef<Dress | undefined>(undefined);
  useLayoutEffect(() => {
    latest.current = custom ? data : undefined;
    return () => {
      latest.current = undefined;
    };
  }, [custom, data]);
  if (!data) return <p role="alert">Invalid dress code. Editing disabled.</p>;
  function commit(value: Dress | null) {
    save({ kind: 'dress', event, value });
  }
  return (
    <FieldGroup>
      {event && (
        <Field orientation="horizontal">
          <Checkbox
            id="custom"
            checked={custom}
            onCheckedChange={(v) => toggle(v === true)}
          />
          <FieldLabel htmlFor="custom">Customize for this Event</FieldLabel>
        </Field>
      )}
      {custom ? (
        <>
          <Text
            label="Dress code title"
            value={data.title}
            onChange={(e) => set({ ...data, title: e.target.value })}
          />
          <Text
            label="Summary"
            value={data.summary}
            onChange={(e) => set({ ...data, summary: e.target.value })}
          />
          <Palette
            colors={data.color_palette}
            set={(color_palette) => set({ ...data, color_palette })}
          />
          {(['women', 'men'] as const).map((key) => {
            const group = data[key] ?? { photo_media_ids: [] };
            const ids = group.photo_media_ids;
            function change(edit: (photos: string[]) => string[]) {
              const draft = latest.current;
              if (!draft) return;
              const current = draft[key];
              const photo_media_ids = edit(current?.photo_media_ids ?? []);
              const next = { ...draft, [key]: { ...current, photo_media_ids } };
              latest.current = next;
              set(next);
              commit(next);
            }
            const label = { women: 'For Women', men: 'For Men' }[key];
            return (
              <FieldGroup key={key}>
                <Text
                  label={label}
                  value={group.description ?? ''}
                  onChange={(e) =>
                    set({
                      ...data,
                      [key]: { ...group, description: e.target.value },
                    })
                  }
                />
                {ids.map((asset, i) => (
                  <div
                    key={asset}
                    className="flex flex-wrap items-center gap-2">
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
                      variant="outline"
                      onClick={() =>
                        change((photos) => photos.filter((x) => asset !== x))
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
                      change((photos) => [...photos, asset.id])
                    }
                  />
                )}
              </FieldGroup>
            );
          })}
          <Button onClick={() => commit(data)}>Save dress code</Button>
        </>
      ) : (
        <Button
          onClick={() => {
            if (
              !initial ||
              confirm('Remove custom dress code and inspiration photos?')
            ) {
              commit(null);
              set({ color_palette: [] });
            }
          }}>
          Use Wedding default
        </Button>
      )}
    </FieldGroup>
  );
}
