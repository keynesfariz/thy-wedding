import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Switch } from '@/components/ui/switch';
import { FieldLabel } from '@/components/ui/field';
import { motion as m } from 'motion/react';
import { Plus, Undo2, Users } from 'lucide-react';
import { CompactList } from './compact-list';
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

const IconField = dynamic(
  () => import('./icon-catalog').then((m) => m.IconField),
  { loading: () => <p>Loading icons…</p> },
);
const SymbolPreview = dynamic(() =>
  import('./icon-catalog').then((m) => m.SymbolPreview),
);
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
  viewGuests?: () => void;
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
      {kind === 'Travel' && (
        <Control label="Category" required {...field('category')} />
      )}
      <Control label="Title" required {...field('title')} />
      {kind === 'Rundown' && (
        <FieldGroup className="grid grid-cols-2 gap-3">
          <Control
            label="Start time"
            type="time"
            required
            {...field('start')}
          />
          <Control label="End time" type="time" {...field('end')} />
        </FieldGroup>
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
        <FieldLabel className="flex min-h-11 w-full items-center justify-between gap-3">
          Available to guests
          <Switch
            checked={value.available}
            onCheckedChange={(available) => change({ ...value, available })}
          />
        </FieldLabel>
      )}
      {['Guest Information', 'Travel'].includes(kind) && (
        <IconField {...field('icon')} />
      )}
    </FieldGroup>
  );
}
function List({
  items,
  kind,
  save,
  edit,
}: Omit<Props, 'scope'> & { edit: (item: Item) => void }) {
  const [undo, remember] = useState<Item[]>();
  function startEdit(row: Item) {
    remember(undefined);
    edit(row);
  }
  function actions(row: Item) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-foreground/70 min-w-28 flex-1 text-sm wrap-anywhere">
          {[row.category, row.description].filter(Boolean).join(' · ')}
        </p>
        <Button
          variant="outline"
          size="sm"
          aria-label={'Edit ' + row.title}
          onClick={() => startEdit(row)}>
          Edit
        </Button>
      </div>
    );
  }
  if (['Rundown', 'Meal Options'].includes(kind))
    return (
      <>
        <CompactList
          title={kind}
          items={items}
          edit={startEdit}
          onChange={(rows) => {
            remember(items);
            save(rows);
          }}
        />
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
      <strong className="flex items-center gap-2">
        <SymbolPreview name={row.icon} />
        {row.title}
      </strong>
      {actions(row)}
    </div>
  ));
}
export function Entries({ kind, scope, items, save, viewGuests }: Props) {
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
        <span className="text-foreground/70 min-w-44 flex-1 text-sm">
          {viewGuests
            ? 'Information shown on the invitation for ' + scope + '.'
            : scope + ' only · ' + items.length + ' saved'}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {viewGuests && (
            <Button id="view-guests" variant="outline" onClick={viewGuests}>
              <Users data-icon="inline-start" />
              View guest list
            </Button>
          )}
          <Button
            variant={viewGuests ? 'default' : 'outline'}
            onClick={() => open(emptyItem)}>
            <Plus data-icon="inline-start" />
            Add {title}
          </Button>
        </div>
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
