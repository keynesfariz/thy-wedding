'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import {
  CompactReorder,
  compactReorderStyles,
} from '@/components/compact-reorder';

export function ReorderList<T extends { id: string }>({
  title,
  items,
  label,
  draggable = true,
  onChange,
  children,
}: {
  title: string;
  items: T[];
  label: (item: T) => string;
  draggable?: boolean;
  onChange?: (items: T[]) => void;
  children: (item: T, index: number) => ReactNode;
}) {
  return (
    <CompactReorder
      title={title}
      items={items}
      label={label}
      draggable={draggable}
      onChange={onChange}
      listClassName="flex flex-col gap-3"
      itemClassName="bg-card @container min-w-0 rounded-lg border p-3"
      contentClassName="flex flex-col gap-3">
      {({ item, index, name, handle, arrows }) => (
        <>
          <div
            className={cn(
              compactReorderStyles.line,
              'flex items-center gap-1',
            )}>
            {handle}
            <span className="min-w-12 flex-1 wrap-anywhere">{name}</span>
            {arrows && (
              <div className={compactReorderStyles.controls}>{arrows}</div>
            )}
          </div>
          {children(item, index)}
        </>
      )}
    </CompactReorder>
  );
}
