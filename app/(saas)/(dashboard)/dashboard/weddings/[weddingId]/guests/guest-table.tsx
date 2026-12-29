'use client';

import {
  CheckCircle2Icon,
  CopyIcon,
  Edit3Icon,
  MessageCircleIcon,
  RefreshCwIcon,
  Trash2Icon,
  UsersIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  buildInviteUrl,
  buildWhatsappUrl,
  interpolateWhatsappTemplate,
} from '@/lib/guests/links';
import {
  formatGuestStatusLabel,
  formatRsvpStatusLabel,
  resolveGuestStatus,
  type GuestRsvpStatus,
} from '@/lib/guests/summary';
import type { GuestRecord, OccasionSummary } from '@/lib/guests/types';

interface GuestTableProps {
  guests: GuestRecord[];
  occasions: OccasionSummary[];
  selectedOccasionId: string;
  origin: string;
  slug: string;
  locale: string;
  coupleName: string;
  whatsappTemplate: string;
  busyGuestId: string | null;
  onCopyLink: (url: string) => void;
  onToggleSent: (guest: GuestRecord) => void;
  onEdit: (guest: GuestRecord) => void;
  onRegenerate: (guest: GuestRecord) => void;
  onDelete: (guest: GuestRecord) => void;
}

function statusVariant(
  status: GuestRsvpStatus,
): 'default' | 'secondary' | 'outline' {
  if (status === 'attending') return 'default';
  if (status === 'declined') return 'secondary';
  return 'outline';
}

function formatGuestRsvps(
  guest: GuestRecord,
  occasions: OccasionSummary[],
): string {
  if (guest.rsvps.length === 0) return 'No Events';
  const orderById = new Map(occasions.map((o, idx) => [o.id, idx]));
  const titleById = new Map(occasions.map((o) => [o.id, o.title]));
  const ordered = guest.rsvps.toSorted(
    (a, b) =>
      (orderById.get(a.occasion_id) ?? Number.MAX_SAFE_INTEGER) -
      (orderById.get(b.occasion_id) ?? Number.MAX_SAFE_INTEGER),
  );
  return ordered
    .map((rsvp) => {
      const title = titleById.get(rsvp.occasion_id) ?? 'Event';
      const detail =
        rsvp.status === 'attending'
          ? `${rsvp.attending_pax ?? 0}/${rsvp.max_pax}`
          : formatRsvpStatusLabel(rsvp.status);
      return `${title}: ${detail}`;
    })
    .join(' · ');
}

interface RowActionsProps {
  guest: GuestRecord;
  inviteUrl: string;
  whatsappHref: string;
  busy: boolean;
  onCopyLink: (url: string) => void;
  onToggleSent: (guest: GuestRecord) => void;
  onEdit: (guest: GuestRecord) => void;
  onRegenerate: (guest: GuestRecord) => void;
  onDelete: (guest: GuestRecord) => void;
}

function GuestRowActions({
  guest,
  inviteUrl,
  whatsappHref,
  busy,
  onCopyLink,
  onToggleSent,
  onEdit,
  onRegenerate,
  onDelete,
}: RowActionsProps) {
  const isSent = guest.invitation_sent_at !== null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onCopyLink(inviteUrl)}
        aria-label={`Copy invite link for ${guest.display_name}`}>
        <CopyIcon data-icon="inline-start" aria-hidden="true" />
        Copy
      </Button>
      <Button
        variant="outline"
        size="sm"
        aria-label={`Send WhatsApp to ${guest.display_name}`}
        render={
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer" />
        }>
        <MessageCircleIcon data-icon="inline-start" aria-hidden="true" />
        WhatsApp
      </Button>
      <Button
        type="button"
        variant={isSent ? 'secondary' : 'outline'}
        size="sm"
        disabled={busy}
        onClick={() => onToggleSent(guest)}>
        <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
        {isSent ? 'Sent' : 'Mark Sent'}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={() => onEdit(guest)}
        aria-label={`Edit ${guest.display_name}`}>
        <Edit3Icon aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={() => onRegenerate(guest)}
        aria-label={`Regenerate RSVP Token for ${guest.display_name}`}>
        <RefreshCwIcon aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={() => onDelete(guest)}
        aria-label={`Delete ${guest.display_name}`}>
        <Trash2Icon aria-hidden="true" />
      </Button>
    </div>
  );
}

