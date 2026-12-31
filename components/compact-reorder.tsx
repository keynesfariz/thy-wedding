'use client';

import { useId, useState, type ReactNode } from 'react';
import { MotionConfig, motion } from 'motion/react';
import {
  createChange,
  createReorder,
  definePrimitive,
  type ReorderDraft,
} from '@ui-sdk/core';
import { createParts } from '@ui-sdk/react/primitive';
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import styles from './compact-reorder.module.css';

type Options = {
  locked?: boolean;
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
    locked: 'value',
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
        disabled: () => Boolean(context.options().locked),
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
  disabled,
  name,
  describedBy,
  className,
}: {
  value: string;
  disabled?: boolean;
  name: string;
  describedBy?: string;
  className?: string;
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
          disabled={disabled}
          focusableWhenDisabled
          className={cn(
            'cursor-grab! touch-none select-none active:cursor-grabbing!',
            className,
          )}
        />
      }>
      <GripVertical aria-hidden />
    </Handle>
  );
}

export function CompactReorderArrows({
  value,
  disabled,
  name,
  index,
  total,
  className,
}: {
  value: string;
  disabled?: boolean;
  name: string;
  index: number;
  total: number;
  className?: string;
}) {
  return (
    <div className={cn('flex shrink-0', className)}>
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
                disabled={disabled || (up ? index <= 0 : index >= total - 1)}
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

type DynamicClassName = string | ((active: boolean) => string);

type CompactReorderItemContext<T> = {
  item: T;
  index: number;
  total: number;
  name: string;
  active: boolean;
  draggable: boolean;
  handle: ReactNode;
  arrows: ReactNode;
};

type CompactReorderProps<T extends { id: string }> = {
  title: string;
  items: readonly T[];
  label: (item: T) => string;
  draggable?: boolean;
  disabled?: boolean;
  onChange?: (items: T[]) => void;
  listClassName?: string;
  itemClassName?: DynamicClassName;
  contentClassName?: DynamicClassName;
  children: (ctx: CompactReorderItemContext<T>) => ReactNode;
};

function resolveClassName(
  className: DynamicClassName | undefined,
  active: boolean,
) {
  return typeof className === 'function' ? className(active) : className;
}

function StaticReorderList<T extends { id: string }>({
  title,
  items,
  label,
  listClassName,
  itemClassName,
  contentClassName,
  children,
}: Omit<CompactReorderProps<T>, 'draggable' | 'onChange'>) {
  const rowClass = resolveClassName(itemClassName, false);
  const contentClass = resolveClassName(contentClassName, false);

  return (
    <ol aria-label={title} className={listClassName}>
      {items.map((item, index) => (
        <li key={item.id} className={rowClass}>
          <div className={contentClass}>
            {children({
              item,
              index,
              total: items.length,
              name: label(item),
              active: false,
              draggable: false,
              handle: null,
              arrows: null,
            })}
          </div>
        </li>
      ))}
    </ol>
  );
}

function DraggableReorderList<T extends { id: string }>({
  title,
  items,
  label,
  onChange,
  disabled,
  listClassName,
  itemClassName,
  contentClassName,
  children,
}: Omit<CompactReorderProps<T>, 'draggable'>) {
  const helpId = useId();
  const [message, setMessage] = useState('');
  const lookup = new Map(items.map((item) => [item.id, item]));

  function handleOrderChange(order: string[]) {
    const rows = order.flatMap((id) => {
      const item = lookup.get(id);
      return item ? [item] : [];
    });
    setMessage('New order: ' + rows.map(label).join(', '));
    onChange?.(rows);
  }

  return (
    <MotionConfig reducedMotion="user">
      <CompactReorderHelp id={helpId} />
      <CompactReorderRoot
        locked={disabled}
        aria-label={title}
        value={items.map((item) => item.id)}
        onValueChange={handleOrderChange}
        getLabel={(id) => {
          const item = lookup.get(id);
          return item ? label(item) : id;
        }}>
        {({ order, active }) => (
          <ol aria-label={title} className={listClassName}>
            {order.map((id, index) => {
              const item = lookup.get(id);
              if (!item) return null;
              const name = label(item);
              const isActive = active === id;
              return (
                <CompactReorderItem
                  key={id}
                  value={id}
                  data-landing={
                    'Position ' + (index + 1) + ' of ' + order.length
                  }
                  className={cn(
                    styles.row,
                    resolveClassName(itemClassName, isActive),
                  )}>
                  <motion.div
                    layout={isActive ? false : 'position'}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    className={resolveClassName(contentClassName, isActive)}>
                    {children({
                      item,
                      index,
                      total: order.length,
                      name,
                      active: isActive,
                      draggable: true,
                      handle: (
                        <CompactReorderHandle
                          disabled={disabled}
                          value={id}
                          name={name}
                          describedBy={helpId}
                        />
                      ),
                      arrows: (
                        <CompactReorderArrows
                          disabled={disabled}
                          value={id}
                          name={name}
                          index={index}
                          total={order.length}
                        />
                      ),
                    })}
                  </motion.div>
                </CompactReorderItem>
              );
            })}
          </ol>
        )}
      </CompactReorderRoot>
      <span className="sr-only" aria-live="polite">
        {message}
      </span>
    </MotionConfig>
  );
}

export function CompactReorder<T extends { id: string }>({
  draggable = true,
  ...props
}: CompactReorderProps<T>) {
  if (!draggable) return <StaticReorderList {...props} />;
  return <DraggableReorderList {...props} />;
}

export {
  CompactReorderRoot,
  CompactReorderItem,
  styles as compactReorderStyles,
};
