import { createElement } from 'react';
import { icons } from 'lucide-react';
import { isLucideIconName } from '@/lib/events/icons';

export function LucideIcon({
  name,
  className = 'size-5 shrink-0',
}: {
  name?: string | null;
  className?: string;
}) {
  if (!name || !isLucideIconName(name)) return null;
  return createElement(icons[name], {
    'aria-hidden': true,
    className,
    ...({ 'data-lucide-icon': name } as Record<string, string>),
  });
}
