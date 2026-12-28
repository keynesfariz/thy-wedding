'use client';

import { MotionConfig, motion } from 'motion/react';
import { useId, useState } from 'react';
import { cn } from '@/lib/utils';
import {
  CompactReorderArrows,
  CompactReorderHandle,
  CompactReorderHelp,
  CompactReorderItem,
  CompactReorderRoot,
  compactReorderStyles,
} from '@/components/compact-reorder';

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
  const helpId = useId();
  const [message, setMessage] = useState('');
  const lookup = new Map(items.map((item) => [item.id, item]));

  function change(order: string[]) {
    const rows = order.map((id) => lookup.get(id)!);
    setMessage('New order: ' + rows.map(label).join(', '));
    onChange(rows);
  }

  return (
    <MotionConfig reducedMotion="user">
      <CompactReorderHelp id={helpId} />
      <CompactReorderRoot
        aria-label={title}
        value={items.map((item) => item.id)}
        onValueChange={change}
        getLabel={(id) => {
          const item = lookup.get(id);
          return item ? label(item) : id;
        }}>
        {({ order, active }) => (
          <ol aria-label={title} className="flex flex-col gap-3">
            {order.map((id, index) => {
              const item = lookup.get(id);
              if (!item) return null;
              const name = label(item);
              return (
                <CompactReorderItem
                  value={id}
                  key={id}
                  data-landing={
                    'Position ' + (index + 1) + ' of ' + order.length
                  }
                  className={cn(
                    compactReorderStyles.row,
                    'bg-card @container min-w-0 rounded-lg border p-3',
                  )}>
                  <motion.div
                    layout={active === id ? false : 'position'}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    className="flex flex-col gap-3">
                    <div
                      className={cn(
                        compactReorderStyles.line,
                        'flex items-center gap-1',
                      )}>
                      <CompactReorderHandle
                        value={id}
                        name={name}
                        describedBy={helpId}
                      />
                      <span className="min-w-12 flex-1 wrap-anywhere">
                        {name}
                      </span>
                      <div className={compactReorderStyles.controls}>
                        <CompactReorderArrows
                          value={id}
                          name={name}
                          index={index}
                          total={order.length}
                        />
                      </div>
                    </div>
                    {children(item, index)}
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
