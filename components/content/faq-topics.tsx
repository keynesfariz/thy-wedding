import { useId, type ReactNode } from 'react';
import {
  createChange,
  createTransfer,
  definePrimitive,
  type TransferDraft,
  type TransferLists,
} from '@ui-sdk/core';
import { createParts } from '@ui-sdk/react/primitive';
import { ChevronUp, ChevronDown, GripVertical, Plus } from 'lucide-react';
import { compactReorderStyles } from '@/components/compact-reorder';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { FaqItem } from './faqs';

function topicKey(row: FaqItem) {
  return ':' + (row.category ?? '');
}

function topicLabel(key: string) {
  return key.slice(1) || 'General (uncategorized)';
}

type Move = { key: string; from: string; to: string; index: number };
type TopicOptions = {
  locked: boolean;
  lists: TransferLists;
  onListsChange: (lists: TransferLists, move: Move) => void;
  getLabel: (key: string) => string;
};

const topics = definePrimitive({
  name: 'faq-topics',
  options: {
    locked: 'value',
    lists: 'value',
    onListsChange: 'callback',
    getLabel: 'callback',
  },
  controlled: ['lists'],
  state: ({ lists }: TopicOptions) => ({
    lists,
    draft: null as TransferDraft | null,
  }),
  sync: ({ lists }) => ({ lists }),
  api(context) {
    const change = createChange(context);
    return {
      transfer: createTransfer(context, {
        key: 'lists',
        draft: 'draft',
        set: (lists, details) => change('lists', lists, details),
        label: (key) => context.options().getLabel(key),
        listLabel: topicLabel,
        disabled: () => context.options().locked,
      }),
    };
  },
  slots: (slot) => ({
    root: slot<object, { lists: TransferLists }>({
      state: (state, { api }) => ({ lists: api.transfer.lists(state) }),
    }),
    list: slot<{ value: string }>({
      props: { value: 'string' },
      bind: (el, { api, key }) => api.transfer.bindList(el, key),
    }),
    item: slot<{ value: string }>({
      props: { value: 'string' },
      bind: (el, { api, key }) => api.transfer.bindItem(el, key),
      attrs: (state, { api, key }) => ({
        'data-dragging': api.transfer.dragging(state, key) ? '' : undefined,
        'data-moving': api.transfer.moving(state, key) ? '' : undefined,
      }),
    }),
    handle: slot<{ value: string }>({
      props: { value: 'string' },
      on: {
        pointerdown: (event, { api, key }) =>
          api.transfer.pointerdown(event, key),
        keydown: (event, { api, key }) => api.transfer.keydown(event, key),
      },
    }),
    move: slot<{ value: string; item: string; topic: string; index: number }>({
      props: {
        value: 'string',
        item: 'string',
        topic: 'string',
        index: 'number',
      },
      on: {
        click: (_event, { api, props }) =>
          api.transfer.move(props.item, props.topic, props.index),
      },
    }),
  }),
  agent: { actions: [] },
});

const { Root, List, Item, Handle, Move } = createParts(topics, {
  root: 'div',
  list: 'ol',
  item: 'li',
  handle: 'button',
  move: 'button',
});

function Arrows({
  pending,
  item,
  topic,
  index,
  total,
}: {
  item: FaqItem;
  topic: string;
  index: number;
  total: number;
  pending: boolean;
}) {
  return ([-1, 1] as const).map((delta) => {
    const Icon = delta < 0 ? ChevronUp : ChevronDown;
    const destination = index + delta;
    const direction = delta < 0 ? 'up' : 'down';
    return (
      <Move
        key={delta}
        value={item.id + direction}
        item={item.id}
        topic={topic}
        index={destination}
        aria-label={`Move ${item.question} ${direction}`}
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={pending || destination < 0 || destination >= total}
            focusableWhenDisabled
          />
        }>
        <Icon aria-hidden />
      </Move>
    );
  });
}

