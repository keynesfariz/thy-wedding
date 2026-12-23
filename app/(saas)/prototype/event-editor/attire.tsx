import { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
  SheetDescription,
  SheetClose,
} from '@/components/ui/sheet';
import { Control, Commit, focusOn } from './controls';
import { groups, preview, type Dress, type Labels, type Group } from './sample';

const photoLimit = 3;
type Assets = {
  photos: Record<string, string>;
  add: (name: string, url: string) => void;
};
function Picker({
  assets,
  used,
  limit,
  label,
  accept,
}: {
  assets: Assets;
  used: string[];
  limit: number;
  label: string;
  accept: (names: string[]) => void;
}) {
  const [chosen, pick] = useState<string[]>([]);
  const [open, show] = useState(false);
  function toggle(name: string) {
    pick(
      chosen.includes(name)
        ? chosen.filter((n) => n !== name)
        : [...chosen, name],
    );
  }
  function upload(file?: File) {
    if (!file) return;
    const name = file.name + ' · ' + Object.keys(assets.photos).length;
    assets.add(name, URL.createObjectURL(file));
    if (chosen.length < limit) pick([...chosen, name]);
  }
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        show(next);
        pick([]);
      }}>
      <SheetTrigger
        render={
          <Button variant="outline" aria-label={'Add photos · ' + label} />
        }>
        <Plus data-icon="inline-start" />
        Add photos
      </SheetTrigger>
      <SheetContent className="data-[side=right]:w-full motion-reduce:transition-none">
        <SheetHeader>
          <SheetTitle>Saved images</SheetTitle>
          <SheetDescription>
            {label} · {chosen.length} of {limit} selected
          </SheetDescription>
        </SheetHeader>
        <div className="grid gap-4 overflow-y-auto px-5">
          <ControlUpload upload={upload} />
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(assets.photos)
              .filter(([name]) => !used.includes(name))
              .map(([name, url]) => {
                const on = chosen.includes(name);
                return (
                  <Button
                    key={name}
                    variant="thumbnail"
                    aria-label={name}
                    aria-pressed={on}
                    disabled={!on && chosen.length >= limit}
                    onClick={() => toggle(name)}
                    className="aria-pressed:ring-primary relative aspect-4/5 h-auto min-w-0 overflow-hidden rounded-lg p-0 aria-pressed:ring-2">
                    <picture className="w-full">
                      <img
                        className="aspect-4/5 w-full object-cover"
                        alt={name}
                        src={url}
                      />
                    </picture>
                    {on && (
                      <span className="bg-primary text-primary-foreground absolute top-1 right-1 rounded-full p-1">
                        <Check />
                      </span>
                    )}
                  </Button>
                );
              })}
          </div>
        </div>
        <SheetFooter>
          <Button
            disabled={!chosen.length}
            onClick={() => {
              accept(chosen);
              show(false);
            }}>
            {chosen.length > 1
              ? 'Use ' + chosen.length + ' images'
              : 'Use image'}
          </Button>
          <SheetClose render={<Button variant="outline" />}>Back</SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