export function GuestTable({
  guests,
  occasions,
  selectedOccasionId,
  origin,
  slug,
  locale,
  coupleName,
  whatsappTemplate,
  busyGuestId,
  onCopyLink,
  onToggleSent,
  onEdit,
  onRegenerate,
  onDelete,
}: GuestTableProps) {
  if (guests.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <UsersIcon aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>No guests found</EmptyTitle>
          <EmptyDescription>
            Add your first guest, import a CSV list, or clear active filters.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const rows = guests.map((guest) => {
    const inviteUrl = buildInviteUrl(origin, slug, guest.rsvp_token);
    const message = interpolateWhatsappTemplate(
      whatsappTemplate,
      { guestName: guest.display_name, coupleName, link: inviteUrl },
      locale,
    );
    const statusSummary = resolveGuestStatus(guest, selectedOccasionId);
    return {
      guest,
      status: statusSummary.status,
      statusLabel: formatGuestStatusLabel(statusSummary),
      inviteUrl,
      whatsappHref: buildWhatsappUrl(guest.phone, message),
      rsvpSummary: formatGuestRsvps(guest, occasions),
    };
  });

  return (
    <div className="@container">
      {/* Stacked accessible labeled cards below 600px container width */}
      <div className="flex flex-col gap-3 @[600px]:hidden">
        {rows.map(
          ({
            guest,
            status,
            statusLabel,
            inviteUrl,
            whatsappHref,
            rsvpSummary,
          }) => (
            <article
              key={guest.id}
              className="flex flex-col gap-3 border p-4 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-col gap-0.5">
                  <h3 className="font-medium">{guest.display_name}</h3>
                  {guest.phone && (
                    <span className="text-muted-foreground text-xs">
                      {guest.phone}
                    </span>
                  )}
                </div>
                <Badge
                  variant={statusVariant(status)}
                  className="h-auto max-w-full text-left whitespace-normal">
                  {statusLabel}
                </Badge>
              </div>
              <dl className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <dt className="text-muted-foreground">Group</dt>
                  <dd>{guest.group_label || '—'}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Token</dt>
                  <dd>
                    <code>{guest.rsvp_token}</code>
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-muted-foreground">Events</dt>
                  <dd>{rsvpSummary}</dd>
                </div>
              </dl>
              <GuestRowActions
                guest={guest}
                inviteUrl={inviteUrl}
                whatsappHref={whatsappHref}
                busy={busyGuestId === guest.id}
                onCopyLink={onCopyLink}
                onToggleSent={onToggleSent}
                onEdit={onEdit}
                onRegenerate={onRegenerate}
                onDelete={onDelete}
              />
            </article>
          ),
        )}
      </div>

      {/* Full data table at >= 600px container width */}
      <div className="hidden border @[600px]:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Guest</TableHead>
              <TableHead>Group</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Events</TableHead>
              <TableHead>Token</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(
              ({
                guest,
                status,
                statusLabel,
                inviteUrl,
                whatsappHref,
                rsvpSummary,
              }) => (
                <TableRow key={guest.id}>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium">{guest.display_name}</span>
                      {guest.phone && (
                        <span className="text-muted-foreground text-xs">
                          {guest.phone}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>{guest.group_label || '—'}</TableCell>
                  <TableCell>
                    <Badge
                      variant={statusVariant(status)}
                      className="h-auto max-w-full text-left whitespace-normal">
                      {statusLabel}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-xs text-xs whitespace-normal">
                    {rsvpSummary}
                  </TableCell>
                  <TableCell>
                    <code className="text-xs">{guest.rsvp_token}</code>
                  </TableCell>
                  <TableCell>
                    <GuestRowActions
                      guest={guest}
                      inviteUrl={inviteUrl}
                      whatsappHref={whatsappHref}
                      busy={busyGuestId === guest.id}
                      onCopyLink={onCopyLink}
                      onToggleSent={onToggleSent}
                      onEdit={onEdit}
                      onRegenerate={onRegenerate}
                      onDelete={onDelete}
                    />
                  </TableCell>
                </TableRow>
              ),
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
