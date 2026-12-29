import { useState, useId } from 'react';
import { FieldGroup, Field, FieldLabel } from '@/components/ui/field';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { ReorderList } from '@/components/reorder-list';
import type { Tables } from '@/lib/supabase/database.types';
import { Text } from './fields';
import type { Save } from './types';

type Meal = Tables<'occasion_meal_options'>;
type MealProps = { event: string; save: Save };
function Choice({
  row,
  event,
  save,
}: {
  row: Pick<Meal, 'is_active' | 'description' | 'label'> & { id?: string };
} & MealProps) {
  const id = useId();
  const [active, set] = useState(row.is_active);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const value = {
          ...Object.fromEntries(new FormData(e.currentTarget)),
          is_active: active,
        };
        save({ kind: 'meal', event, option: row.id, value });
        if (!row.id) {
          e.currentTarget.reset();
          set(true);
        }
      }}>
      <FieldGroup>
        <Text
          name="label"
          label="Label"
          required
          maxLength={120}
          defaultValue={row.label}
        />
        <Text
          name="description"
          label="Description"
          maxLength={240}
          defaultValue={row.description ?? ''}
        />
        <Field orientation="horizontal">
          <Checkbox
            id={id}
            checked={active}
            onCheckedChange={(v) => set(v === true)}
          />
          <FieldLabel htmlFor={id}>Active</FieldLabel>
        </Field>
        <Button type="submit">{row.id ? 'Save meal' : 'Add meal'}</Button>
        {row.id && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (confirm('Delete this meal and its selections?'))
                save({ kind: 'removeMeal', event, option: row.id });
            }}>
            Delete meal
          </Button>
        )}
      </FieldGroup>
    </form>
  );
}
export function Meals({ rows, event, save }: { rows: Meal[] } & MealProps) {
  return (
    <FieldGroup>
      <ReorderList
        title="Meal options"
        items={rows}
        label={(row) => row.label}
        onChange={(items) =>
          save({ kind: 'order', event, ids: items.map((row) => row.id) })
        }>
        {(row) => <Choice event={event} save={save} row={row} />}
      </ReorderList>
      <h3>New meal</h3>
      <Choice
        event={event}
        save={save}
        row={{ label: '', description: '', is_active: true }}
      />
    </FieldGroup>
  );
}
