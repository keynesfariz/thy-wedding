import { useState, type ReactNode } from 'react';
import { FieldGroup } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { ReorderList } from '@/components/reorder-list';
import { sections } from '@/lib/events/schema';
import { Text } from './fields';
import type { Save, Occasion } from './types';

type Kind = keyof typeof sections;
const config = {
  rundown_items: {
    name: 'rundown',
    add: 'rundown item',
    fields: ['start_time', 'end_time', 'title', 'description'],
  },
  information_items: {
    name: 'information',
    add: 'note',
    fields: ['title', 'body'],
  },
  travel_blocks: {
    name: 'travel',
    add: 'travel block',
    fields: ['category', 'title', 'description', 'link_url', 'link_label'],
  },
};
type Row = { id: string; title: string; [key: string]: string | undefined };
export function Blocks({
  kind,
  event,
  save,
  guestLinks,
}: {
  kind: Kind;
  event: Occasion;
  save: Save;
  guestLinks?: ReactNode;
}) {
  const schema = sections[kind];
  const { name, add, fields } = config[kind];
  const [rows, set] = useState<Row[] | undefined>(
    () => schema.safeParse(event[kind]).data,
  );
  if (!rows) return <p role="alert">Invalid {name} data. Editing disabled.</p>;
  function change(row: Row, patch: Partial<Row>) {
    set(rows?.map((item) => (item === row ? { ...item, ...patch } : item)));
  }
  return (
    <FieldGroup>
      <ReorderList
        title={name}
        items={rows}
        onChange={set}
        label={(row) => row.title || add}>
        {(row) => (
          <>
            {fields.map((key) => (
              <Text
                key={key}
                label={
                  key.charAt(0).toUpperCase() + key.slice(1).replace('_', ' ')
                }
                type={key.endsWith('_time') ? 'time' : 'text'}
                value={row[key] ?? ''}
                list={key === 'category' ? 'travel-types' : undefined}
                onChange={(e) => change(row, { [key]: e.target.value })}
              />
            ))}
            <Button
              variant="outline"
              onClick={() => set(rows.filter((x) => x !== row))}>
              Remove {add}
            </Button>
          </>
        )}
      </ReorderList>
      {kind === 'travel_blocks' && (
        <datalist id="travel-types">
          {[
            'Parking',
            'Shuttle',
            'Public Transit',
            'Airport/Flight',
            'Nearby Stay',
          ].map((category) => (
            <option key={category} value={category} />
          ))}
        </datalist>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {guestLinks}
        <Button
          variant="outline"
          onClick={() =>
            set([
              ...rows,
              {
                id: crypto.randomUUID(),
                title: '',
                ...(kind === 'travel_blocks' ? { category: 'Parking' } : {}),
              },
            ])
          }>
          Add {add}
        </Button>
      </div>
      <Button onClick={() => save({ kind, event: event.id, value: rows })}>
        Save {name}
      </Button>
    </FieldGroup>
  );
}
