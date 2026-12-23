import {
  createChange,
  createReorder,
  definePrimitive,
  type ReorderDraft,
} from '@ui-sdk/core';
import { createParts } from '@ui-sdk/react/primitive';
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react';
import styles from './prototype.module.css';
import { Button } from '@/components/ui/button';

type Options = { value: string[]; onValueChange: (value: string[]) => void };
type Draft = { order: string[]; active: string };
const sortable = definePrimitive({
  name: 'homePrototype',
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
        label: (key) => key,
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
  root: 'div',
  item: 'li',
  handle: 'button',
  move: 'button',
});

export function Grip({ name, position }: { name: string; position?: number }) {
  return (
    <Handle
      value={name}
      aria-label={'Reorder ' + name}
      aria-describedby="reorder-help"
      render={
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          className="cursor-grab! touch-none flex-col select-none active:cursor-grabbing!"
        />
      }>
      <GripVertical aria-hidden />
      {position && <span className={styles.position}>{position}</span>}
    </Handle>
  );
}
export function Arrows({ name, index }: { name: string; index: number }) {
  return (
    <div className="flex shrink-0">
      {[-1, 1].map((delta) => {
        const up = delta < 0;
        const Icon = up ? ChevronUp : ChevronDown;
        const direction = up ? 'up' : 'down';
        return (
          <Move
            key={delta}
            row={name}
            value={name + direction}
            index={index + delta}
            aria-label={'Move ' + name + ' ' + direction}
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={up ? index === 0 : index === 7}
                focusableWhenDisabled
                className="aria-disabled:opacity-25"
              />
            }>
            <Icon aria-hidden />
          </Move>
        );
      })}
    </div>
  );
}
export { Root, Item };
