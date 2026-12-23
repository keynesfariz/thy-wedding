import { motion } from 'motion/react';
import { useId } from 'react';
import type { Item as Entry } from './sample';

import {
  createChange,
  createReorder,
  definePrimitive,
  type ReorderDraft,
} from '@ui-sdk/core';
import { createParts } from '@ui-sdk/react/primitive';
import { ChevronDown, ChevronUp, GripVertical, Pencil } from 'lucide-react';
import styles from './compact.module.css';
import { Button } from '@/components/ui/button';

type Options = { value: string[]; onValueChange: (value: string[]) => void };
type Draft = { order: string[]; active: string };
const sortable = definePrimitive({
  name: 'rundownPrototype',
  options: { value: 'list', onValueChange: 'callback' },
  controlled: ['value'],
  state: ({ value }: Options) => ({
    value,
    draft: null as ReorderDraft | null,
  }),
  sync: ({ value }) => ({ value }),
  api(context) {
    const change = createChange(context);
    return {
      reorder: createReorder(context, {
        slot: 'item',
        key: 'value',
        draft: 'draft',
        preview: true,
        createAutoScroll: { edge: 72, speed: 10 },
        set: (order, details) => change('value', order, details),
      }),
    };
  },
  slots: (slot) => ({
    root: slot<object, Draft>({
      state: (state, { api }) => ({
        order: api.reorder.order(state),
        active: state.draft?.keys[0] ?? '',
      }),
    }),
    item: slot<{ value: string }>({
      props: { value: 'string' },
      bind: (el, part) => part.api.reorder.bind(el, part),
      attrs: (state, { api, key }) => ({
        'data-moving': api.reorder.moving(state, key) ? '' : undefined,
        'data-dragging': api.reorder.dragging(state, key) ? '' : undefined,
      }),
    }),
    handle: slot<{ value: string }>({
      props: { value: 'string' },
      on: {
        keydown: (event, { api, key }) => api.reorder.keydown(event, key),
        pointerdown: (event, { api, key }) =>
          api.reorder.pointerdown(event, key),
      },
    }),
    move: slot<{ value: string; row: string; index: number }>({
      props: { value: 'string', row: 'string', index: 'number' },
      on: {
        click: (_event, { api, props }) =>
          api.reorder.move(props.row, props.index),
      },
    }),
  }),
  agent: { actions: [] },
});
const { Root, Item, Handle, Move } = createParts(sortable, {
  root: 'ol',
  item: 'li',
  handle: 'button',
  move: 'button',
});

function Summary({ row }: { row: Entry }) {
  const timing = [row.start, row.end].filter(Boolean).join(' – ');
  const meal =
    (row.available ? 'Available' : 'Unavailable') +
    ' · ' +
    row.selections +
    ' selected';
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-4">
      <span className="text-foreground/70 text-xs tabular-nums sm:w-38 sm:shrink-0 sm:text-sm">
        {timing || meal}
      </span>
      <div className="min-w-0">
        <p className="font-medium wrap-anywhere">{row.title}</p>
        {row.description && (
          <p className="text-foreground/70 truncate text-xs">
            {row.description}
          </p>
        )}
      </div>
    </div>
  );
}
type Props = {
  title: string;
  items: Entry[];
  onChange: (items: Entry[]) => void;
  edit: (row: Entry) => void;
};
export function CompactList({ items, title, onChange, edit }: Props) {
  const help = useId();
  const rows = new Map(items.map((row) => [row.id, row]));
  return (
    <>
      <span id={help} className="sr-only">
        Press Space to pick up, up or down to move, then Space to drop or Escape
        to cancel.
      </span>
      <Root
        aria-label={title}
        className="divide-y rounded-xl border"
        value={items.map((r) => r.id)}
        onValueChange={(order) => onChange(order.map((id) => rows.get(id)!))}>
        {({ order, active }) =>
          order.map((id, index) => {
            const row = rows.get(id)!;
            return (
              <Item
                key={id}
                value={id}
                data-landing={'Position ' + (index + 1) + ' of ' + order.length}
                className={styles.row}>
                <motion.div
                  layout={active ? false : 'position'}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className="bg-card flex min-h-14 items-center gap-1 rounded-xl px-1 py-2 text-sm sm:gap-3 sm:px-3">
                  <Handle
                    value={id}
                    aria-label={'Reorder ' + row.title}
                    aria-describedby={help}
                    render={
                      <Button
                        variant="ghost"
                        size="icon"
                        className="cursor-grab touch-none select-none active:cursor-grabbing"
                      />
                    }>
                    <GripVertical />
                  </Handle>
                  <Summary row={row} />
                  <div className="flex shrink-0">
                    {[-1, 1].map((delta) => (
                      <Move
                        key={delta}
                        row={id}
                        value={id + ':' + delta}
                        index={index + delta}
                        aria-label={
                          'Move ' + row.title + (delta < 0 ? ' up' : ' down')
                        }
                        render={
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={!order[index + delta]}
                            focusableWhenDisabled
                            className="aria-disabled:opacity-30"
                          />
                        }>
                        {delta < 0 ? <ChevronUp /> : <ChevronDown />}
                      </Move>
                    ))}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={'Edit ' + row.title}
                    onClick={() => edit(row)}>
                    <Pencil />
                  </Button>
                </motion.div>
              </Item>
            );
          })
        }
      </Root>
    </>
  );
}
