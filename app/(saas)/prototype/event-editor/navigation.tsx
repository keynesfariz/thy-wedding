import type { MouseEvent } from 'react';
import { ShellBreadcrumb } from '@/components/saas-shell-nav';
import { Users } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';

import { OccasionRsvpLink } from '@/components/occasion-rsvp';

function navigation(variant: string, event?: string) {
  return (panel: string, action: () => void) => {
    const search = new URLSearchParams({ variant });
    if (event && panel) {
      search.set('event', event);
      search.set('panel', panel);
    }
    const href = '?' + search.toString();
    function onClick(e: MouseEvent<HTMLAnchorElement>) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (event && panel) history.replaceState(null, '', href);
      action();
    }
    return { href, onClick };
  };
}

export function EventTrail({
  variant,
  title,
  leave,
  guest,
  resume,
  section,
}: {
  variant: string;
  title: string;
  leave: () => void;
  guest?: { id: string };
  resume?: (information: boolean) => void;
  section?: { name: string; back: () => void };
}) {
  const link = navigation(variant, guest?.id);
  const parents: Array<{
    label: string;
    href: string;
    onClick: (e: MouseEvent<HTMLAnchorElement>) => void;
  }> = [{ label: 'Events', ...link('', leave) }];
  if (guest && resume) {
    parents.push(
      { label: title, ...link('details', () => resume(false)) },
      {
        label: 'Guest Information',
        ...link('information', () => resume(true)),
      },
    );
  } else if (section) {
    parents.push({
      label: title,
      href: '#sections',
      onClick(e) {
        e.preventDefault();
        section.back();
      },
    });
  }
  return (
    <ShellBreadcrumb
      parents={parents}
      currentLabel={guest ? 'Guest list' : (section?.name ?? title)}
    />
  );
}

export function GuestLinks({
  variant,
  id,
  open,
}: {
  variant: string;
  id: string;
  open: () => void;
}) {
  const link = navigation(variant, id);
  return (
    <>
      <a
        data-slot="button"
        className={buttonVariants({ variant: 'outline' })}
        id="view-guests"
        {...link('guests', open)}>
        <Users data-icon="inline-start" />
        View guest list
      </a>
      <OccasionRsvpLink weddingId="event-editor-demo" occasionId={id} />
    </>
  );
}