function ControlUpload({ upload }: { upload: (file?: File) => void }) {
  return (
    <label className="grid gap-2">
      Upload · kept in this tab only
      <Input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => upload(e.target.files?.[0])}
      />
    </label>
  );
}
type Props = {
  draft: Dress | null;
  defaults: Dress;
  assets: Assets;
  labels: Labels;
  change: (d: Dress | null) => void;
  save: () => void;
  dirty: boolean;
  scope: string;
  global: boolean;
};
function Inspiration({
  draft,
  defaults,
  labels,
  change,
  assets,
  group,
}: { group: Group } & Props) {
  const dress = draft ?? defaults;
  const { description, photos } = dress[group];
  const label = labels[group];
  function update(next: string[]) {
    if (next.length <= photoLimit)
      change({ ...dress, [group]: { description, photos: next } });
  }
  return (
    <div className="grid content-start gap-3">
      {draft ? (
        <Control
          label={label}
          value={description}
          change={(v) =>
            change({ ...dress, [group]: { description: v, photos } })
          }
        />
      ) : (
        <div>
          <strong>{label}</strong>
          <p>{description}</p>
        </div>
      )}
      {draft && (
        <p className="text-foreground/70 text-sm" aria-live="polite">
          {photos.length} of {photoLimit} photos
        </p>
      )}
      <div
        tabIndex={-1}
        id={group}
        aria-label={label + ' inspiration'}
        className="flex flex-wrap gap-2">
        {photos.map((name) => (
          <div key={name} className="relative">
            <picture>
              <img
                className="h-28 w-22 rounded-lg object-cover"
                src={assets.photos[name]}
                alt={name}
              />
            </picture>
            {draft && (
              <Button
                className="absolute top-1 right-1"
                variant="outline"
                size="icon-sm"
                aria-label={'Remove ' + name}
                onClick={() => update(photos.filter((n) => n !== name))}>
                <X />
              </Button>
            )}
          </div>
        ))}
      </div>
      {draft && photos.length < photoLimit && (
        <Picker
          label={label}
          limit={photoLimit - photos.length}
          assets={assets}
          used={groups.flatMap((g) => dress[g].photos)}
          accept={(names) => {
            const next = [...photos, ...names];
            update(next);
            if (next.length === photoLimit) focusOn('#' + group + ' button');
          }}
        />
      )}
    </div>
  );
}
function Palette({
  colors,
  change,
}: {
  colors: string[];
  change?: (colors: string[]) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {colors.map((color, i) => (
        <div key={i} className="flex items-center gap-1">
          {change ? (
            <>
              <Input
                aria-label={'Color ' + (i + 1)}
                className="size-9 cursor-pointer p-1"
                type="color"
                value={color}
                onChange={(e) =>
                  change(colors.map((c, j) => (j === i ? e.target.value : c)))
                }
              />
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={'Remove color ' + (i + 1)}
                onClick={() => change(colors.filter((_, j) => j !== i))}>
                <X />
              </Button>
            </>
          ) : (
            <span
              className="size-8 rounded-full border"
              title={color}
              style={{ backgroundColor: color }}
            />
          )}
        </div>
      ))}
      {change && colors.length < 6 && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => change([...colors, '#d8bd94'])}>
          Add color
        </Button>
      )}
    </div>
  );
}
export function Attire(props: Props) {
  const { draft, defaults, change, dirty, global, scope, save } = props;
  const { title, summary, colors } = draft ?? defaults;
  const target = global ? scope : scope + ' only';
  const custom = draft !== null;
  const action = custom ? 'Save dress code' : 'Restore default dress code';
  return (
    <FieldGroup className="gap-5 text-sm">
      <div className="bg-muted flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
        <p className="min-w-36 flex-1 font-medium">
          {custom
            ? target
            : 'Uses the default dress code from General Settings'}
        </p>
        {!global && (
          <Button
            variant="outline"
            onClick={() => {
              if (!dirty || confirm('Discard unsaved dress code changes?'))
                change(draft ? null : defaults);
            }}>
            {draft ? 'Use default dress code' : 'Customize for this event'}
          </Button>
        )}
      </div>
      {draft ? (
        <>
          <Control
            label="Dress code title"
            value={title}
            change={(t) => change({ ...draft, title: t })}
          />
          <Control
            label="Summary"
            value={summary}
            type="textarea"
            change={(v) => change({ ...draft, summary: v })}
          />
        </>
      ) : (
        <div>
          <h3 className="text-base font-semibold">{title}</h3>
          <p>{summary}</p>
        </div>
      )}
      <Palette
        colors={colors}
        change={
          draft ? (next) => change({ ...draft, colors: next }) : undefined
        }
      />
      <div className="grid gap-6 sm:grid-cols-2">
        {groups.map((group) => (
          <Inspiration key={group} group={group} {...props} />
        ))}
      </div>
      {dirty && (
        <Commit disabled={!dirty} scope={target} save={save} action={action} />
      )}
    </FieldGroup>
  );
}
export function LabelEditor({
  value,
  change,
  save,
  dirty,
}: {
  value: Partial<Labels>;
  change: (v: Partial<Labels>) => void;
  save: () => void;
  dirty: boolean;
}) {
  const fallback = preview({});
  const result = preview(value);
  return (
    <FieldGroup className="gap-4">
      <p className="text-sm">
        All events use these headings. Clear a field to use the Indonesian
        label.
      </p>
      {(Object.keys(fallback) as (keyof Labels)[]).map((key) => (
        <div key={key} className="grid items-end gap-1 sm:grid-cols-2 sm:gap-5">
          <Control
            label={preview({}, 'en')[key]}
            value={value[key] ?? ''}
            change={(v) => change({ ...value, [key]: v })}
            placeholder={fallback[key]}
          />
          <p className="py-2 text-sm">
            <span className="text-foreground/70">Guests see </span>
            <strong>{result[key]}</strong>
          </p>
        </div>
      ))}
      <Button variant="outline" className="w-fit" onClick={() => change({})}>
        Reset all labels
      </Button>
      <Commit
        scope="All events in this Wedding"
        save={save}
        disabled={!dirty}
        action="Save labels"
      />
    </FieldGroup>
  );
}
