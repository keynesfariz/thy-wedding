import { useState } from 'react';
import { motion as m } from 'motion/react';
import { Plus, Undo2 } from 'lucide-react';
import { ReorderList } from '@/components/reorder-list';
import { FieldGroup } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
  SheetDescription,
} from '@/components/ui/sheet';
import { Control } from './controls';
import { emptyItem, type Item, type Collection } from './sample';

const names = {
  Rundown: 'rundown item',
  'Guest Information': 'guest information',
  Travel: 'travel tip',
  'Meal Options': 'meal option',
};
type Props = {
  kind: Collection;
  items: Item[];
  save: (items: Item[]) => void;
  scope: string;
};
function Inputs({
  kind,
  value,
  change,
}: Pick<Props, 'kind'> & { value: Item; change: (v: Item) => void }) {
  function field(key: keyof Omit<Item, 'available' | 'selections'>) {
    return {
      value: value[key],
      change: (s: string) => change({ ...value, [key]: s }),
    };
  }
  return (
    <FieldGroup className="gap-4 overflow-y-auto p-5">
      <p>* Required</p>
      {kind === 'Travel' && (
        <Control label="Category" required {...field('category')} />
      )}
      <Control label="Title" required {...field('title')} />
      {kind === 'Rundown' && (
        <>
          <Control
            label="Start time"
            type="time"
            required
            {...field('start')}
          />
          <Control label="End time" type="time" {...field('end')} />
        </>
      )}
      <Control
        label={kind === 'Guest Information' ? 'Body' : 'Description'}
        type="textarea"
        required={['Guest Information', 'Travel'].includes(kind)}
        {...field('description')}
      />
      {kind === 'Travel' && (
        <Control label="Link" type="url" {...field('link')} />
      )}
      {kind === 'Meal Options' && (
        <Control
          label="Availability"
          value={value.available ? 'Available' : 'Unavailable'}
          change={(v) => change({ ...value, available: v === 'Available' })}
          options={['Available', 'Unavailable']}
        />
      )}
    </FieldGroup>
  );
}
function summary(item: Item, kind: Collection) {
  if (kind === 'Meal Options')
    return (
      (item.available ? 'Available' : 'Unavailable') +
      ' · ' +
      item.selections +
      ' selected'
    );
  return [
    [item.start, item.end].filter(Boolean).join(' – '),
    item.category,
    item.description,
  ]
    .filter(Boolean)
    .join(' · ');
}
function List({
  items,
  kind,
  save,
  edit,
}: Omit<Props, 'scope'> & { edit: (item: Item) => void }) {
  const [undo, remember] = useState<Item[]>();
  function actions(row: Item) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-foreground/70 min-w-28 flex-1 text-sm wrap-anywhere">
          {summary(row, kind)}
        </p>
        <Button
          variant="outline"
          size="sm"
          aria-label={'Edit ' + row.title}
          onClick={() => {
            remember(undefined);
            edit(row);
          }}>
          Edit
        </Button>
      </div>
    );
  }
  if (['Rundown', 'Meal Options'].includes(kind))
    return (
      <>
        <ReorderList
          title={kind}
          items={items}
          label={(row) => row.title}
          onChange={(rows) => {
            remember(items);
            save(rows);
          }}>
          {actions}
        </ReorderList>
        {undo && (
          <Button
            variant="outline"
            onClick={() => {
              save(undo);
              remember(undefined);
            }}>
            <Undo2 data-icon="inline-start" />
            Undo order
          </Button>
        )}
      </>
    );
  return items.map((row) => (
    <div key={row.id} className="grid gap-2 border-b pb-3">
      <strong>{row.title}</strong>
      {actions(row)}
    </div>
  ));
}
export function Entries({ kind, scope, items, save }: Props) {
  const [value, change] = useState(emptyItem);
  const [original, edit] = useState<Item>();
  const title = names[kind];
  function open(item: Item) {
    edit(item);
    change(item);
  }
  function finish(next: Item[]) {
    save(next);
    edit(undefined);
  }
  function remove() {
    const warning = value.selections
      ? 'This removes ' + value.selections + ' guest selections. '
      : '';
    if (confirm(warning + 'Remove ' + original?.title + '?'))
      finish(items.filter((i) => i.id !== value.id));
  }
  function submit() {
    if (!value.title.trim()) return;
    if (value.id) finish(items.map((i) => (i.id === value.id ? value : i)));
    else finish([...items, { ...value, id: crypto.randomUUID() }]);
  }
  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-foreground/70 text-sm">
          {scope} only · {items.length} saved
        </span>
        <Button variant="outline" onClick={() => open(emptyItem)}>
          <Plus data-icon="inline-start" />
          Add {title}
        </Button>
      </div>
      {items.length > 0 && (
        <List
          key={items.length}
          items={items}
          kind={kind}
          save={save}
          edit={open}
        />
      )}
      <Sheet
        open={!!original}
        onOpenChange={(next, info) => {
          if (next) return;
          if (value !== original && !confirm('Discard your changes?')) {
            info.cancel();
            return;
          }
          edit(undefined);
        }}>
        <SheetContent className="data-[side=right]:w-full motion-reduce:transition-none">
          <SheetHeader>
            <SheetTitle>
              {value.id ? 'Edit' : 'Add'} {title}
            </SheetTitle>
            <SheetDescription>{scope} only</SheetDescription>
          </SheetHeader>
          <m.form
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.12 }}
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}>
            <Inputs kind={kind} value={value} change={change} />
            <SheetFooter>
              <Button type="submit">Save changes</Button>
              {value.id && (
                <Button type="button" variant="destructive" onClick={remove}>
                  Remove item
                </Button>
              )}
            </SheetFooter>
          </m.form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
