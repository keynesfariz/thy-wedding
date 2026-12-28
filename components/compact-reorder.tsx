'use client';

import {
  createChange,
  createReorder,
  definePrimitive,
  type ReorderDraft,
} from '@ui-sdk/core';
import { createParts } from '@ui-sdk/react/primitive';
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import styles from './compact-reorder.module.css';

type Options = {
  value: string[];
  onValueChange: (value: string[]) => void;
  getLabel?: (key: string) => string;
};

type DraftState = {
  order: string[];
  active: string;
};

const compactReorder = definePrimitive({
  name: 'compact-reorder',
  options: {
    value: 'list',
    onValueChange: 'callback',
    getLabel: 'callback',
  },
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
        label: (key) => context.options().getLabel?.(key) ?? key,
        set: (order, details) => change('value', order, details),
      }),
    };
  },
  slots: (slot) => ({
    root: slot<object, DraftState>({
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

const {
  Root: CompactReorderRoot,
  Item: CompactReorderItem,
  Handle,
  Move,
} = createParts(compactReorder, {
  root: 'div',
  item: 'li',
  handle: 'button',
  move: 'button',
});

export function CompactReorderHandle({
  value,
  name,
  describedBy,
}: {
  value: string;
  name: string;
  describedBy?: string;
}) {
  return (
    <Handle
      value={value}
      aria-label={'Reorder ' + name}
      aria-describedby={describedBy}
      render={
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          className="cursor-grab! touch-none select-none active:cursor-grabbing!"
        />
      }>
      <GripVertical aria-hidden />
    </Handle>
  );
}

export function CompactReorderArrows({
  value,
  name,
  index,
  total,
}: {
  value: string;
  name: string;
  index: number;
  total: number;
}) {
  return (
    <div className="flex shrink-0">
      {([-1, 1] as const).map((delta) => {
        const up = delta < 0;
        const Icon = up ? ChevronUp : ChevronDown;
        const direction = up ? 'up' : 'down';
        return (
          <Move
            key={delta}
            row={value}
            value={value + '-' + direction}
            index={index + delta}
            aria-label={'Move ' + name + ' ' + direction}
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={up ? index === 0 : index >= total - 1}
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

export function CompactReorderHelp({ id }: { id: string }) {
  return (
    <span id={id} className="sr-only">
      Press Space to pick up, arrow keys to move, Space to drop or Escape to
      cancel.
    </span>
  );
}

export {
  CompactReorderRoot,
  CompactReorderItem,
  styles as compactReorderStyles,
};