function splitTopics(rows: FaqItem[], filter: string) {
  const visible = rows.filter((row) =>
    [row.question, row.answer, topicLabel(topicKey(row))].some((value) =>
      value.toLowerCase().includes(filter),
    ),
  );
  const groups = Array.from(Map.groupBy(visible, topicKey)).sort(([a], [b]) =>
    topicLabel(a).localeCompare(topicLabel(b), 'en'),
  );
  return Object.fromEntries(
    groups.map(([name, items]) => [name, items.map((row) => row.id)]),
  );
}

export function FaqTopics({
  pending,
  rows,
  filter,
  onAdd,
  onReorder,
  empty,
  children,
}: {
  rows: FaqItem[];
  pending: boolean;
  filter: string;
  onAdd: (trigger: HTMLElement, category: string) => void;
  onReorder: (rows: FaqItem[], changedId?: string) => void;
  empty: ReactNode;
  children: (row: FaqItem, arrows: ReactNode) => ReactNode;
}) {
  const help = useId();
  const items = new Map(rows.map((row) => [row.id, row]));
  const groups = splitTopics(rows, filter);
  if (Object.keys(groups).length === 0) return empty;

  function onMove(lists: TransferLists, { key, from, to, index }: Move) {
    const order = lists[to];
    const row = items.get(key)!;
    const rest = rows.filter((item) => item.id !== key);
    const neighbor = order[index + 1] ?? order[index - 1];
    const insertAt =
      rest.findIndex((item) => item.id === neighbor) +
      (order[index + 1] ? 0 : 1);
    const category = to.slice(1) || null;
    rest.splice(insertAt, 0, from === to ? row : { ...row, category });
    onReorder(rest, from === to ? undefined : key);
  }

  return (
    <>
      <span className="sr-only" id={help}>
        Press Space to pick up or drop. Use up and down to reorder, left and
        right to change topics, or Escape to cancel.
      </span>
      <Root
        aria-label="FAQ topics"
        className="flex min-w-0 flex-col gap-7"
        locked={pending}
        lists={groups}
        onListsChange={onMove}
        getLabel={(key) => items.get(key)!.question}>
        {({ lists }) =>
          Object.entries(lists).map(([topic, ids]) => {
            const name = topicLabel(topic);
            return (
              <section key={topic} className="flex min-w-0 flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <h2 className="text-primary text-xs font-semibold tracking-wider wrap-anywhere uppercase">
                      {name}
                    </h2>
                    <Badge
                      variant="ghost"
                      className="bg-primary/10 text-primary tabular-nums">
                      {ids.length}
                    </Badge>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={pending}
                    className="max-w-1/2"
                    onClick={(event) =>
                      onAdd(event.currentTarget, topic.slice(1))
                    }>
                    <Plus data-icon="inline-start" aria-hidden />
                    <span className="truncate">Add to {name}</span>
                  </Button>
                </div>
                <List
                  value={topic}
                  aria-label={name}
                  className="min-h-12 divide-y border-y">
                  {ids.map((id, index) => {
                    const row = items.get(id)!;
                    return (
                      <Item
                        key={id}
                        value={id}
                        data-landing={name + ' · ' + (index + 1)}
                        className={cn(
                          compactReorderStyles.row,
                          'flex items-start gap-2 py-3',
                        )}>
                        {!filter && (
                          <Handle
                            value={id}
                            aria-label={'Reorder ' + row.question}
                            aria-describedby={help}
                            render={
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                disabled={pending}
                                focusableWhenDisabled
                                className="cursor-grab! touch-none select-none active:cursor-grabbing!"
                              />
                            }>
                            <GripVertical aria-hidden />
                          </Handle>
                        )}
                        {children(
                          row,
                          !filter && (
                            <Arrows
                              pending={pending}
                              item={row}
                              topic={topic}
                              index={index}
                              total={ids.length}
                            />
                          ),
                        )}
                      </Item>
                    );
                  })}
                </List>
              </section>
            );
          })
        }
      </Root>
    </>
  );
}
