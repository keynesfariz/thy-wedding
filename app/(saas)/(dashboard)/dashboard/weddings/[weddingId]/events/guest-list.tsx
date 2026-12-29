'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { ExternalLink, Users } from 'lucide-react';
import { createSerializer, parseAsString } from 'nuqs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/saas-page-header';
import {
  ShellBreadcrumb,
  type BreadcrumbLink,
} from '@/components/saas-shell-nav';
import type { EventGuestRow } from './occasion-guests';

export type { EventGuestRow };

const serializeGuestsUrl = createSerializer({ occasionId: parseAsString });

function buildOccasionRsvpHref(weddingId: string, occasionId: string): string {
  return serializeGuestsUrl(
    `/dashboard/weddings/${encodeURIComponent(weddingId)}/guests`,
    { occasionId },
  );
}

const FOCUS_SELECTORS = {
  'guest-heading': '#guest-list-view',
  'view-guests': '#view-guests',
  'active-tab': '[role="tab"][aria-selected="true"]',
} as const;

type FocusTarget = keyof typeof FOCUS_SELECTORS;

export function useEventGuestView(onTabChange: (tab: string) => void) {
  const [open, setOpen] = useState(false);
  const focusTarget = useRef<FocusTarget | null>(null);

  useEffect(() => {
    const target = focusTarget.current;
    if (!target) return;
    focusTarget.current = null;
    document
      .querySelector<HTMLElement>(FOCUS_SELECTORS[target])
      ?.focus({ preventScroll: true });
  }, [open]);

  function openGuestList() {
    focusTarget.current = 'guest-heading';
    setOpen(true);
    window.scrollTo(0, 0);
  }

  function closeGuestList(toInformation: boolean) {
    focusTarget.current = toInformation ? 'view-guests' : 'active-tab';
    setOpen(false);
    onTabChange(toInformation ? 'information' : 'details');
  }

  return { open, openGuestList, closeGuestList };
}

function formatGuestStatus(guest: EventGuestRow): string {
  if (guest.status === 'attending') {
    const attending = guest.attending_pax ?? guest.max_pax;
    return `Attending (${attending}/${guest.max_pax})`;
  }
  if (guest.status === 'declined') return 'Declined';
  return 'Awaiting RSVP';
}

export function GuestInformationLinks({
  weddingId,
  occasionId,
  onOpenGuestList,
}: {
  weddingId: string;
  occasionId: string;
  onOpenGuestList: () => void;
}) {
  return (
    <>
      <Button
        id="view-guests"
        type="button"
        variant="outline"
        onClick={onOpenGuestList}>
        <Users data-icon="inline-start" aria-hidden="true" />
        View guest list
      </Button>
      <Button
        variant="outline"
        render={
          <a
            href={buildOccasionRsvpHref(weddingId, occasionId)}
            target="_blank"
            rel="noopener noreferrer"
          />
        }>
        View RSVP
        <ExternalLink data-icon="inline-end" aria-hidden="true" />
      </Button>
    </>
  );
}

function navClick(action: () => void) {
  return (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    action();
  };
}

export function EventGuestListView({
  weddingId,
  eventId,
  eventTitle,
  subtitle,
  guests,
  smartRsvpEnabled,
  onLeaveEvents,
  onReturnDetails,
  onReturnInformation,
}: {
  weddingId: string;
  eventId: string;
  eventTitle: string;
  subtitle: string;
  guests: EventGuestRow[];
  smartRsvpEnabled: boolean;
  onLeaveEvents: () => void;
  onReturnDetails: () => void;
  onReturnInformation: () => void;
}) {
  const parents: BreadcrumbLink[] = [
    { label: 'Events', href: '#events', onClick: navClick(onLeaveEvents) },
    {
      label: eventTitle,
      href: `#event-${eventId}-details`,
      onClick: navClick(onReturnDetails),
    },
    {
      label: 'Guest Information',
      href: `#event-${eventId}-information`,
      onClick: navClick(onReturnInformation),
    },
  ];
  const rsvpHref = buildOccasionRsvpHref(weddingId, eventId);

  return (
    <section
      id="guest-list-view"
      aria-label="Guest list"
      tabIndex={-1}
      className="flex min-w-0 flex-col gap-5 outline-none">
      <ShellBreadcrumb parents={parents} currentLabel="Guest list" />
      <PageHeader
        title="Guest list"
        description={`${eventTitle} · ${subtitle}`}
        actions={
          smartRsvpEnabled && (
            <Button
              variant="outline"
              size="sm"
              render={
                <a href={rsvpHref} target="_blank" rel="noopener noreferrer" />
              }>
              View RSVP
              <ExternalLink data-icon="inline-end" aria-hidden="true" />
            </Button>
          )
        }
      />

      {!smartRsvpEnabled ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border p-4">
          <p className="text-muted-foreground text-sm">
            Smart RSVP is off for this wedding. Guests are invited with
            personalized Quick Links instead of a stored guest list.
          </p>
          <Button
            variant="outline"
            size="sm"
            render={
              <a href={rsvpHref} target="_blank" rel="noopener noreferrer" />
            }>
            Open Quick Links
            <ExternalLink data-icon="inline-end" aria-hidden="true" />
          </Button>
        </div>
      ) : guests.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No guests have been invited to this event yet.
        </p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {guests.map((guest) => (
            <li
              key={guest.id}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="font-medium wrap-anywhere">
                  {guest.display_name}
                </span>
                {guest.group_label && (
                  <span className="text-muted-foreground text-xs">
                    {guest.group_label}
                  </span>
                )}
              </div>
              <Badge
                variant={
                  guest.status === 'attending' ? 'default' : 'secondary'
                }>
                {formatGuestStatus(guest)}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
