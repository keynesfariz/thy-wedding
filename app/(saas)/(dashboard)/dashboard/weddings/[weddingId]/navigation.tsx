'use client';
import { useLayoutEffect, useState } from 'react';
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
export function Navigation({ base }: { base: string }) {
  const current = useSelectedLayoutSegment() ?? '';
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => () => setOpen(false), []);
  return (
    <>
      <button
        className="
          mb-2 underline
          md:hidden
        "
        aria-expanded={open}
        onClick={() => setOpen(!open)}>
        Menu
      </button>
      <nav aria-label="Wedding" className={open ? 'grid' : `
        hidden
        md:grid
      `}>
        {Object.entries(titles).map(([path, name]) => (
          <Link
            key={path}
            aria-current={path === current ? 'page' : undefined}
            className="
              rounded-lg px-3 py-2 text-sm
              hover:bg-muted
              aria-[current=page]:bg-primary
              aria-[current=page]:text-primary-foreground
            "
            onNavigate={() => setOpen(false)}
            href={path ? base + '/' + path : base}>
            {name}
          </Link>
        ))}
      </nav>
    </>
  );
}
export function Breadcrumb({ base, slug }: { base: string; slug: string }) {
  const current = useSelectedLayoutSegment() ?? '';
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 gap-2">
      <Link className="truncate underline" href={base}>
        {slug}
      </Link>{' '}
      / <span className="shrink-0">{titles[current]}</span>
    </nav>
  );
}
export function CopyLink({ path }: { path: string }) {
  const [label, setLabel] = useState('Copy link');
  return (
    <div className="flex flex-wrap items-center gap-3">
      <code className="break-all">{path}</code>
      <button
        className="underline"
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
      </button>
    </div>
  );
}
