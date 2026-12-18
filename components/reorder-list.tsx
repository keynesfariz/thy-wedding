'use client';
import {
  createChange,
  createReorder,
  definePrimitive,
  type ReorderDraft,
} from '@ui-sdk/core';
import { createParts } from '@ui-sdk/react/primitive';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

type Options = { value: string[]; onValueChange: (value: string[]) => void };
const sortable = definePrimitive({
  name: 'sortable',
  options: { value: 'list', onValueChange: 'callback' },
  controlled: ['value'],
  state: ({ value }: Options) => ({
    value,
    moving: null as ReorderDraft | null,
  }),
  sync: ({ value }) => ({ value }),
  api(context) {
    const change = createChange(context);
    return {
      reorder: createReorder(context, {
        slot: 'item',
        key: 'value',
        draft: 'moving',
        set: (value, details) => change('value', value, details),
      }),
    };
  },
  slots: (slot) => ({
    root: slot<object, { order: string[] }>({
      state: (state, { api }) => ({ order: api.reorder.order(state) }),
    }),
    item: slot<{ value: string }>({
      props: { value: 'string' },
      bind: (el, part) => part.api.reorder.bind(el, part),
      attrs: (state, { api, key }) => ({
        'data-moving': api.reorder.moving(state, key) ? '' : undefined,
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
    move: slot<{ value: string; row: string; target: number }>({
      props: { value: 'string', row: 'string', target: 'number' },
      on: {
        click: (_event, { api, props }) =>
          api.reorder.move(props.row, props.target),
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

export function ReorderList<T extends { id: string }>({
  title,
  items,
  label,
  onChange,
  children,
}: {
  title: string;
  items: T[];
  label: (item: T) => string;
  onChange: (items: T[]) => void;
  children: (item: T, index: number) => React.ReactNode;
}) {
  const [message, setMessage] = useState('');
  const lookup = new Map(items.map((item) => [item.id, item]));
  function change(order: string[]) {
    const rows = order.map((id) => lookup.get(id)!);
    setMessage('New order: ' + rows.map(label).join(', '));
    onChange(rows);
  }
  return (
    <>
      <Root
        aria-label={title}
        className="flex flex-col gap-3"
        value={items.map((item) => item.id)}
        onValueChange={change}>
        {({ order }) =>
          order.map((id, index) => {
            const item = lookup.get(id);
            if (!item) return null;
            const name = label(item);
            return (
              <Item
                value={id}
                key={id}
                className="data-moving:bg-muted flex min-w-0 flex-col gap-3 border p-3 motion-safe:transition-colors">
                <div className="flex flex-wrap items-center gap-1">
                  <Handle
                    value={id}
                    aria-label={'Reorder ' + name}
                    render={
                      <Button
                        className="touch-none select-none"
                        variant="outline"
                        size="icon"
                        type="button"
                      />
                    }>
                    <GripVertical />
                  </Handle>
                  <span className="min-w-12 flex-1 wrap-anywhere">{name}</span>
                  <Move
                    value={id + '-up'}
                    row={id}
                    target={index - 1}
                    disabled={!index}
                    aria-label={'Move ' + name + ' up'}
                    render={
                      <Button variant="outline" size="icon" type="button" />
                    }>
                    <ArrowUp />
                  </Move>
                  <Move
                    value={id + '-down'}
                    row={id}
                    target={index + 1}
                    disabled={index === order.length - 1}
                    aria-label={'Move ' + name + ' down'}
                    render={
                      <Button variant="outline" size="icon" type="button" />
                    }>
                    <ArrowDown />
                  </Move>
                </div>
                {children(item, index)}
              </Item>
            );
          })
        }
      </Root>
      <span className="sr-only" aria-live="polite">
        {message}
      </span>
    </>
  );
}
