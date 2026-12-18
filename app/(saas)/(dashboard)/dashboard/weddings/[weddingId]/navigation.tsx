'use client';
import { ChevronDown } from 'lucide-react';
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { cn } from 'cn';
import {
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { useSelectedLayoutSegment } from 'next/navigation';
const titles: Record<string, string> = {
  '': 'Overview',
  content: 'Content & Layout',
  events: 'Events',
  guests: 'Guests & RSVP',
  wishes: 'Wishes',
  designs: 'Designs',
  billing: 'Billing & Features',
  settings: 'Settings & Team',
};

// The server shell can arrive well before the switcher's click handler.
const subscribeToHydration = () => () => {};
export function WeddingSwitcher({
  slug,
  children,
}: {
  slug: string;
  children: ReactNode;
}) {
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  return (
    <Collapsible className="my-4" disabled={!hydrated}>
      <CollapsibleTrigger
        render={<Button variant="outline" className="w-full justify-between" />}
        aria-label="Wedding Switcher">
        <span className="truncate">{slug}</span>
        <ChevronDown data-icon="inline-end" aria-hidden="true" />
      </CollapsibleTrigger>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}

export function Navigation({ base }: { base: string }) {
  const current = useSelectedLayoutSegment() ?? '';
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => () => setOpen(false), []);
  return (
    <>
      <Button
        variant="outline"
        className="mb-2 md:hidden"
        aria-expanded={open}
        onClick={() => setOpen(!open)}>
        Menu
      </Button>
      <nav
        aria-label="Wedding"
        className={cn(`hidden md:grid`, open && 'grid')}>
        {Object.entries(titles).map(([path, name]) => (
          <Button
            key={path}
            className="justify-start"
            variant={path === current ? 'default' : 'ghost'}
            render={
              <Link
                aria-current={path === current ? 'page' : undefined}
                onNavigate={(event) => {
                  // Reopening the active segment can interrupt its streaming render.
                  if (path === current) event.preventDefault();
                  setOpen(false);
                }}
                href={path ? base + '/' + path : base}
              />
            }>
            {name}
          </Button>
        ))}
      </nav>
    </>
  );
}
export function Breadcrumb({ base, slug }: { base: string; slug: string }) {
  const current = useSelectedLayoutSegment() ?? '';
  return (
    <nav
      aria-label="Breadcrumb"
      className="flex min-w-0 basis-full gap-2 sm:flex-1">
      <Link className="truncate underline" href={base}>
        {slug}
      </Link>{' '}
      /{' '}
      <span className="shrink-0">
        {current === 'media' ? 'Media' : titles[current]}
      </span>
    </nav>
  );
}
export function CopyLink({ path }: { path: string }) {
  const [label, setLabel] = useState('Copy link');
  return (
    <div className="flex flex-wrap items-center gap-3">
      <code className="break-all">{path}</code>
      <Button
        variant="outline"
        size="sm"
        aria-live="polite"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(location.origin + path);
            setLabel('Copied');
          } catch {
            setLabel('Copy manually');
          }
        }}>
        {label}
      </Button>
    </div>
  );
}
