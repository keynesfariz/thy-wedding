'use client';

/**
 * PROTOTYPE — THROWAWAY CODE (Issue #170: Billing & Features > History Redesign)
 *
 * Three radically different variants of the Billing > History tab, switchable
 * via `?variant=A|B|C` (or left/right arrow keys) on `/dashboard/weddings/[weddingId]/billing?tab=history`.
 *
 * - Variant A: Flat Ledger + Detail Sheet (full-width flat ledger + slide-over receipt/order Sheet)
 * - Variant B: Split Transaction Inbox (master ledger + sticky Receipt Inspector card)
 * - Variant C: Timeline Statement + Summary Rail (chronological vertical spine + sticky summary rail)
 */

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Ban,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Link2,
  ReceiptText,
  RotateCcw,
  Search,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { cn } from 'cn';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { toast } from '@/components/ui/toast';
import {
  formatEntryTypeLabel,
  formatPaymentMethodLabel,
  getBillingCopy,
  type BillingCopy,
} from '@/lib/billing/history-copy';
import { formatIdr } from '@/lib/billing/idr';
import {
  buildBillingOrderHref,
  type ReconciledOrderEntry,
  type StandaloneReceiptEntry,
  type TransactionHistorySummary,
} from '@/lib/billing/transaction-history';
import type { PaymentHistoryView } from '@/lib/billing/wedding-data';

type TransactionHistoryEntry = ReconciledOrderEntry | StandaloneReceiptEntry;

type VariantKey = 'A' | 'B' | 'C';
type DataMode = 'real' | 'sample' | 'empty';
type StatusFilter = 'all' | 'paid' | 'pending' | 'other';

const VARIANTS: { key: VariantKey; name: string }[] = [
  { key: 'A', name: 'Flat Ledger + Detail Sheet' },
  { key: 'B', name: 'Split Transaction Inbox' },
  { key: 'C', name: 'Timeline Statement + Summary Rail' },
];

type BadgeVariant = 'default' | 'secondary' | 'outline' | 'destructive';

const ORDER_STATUS_VARIANTS: Record<string, BadgeVariant> = {
  paid: 'default',
  pending_verification: 'secondary',
  cancelled: 'outline',
  refunded: 'destructive',
  draft: 'outline',
};

const RECEIPT_TYPE_VARIANTS: Record<string, BadgeVariant> = {
  payment: 'default',
  refund: 'destructive',
  revert: 'destructive',
  adjustment: 'secondary',
};

const SAMPLE_SUMMARY: TransactionHistorySummary = {
  reconciledNetPaidIdr: 229000,
  pendingTotalIdr: 49000,
  entries: [
    {
      kind: 'order',
      id: 'ord-pending-01',
      billingOrderId: 'ord-pending-01',
      occurredAt: '2026-12-29T10:15:00.000Z',
      createdAt: '2026-12-29T10:15:00.000Z',
      orderKind: 'delta_upgrade',
      status: 'pending_verification',
      orderTotalIdr: 49000,
      summaryAmountIdr: 49000,
      receiptsNetIdr: null,
      hasAdjustments: false,
      canCancel: true,
      transferReference: 'BCA-2912-88412',
      coupleNote: 'Transferred from BCA a/n Nadia Putri',
      submittedAt: '2026-12-29T10:15:00.000Z',
      paidAt: null,
      items: [
        {
          id: 'item-1',
          itemType: 'paid_feature',
          labelSnapshot: 'RSVP & Guest List',
          unitPriceIdr: 49000,
          creditsGranted: 0,
        },
      ],
      receipts: [],
    },
    {
      kind: 'order',
      id: 'ord-paid-02',
      billingOrderId: 'ord-paid-02',
      occurredAt: '2026-12-20T08:42:00.000Z',
      createdAt: '2026-12-20T08:30:00.000Z',
      orderKind: 'delta_upgrade',
      status: 'paid',
      orderTotalIdr: 80000,
      summaryAmountIdr: 80000,
      receiptsNetIdr: 80000,
      hasAdjustments: false,
      canCancel: false,
      transferReference: 'QRIS-2012-44109',
      coupleNote: null,
      submittedAt: '2026-12-20T08:30:00.000Z',
      paidAt: '2026-12-20T08:42:00.000Z',
      items: [
        {
          id: 'item-2',
          itemType: 'paid_feature',
          labelSnapshot: 'Photo Gallery',
          unitPriceIdr: 40000,
          creditsGranted: 0,
        },
        {
          id: 'item-3',
          itemType: 'paid_feature',
          labelSnapshot: 'Cash Fund & Registry',
          unitPriceIdr: 40000,
          creditsGranted: 0,
        },
      ],
      receipts: [
        {
          id: 'rec-2',
          billingOrderId: 'ord-paid-02',
          amountIdr: 80000,
          entryType: 'payment',
          paymentMethod: 'qris',
          referenceCode: 'QRIS-2012-44109',
          recordedAt: '2026-12-20T08:42:00.000Z',
          adminNotes: 'Verified via QRIS settlement',
        },
      ],
    },
    {
      kind: 'order',
      id: 'ord-paid-01',
      billingOrderId: 'ord-paid-01',
      occurredAt: '2026-12-10T14:20:00.000Z',
      createdAt: '2026-12-10T14:05:00.000Z',
      orderKind: 'initial_publish',
      status: 'paid',
      orderTotalIdr: 179000,
      summaryAmountIdr: 149000,
      receiptsNetIdr: 149000,
      hasAdjustments: true,
      canCancel: false,
      transferReference: 'MANDIRI-1012-9011',
      coupleNote: 'Initial publish unlock',
      submittedAt: '2026-12-10T14:05:00.000Z',
      paidAt: '2026-12-10T14:20:00.000Z',
      items: [
        {
          id: 'item-4',
          itemType: 'base_wedding',
          labelSnapshot: 'Base Wedding Package',
          unitPriceIdr: 149000,
          creditsGranted: 0,
        },
        {
          id: 'item-5',
          itemType: 'paid_feature',
          labelSnapshot: 'Love Story Timeline',
          unitPriceIdr: 30000,
          creditsGranted: 0,
        },
      ],
      receipts: [
        {
          id: 'rec-1a',
          billingOrderId: 'ord-paid-01',
          amountIdr: 179000,
          entryType: 'payment',
          paymentMethod: 'bank_transfer',
          referenceCode: 'MANDIRI-1012-9011',
          recordedAt: '2026-12-10T14:20:00.000Z',
          adminNotes: 'Bank Mandiri transfer confirmed',
        },
        {
          id: 'rec-1b',
          billingOrderId: 'ord-paid-01',
          amountIdr: -30000,
          entryType: 'adjustment',
          paymentMethod: 'manual',
          referenceCode: 'ADJ-EARLYBIRD',
          recordedAt: '2026-12-10T14:25:00.000Z',
          adminNotes: 'Early-bird promo credit applied',
        },
      ],
    },
    {
      kind: 'standalone',
      id: 'rec-standalone-01',
      billingOrderId: null,
      occurredAt: '2026-12-08T09:00:00.000Z',
      recordedAt: '2026-12-08T09:00:00.000Z',
      amountIdr: 0,
      entryType: 'adjustment',
      paymentMethod: 'manual',
      referenceCode: 'PROMO-WELCOME',
      adminNotes: 'Complimentary migration credit noted by support',
    },
    {
      kind: 'order',
      id: 'ord-cancelled-01',
      billingOrderId: 'ord-cancelled-01',
      occurredAt: '2026-12-05T11:10:00.000Z',
      createdAt: '2026-12-05T11:10:00.000Z',
      orderKind: 'initial_publish',
      status: 'cancelled',
      orderTotalIdr: 149000,
      summaryAmountIdr: 149000,
      receiptsNetIdr: null,
      hasAdjustments: false,
      canCancel: false,
      transferReference: null,
      coupleNote: 'Cancelled to add Love Story first',
      submittedAt: '2026-12-05T11:10:00.000Z',
      paidAt: null,
      items: [
        {
          id: 'item-6',
          itemType: 'base_wedding',
          labelSnapshot: 'Base Wedding Package',
          unitPriceIdr: 149000,
          creditsGranted: 0,
        },
      ],
      receipts: [],
    },
  ],
};

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const diffSec = Math.round((date.getTime() - Date.now()) / 1000);
  const absSec = Math.abs(diffSec);
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

  if (absSec < 45) return 'just now';
  const diffMin = Math.round(diffSec / 60);
  if (Math.abs(diffMin) < 60) return rtf.format(diffMin, 'minute');
  const diffHour = Math.round(diffSec / 3600);
  if (Math.abs(diffHour) < 24) return rtf.format(diffHour, 'hour');
  const diffDay = Math.round(diffSec / 86400);
  if (Math.abs(diffDay) < 7) return rtf.format(diffDay, 'day');
  const diffWeek = Math.round(diffDay / 7);
  if (Math.abs(diffWeek) < 5) return rtf.format(diffWeek, 'week');
  const diffMonth = Math.round(diffDay / 30);
  if (Math.abs(diffMonth) < 12) return rtf.format(diffMonth, 'month');
  return rtf.format(Math.round(diffDay / 365), 'year');
}

function formatLocalTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function describeOrder(entry: ReconciledOrderEntry, copy: BillingCopy): string {
  const prefix =
    entry.orderKind === 'delta_upgrade'
      ? copy.orderKindDelta
      : copy.orderKindInitial;
  if (!entry.items.length) return prefix;
  const labels = entry.items.map((item) => item.labelSnapshot).join(', ');
  return `${prefix} — ${labels}`;
}

function describeStandalone(
  entry: StandaloneReceiptEntry,
  copy: BillingCopy,
): string {
  const typeLabel = formatEntryTypeLabel(entry.entryType, copy);
  const detail =
    entry.adminNotes ??
    entry.referenceCode ??
    formatPaymentMethodLabel(entry.paymentMethod, copy);
  return detail ? `${typeLabel} — ${detail}` : typeLabel;
}

function getEntryTitle(entry: TransactionHistoryEntry, copy: BillingCopy) {
  return entry.kind === 'order'
    ? describeOrder(entry, copy)
    : describeStandalone(entry, copy);
}

function getEntryAmount(entry: TransactionHistoryEntry) {
  return entry.kind === 'order' ? entry.summaryAmountIdr : entry.amountIdr;
}

function getEntryBadge(entry: TransactionHistoryEntry, copy: BillingCopy) {
  if (entry.kind === 'order') {
    return {
      label: copy.orderStatus[entry.status] ?? entry.status,
      variant: ORDER_STATUS_VARIANTS[entry.status] ?? 'outline',
    };
  }
  return {
    label: formatEntryTypeLabel(entry.entryType, copy),
    variant: RECEIPT_TYPE_VARIANTS[entry.entryType] ?? 'outline',
  };
}

function matchesStatusFilter(
  entry: TransactionHistoryEntry,
  filter: StatusFilter,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'paid') {
    return entry.kind === 'order' && entry.status === 'paid';
  }
  if (filter === 'pending') {
    return entry.kind === 'order' && entry.status === 'pending_verification';
  }
  return (
    entry.kind === 'standalone' ||
    (entry.status !== 'paid' && entry.status !== 'pending_verification')
  );
}

function matchesFilter(
  entry: TransactionHistoryEntry,
  filter: StatusFilter,
  query: string,
  copy: BillingCopy,
): boolean {
  if (!matchesStatusFilter(entry, filter)) return false;

  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return true;
  const extra =
    entry.kind === 'order'
      ? [entry.transferReference, entry.coupleNote]
      : [entry.referenceCode, entry.adminNotes];
  const haystack = [getEntryTitle(entry, copy), entry.id, ...extra]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return haystack.includes(trimmed);
}

function computeStatusCounts(entries: TransactionHistoryEntry[]) {
  return {
    all: entries.length,
    paid: entries.filter((e) => matchesStatusFilter(e, 'paid')).length,
    pending: entries.filter((e) => matchesStatusFilter(e, 'pending')).length,
    other: entries.filter((e) => matchesStatusFilter(e, 'other')).length,
  };
}

function ReceiptList({
  receipts,
  copy,
}: {
  receipts: PaymentHistoryView[];
  copy: BillingCopy;
}) {
  return (
    <ul className="divide-y rounded-lg border">
      {receipts.map((receipt) => {
        const variant = RECEIPT_TYPE_VARIANTS[receipt.entryType] ?? 'outline';
        return (
          <li key={receipt.id} className="flex flex-col gap-1.5 p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant={variant}>
                  {formatEntryTypeLabel(receipt.entryType, copy)}
                </Badge>
                <span className="text-muted-foreground">
                  {formatPaymentMethodLabel(receipt.paymentMethod, copy)}
                </span>
              </div>
              <span className="font-mono font-semibold tabular-nums">
                {formatIdr(receipt.amountIdr)}
              </span>
            </div>
            <div className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-0.5">
              <span>
                {copy.recordedAtLabel}:{' '}
                {formatLocalTimestamp(receipt.recordedAt)}
              </span>
              {receipt.referenceCode && (
                <span className="font-mono">{receipt.referenceCode}</span>
              )}
            </div>
            {receipt.adminNotes && (
              <p className="text-muted-foreground wrap-anywhere">
                {receipt.adminNotes}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function StandaloneDetailBody({
  entry,
  copy,
}: {
  entry: StandaloneReceiptEntry;
  copy: BillingCopy;
}) {
  return (
    <div className="flex flex-col gap-4 text-sm">
      <div className="bg-muted/40 flex items-center justify-between rounded-lg border px-3.5 py-2.5">
        <span className="text-muted-foreground text-xs">Recorded amount</span>
        <span className="font-mono text-base font-semibold tabular-nums">
          {formatIdr(entry.amountIdr)}
        </span>
      </div>

      <p className="text-muted-foreground text-xs">{copy.standaloneNote}</p>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
        <dt className="text-muted-foreground">{copy.methodLabel}</dt>
        <dd className="text-right font-medium">
          {formatPaymentMethodLabel(entry.paymentMethod, copy)}
        </dd>
        <dt className="text-muted-foreground">{copy.recordedAtLabel}</dt>
        <dd className="text-right tabular-nums">
          {formatLocalTimestamp(entry.recordedAt)}
        </dd>
        {entry.referenceCode && (
          <>
            <dt className="text-muted-foreground">{copy.referenceLabel}</dt>
            <dd className="text-right font-mono wrap-anywhere">
              {entry.referenceCode}
            </dd>
          </>
        )}
      </dl>

      {entry.adminNotes && (
        <div className="bg-muted/30 rounded-lg border p-3 text-xs">
          <p className="text-muted-foreground mb-1 font-medium">
            {copy.notesLabel}
          </p>
          <p className="wrap-anywhere">{entry.adminNotes}</p>
        </div>
      )}
    </div>
  );
}

function OrderTransferDetails({
  entry,
  copy,
}: {
  entry: ReconciledOrderEntry;
  copy: BillingCopy;
}) {
  const hasDetails = Boolean(
    entry.transferReference ||
    entry.coupleNote ||
    entry.submittedAt ||
    entry.paidAt,
  );
  if (!hasDetails) return null;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
        Transfer Details
      </p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
        {entry.transferReference && (
          <>
            <dt className="text-muted-foreground">
              {copy.transferReferenceLabel}
            </dt>
            <dd className="text-right font-mono wrap-anywhere">
              {entry.transferReference}
            </dd>
          </>
        )}
        {entry.submittedAt && (
          <>
            <dt className="text-muted-foreground">{copy.submittedAtLabel}</dt>
            <dd className="text-right tabular-nums">
              {formatLocalTimestamp(entry.submittedAt)}
            </dd>
          </>
        )}
        {entry.paidAt && (
          <>
            <dt className="text-muted-foreground">Verified</dt>
            <dd className="text-right tabular-nums">
              {formatLocalTimestamp(entry.paidAt)}
            </dd>
          </>
        )}
      </dl>
      {entry.coupleNote && (
        <div className="bg-muted/30 rounded-lg border px-3 py-2 text-xs">
          <span className="text-muted-foreground">
            {copy.coupleNoteLabel}:{' '}
          </span>
          <span className="wrap-anywhere">{entry.coupleNote}</span>
        </div>
      )}
    </div>
  );
}

function OrderReceiptsBlock({
  entry,
  isOwner,
  copy,
}: {
  entry: ReconciledOrderEntry;
  isOwner: boolean;
  copy: BillingCopy;
}) {
  const emptyNotice =
    entry.status === 'pending_verification'
      ? copy.noReceiptPending
      : copy.noReceiptRecorded;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
          {copy.receiptsHeading}
        </p>
        {isOwner && entry.receiptsNetIdr !== null && (
          <span className="font-mono text-xs font-semibold tabular-nums">
            {copy.netRecordedLabel}: {formatIdr(entry.receiptsNetIdr)}
          </span>
        )}
      </div>
      {!isOwner ? (
        <p className="text-muted-foreground text-xs">
          {copy.receiptOwnerOnlyNotice}
        </p>
      ) : entry.receipts.length === 0 ? (
        <p className="text-muted-foreground text-xs">{emptyNotice}</p>
      ) : (
        <ReceiptList receipts={entry.receipts} copy={copy} />
      )}
    </div>
  );
}

function EntryDetailBody({
  weddingId,
  entry,
  isOwner,
  copy,
  onRequestCancel,
}: {
  weddingId: string;
  entry: TransactionHistoryEntry;
  isOwner: boolean;
  copy: BillingCopy;
  onRequestCancel: (orderId: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  if (entry.kind === 'standalone') {
    return <StandaloneDetailBody entry={entry} copy={copy} />;
  }

  function handleCopyLink(orderId: string) {
    const href = buildBillingOrderHref(weddingId, orderId);
    const fullUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${href}` : href;
    navigator.clipboard?.writeText(fullUrl).catch(() => {});
    setCopied(true);
    toast.success('Order link copied');
    setTimeout(() => setCopied(false), 1800);
  }

  const showOriginal =
    entry.hasAdjustments && entry.summaryAmountIdr !== entry.orderTotalIdr;

  return (
    <div className="flex flex-col gap-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground font-mono">
          {entry.billingOrderId}
        </span>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => handleCopyLink(entry.billingOrderId)}>
            {copied ? (
              <Check className="size-3.5" />
            ) : (
              <Copy className="size-3.5" />
            )}
            {copied ? 'Copied' : 'Copy link'}
          </Button>
          <Link
            href={buildBillingOrderHref(weddingId, entry.billingOrderId)}
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 px-1.5 py-1 underline underline-offset-4">
            <Link2 className="size-3" />
            {copy.directLinkLabel}
          </Link>
        </div>
      </div>

      {entry.items.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
            {copy.storedItemsLabel}
          </p>
          <ul className="divide-y rounded-lg border">
            {entry.items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                <span className="font-medium wrap-anywhere">
                  {item.labelSnapshot}
                </span>
                <span className="shrink-0 font-mono tabular-nums">
                  {formatIdr(item.unitPriceIdr)}
                </span>
              </li>
            ))}
            <li className="bg-muted/30 flex items-center justify-between gap-3 px-3 py-2 text-xs font-semibold">
              <span>{copy.orderTotalLabel}</span>
              <div className="flex flex-col items-end">
                <span className="font-mono tabular-nums">
                  {formatIdr(entry.summaryAmountIdr)}
                </span>
                {showOriginal && (
                  <span className="text-muted-foreground font-mono text-xs font-normal tabular-nums line-through">
                    {formatIdr(entry.orderTotalIdr)}
                  </span>
                )}
              </div>
            </li>
          </ul>
        </div>
      )}

      <OrderTransferDetails entry={entry} copy={copy} />

      <Separator />

      <OrderReceiptsBlock entry={entry} isOwner={isOwner} copy={copy} />

      {entry.canCancel && (
        <div className="flex items-center justify-between gap-2 border-t pt-4">
          {!isOwner ? (
            <span className="text-muted-foreground text-xs">
              {copy.ownerOnlyBadge}
            </span>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={() => onRequestCancel(entry.billingOrderId)}>
              <Ban className="size-3.5" />
              {copy.cancelPendingOrder}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function FilterToolbar({
  filter,
  onFilterChange,
  query,
  onQueryChange,
  counts,
}: {
  filter: StatusFilter;
  onFilterChange: (next: StatusFilter) => void;
  query: string;
  onQueryChange: (next: string) => void;
  counts: { all: number; paid: number; pending: number; other: number };
}) {
  const pills: { key: StatusFilter; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: counts.all },
    { key: 'paid', label: 'Paid', count: counts.paid },
    { key: 'pending', label: 'Pending', count: counts.pending },
    { key: 'other', label: 'Other', count: counts.other },
  ];

  return (
    <div className="flex flex-col gap-2.5 px-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-1.5">
        {pills.map((pill) => (
          <Button
            key={pill.key}
            type="button"
            variant={filter === pill.key ? 'default' : 'secondary'}
            size="xs"
            onClick={() => onFilterChange(pill.key)}
            className="rounded-full">
            {pill.label}
            <span className="tabular-nums opacity-80">{pill.count}</span>
          </Button>
        ))}
      </div>

      <div className="relative w-full sm:w-64">
        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
        <Input
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search orders or references..."
          className="h-8 pl-8 text-xs"
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Variant A: Flat Ledger + Detail Sheet                                      */
/* -------------------------------------------------------------------------- */
function VariantA({
  weddingId,
  summary,
  isOwner,
  copy,
  selectedOrderId,
  onRequestCancel,
}: {
  weddingId: string;
  summary: TransactionHistorySummary;
  isOwner: boolean;
  copy: BillingCopy;
  selectedOrderId: string | null;
  onRequestCancel: (orderId: string) => void;
}) {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState<string | null>(selectedOrderId);

  const counts = useMemo(
    () => computeStatusCounts(summary.entries),
    [summary.entries],
  );

  const filtered = useMemo(
    () => summary.entries.filter((e) => matchesFilter(e, filter, query, copy)),
    [summary.entries, filter, query, copy],
  );

  const activeEntry = useMemo(
    () => summary.entries.find((e) => e.id === activeId) ?? null,
    [summary.entries, activeId],
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Separated summary metrics + Account AI Credits callout */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch sm:justify-between">
        <div className="bg-card flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border px-4 py-3.5 shadow-xs">
          {isOwner ? (
            <>
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground text-xs">
                  {copy.netVerifiedLabel}
                </span>
                <span className="font-mono text-lg font-semibold tabular-nums">
                  {formatIdr(summary.reconciledNetPaidIdr)}
                </span>
              </div>
              <Separator
                orientation="vertical"
                className="hidden h-8 sm:block"
              />
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground text-xs">
                  {copy.pendingTotalLabel}
                </span>
                <span className="font-mono text-lg font-semibold tabular-nums">
                  {formatIdr(summary.pendingTotalIdr)}
                </span>
              </div>
            </>
          ) : (
            <span className="text-muted-foreground text-xs">
              {copy.receiptOwnerOnlyNotice}
            </span>
          )}
        </div>

        <div className="bg-muted/20 flex flex-col justify-center gap-0.5 rounded-lg border border-dashed px-4 py-3 text-xs sm:items-end sm:text-right">
          <span className="text-muted-foreground">
            {copy.accountCreditsNote}
          </span>
          <Link
            href="/dashboard/account"
            className="text-foreground inline-flex items-center gap-1 font-medium underline underline-offset-4">
            {copy.accountCreditsLink}
            <ExternalLink className="size-3" />
          </Link>
        </div>
      </div>

      {summary.entries.length === 0 ? (
        <Empty className="border-y py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ReceiptText aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>{copy.historyEmptyTitle}</EmptyTitle>
            <EmptyDescription>{copy.historyEmptyDescription}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <FilterToolbar
            filter={filter}
            onFilterChange={setFilter}
            query={query}
            onQueryChange={setQuery}
            counts={counts}
          />

          {filtered.length === 0 ? (
            <div className="text-muted-foreground border-y py-10 text-center text-sm">
              No transactions match your current filter.
            </div>
          ) : (
            <ul className="divide-y border-y">
              {filtered.map((entry) => {
                const badge = getEntryBadge(entry, copy);
                const amount = getEntryAmount(entry);
                const showOriginal =
                  entry.kind === 'order' &&
                  entry.hasAdjustments &&
                  entry.summaryAmountIdr !== entry.orderTotalIdr;

                return (
                  <li key={entry.id}>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setActiveId(entry.id)}
                      className="h-auto w-full items-center justify-between gap-4 rounded-none px-4 py-3.5 text-left font-normal">
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                          <span
                            title={formatLocalTimestamp(entry.occurredAt)}
                            className="text-muted-foreground text-xs">
                            {formatRelativeTime(entry.occurredAt)}
                          </span>
                          {entry.kind === 'order' &&
                            entry.receipts.length > 0 && (
                              <span className="text-muted-foreground text-xs">
                                · {entry.receipts.length}{' '}
                                {entry.receipts.length === 1
                                  ? 'receipt'
                                  : 'receipts'}
                              </span>
                            )}
                        </div>
                        <span className="truncate text-sm font-medium">
                          {getEntryTitle(entry, copy)}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <div className="flex flex-col items-end">
                          <span className="font-mono text-sm font-semibold tabular-nums">
                            {formatIdr(amount)}
                          </span>
                          {showOriginal && entry.kind === 'order' && (
                            <span className="text-muted-foreground font-mono text-xs tabular-nums line-through">
                              {formatIdr(entry.orderTotalIdr)}
                            </span>
                          )}
                        </div>
                        <ChevronRight className="text-muted-foreground size-4 shrink-0" />
                      </div>
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      <Sheet
        open={Boolean(activeEntry)}
        onOpenChange={(open) => {
          if (!open) setActiveId(null);
        }}>
        <SheetContent className="w-full overflow-y-auto px-6 sm:max-w-xl md:max-w-2xl">
          {activeEntry && (
            <>
              <SheetHeader className="px-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={getEntryBadge(activeEntry, copy).variant}>
                    {getEntryBadge(activeEntry, copy).label}
                  </Badge>
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {formatLocalTimestamp(activeEntry.occurredAt)}
                  </span>
                </div>
                <SheetTitle className="font-heading text-lg">
                  {getEntryTitle(activeEntry, copy)}
                </SheetTitle>
                <SheetDescription>
                  {activeEntry.kind === 'order'
                    ? 'Order breakdown, transfer details, and recorded receipts.'
                    : 'Standalone billing receipt or account adjustment.'}
                </SheetDescription>
              </SheetHeader>
              <div className="mt-4">
                <EntryDetailBody
                  weddingId={weddingId}
                  entry={activeEntry}
                  isOwner={isOwner}
                  copy={copy}
                  onRequestCancel={onRequestCancel}
                />
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function VariantBInspector({
  weddingId,
  activeEntry,
  activeIndex,
  totalCount,
  isOwner,
  copy,
  onStep,
  onRequestCancel,
}: {
  weddingId: string;
  activeEntry: TransactionHistoryEntry | null;
  activeIndex: number;
  totalCount: number;
  isOwner: boolean;
  copy: BillingCopy;
  onStep: (delta: -1 | 1) => void;
  onRequestCancel: (orderId: string) => void;
}) {
  if (!activeEntry) {
    return (
      <Card>
        <CardContent className="text-muted-foreground py-10 text-center text-xs">
          Select a transaction to inspect its receipt and details.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 border-b pb-3.5">
        <div className="flex items-center justify-between gap-2">
          <Badge variant={getEntryBadge(activeEntry, copy).variant}>
            {getEntryBadge(activeEntry, copy).label}
          </Badge>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={activeIndex <= 0}
              aria-label="Previous transaction"
              onClick={() => onStep(-1)}>
              <ChevronLeft className="size-3.5" />
            </Button>
            <span className="text-muted-foreground text-xs tabular-nums">
              {activeIndex + 1}/{totalCount}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={activeIndex >= totalCount - 1}
              aria-label="Next transaction"
              onClick={() => onStep(1)}>
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>
        <CardTitle className="font-heading text-base/snug">
          {getEntryTitle(activeEntry, copy)}
        </CardTitle>
        <CardDescription className="text-xs tabular-nums">
          {formatLocalTimestamp(activeEntry.occurredAt)}
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-4">
        <EntryDetailBody
          weddingId={weddingId}
          entry={activeEntry}
          isOwner={isOwner}
          copy={copy}
          onRequestCancel={onRequestCancel}
        />
      </CardContent>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Variant B: Split Transaction Inbox (Master Ledger + Sticky Inspector)      */
/* -------------------------------------------------------------------------- */
function VariantB({
  weddingId,
  summary,
  isOwner,
  copy,
  selectedOrderId,
  onRequestCancel,
}: {
  weddingId: string;
  summary: TransactionHistorySummary;
  isOwner: boolean;
  copy: BillingCopy;
  selectedOrderId: string | null;
  onRequestCancel: (orderId: string) => void;
}) {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');

  const counts = useMemo(
    () => computeStatusCounts(summary.entries),
    [summary.entries],
  );

  const filtered = useMemo(
    () => summary.entries.filter((e) => matchesFilter(e, filter, query, copy)),
    [summary.entries, filter, query, copy],
  );

  const [selectedId, setSelectedId] = useState<string | null>(
    selectedOrderId ?? summary.entries[0]?.id ?? null,
  );

  const activeIndex = useMemo(() => {
    const idx = filtered.findIndex((e) => e.id === selectedId);
    return idx >= 0 ? idx : filtered.length > 0 ? 0 : -1;
  }, [filtered, selectedId]);

  const activeEntry = activeIndex >= 0 ? filtered[activeIndex] : null;

  if (summary.entries.length === 0) {
    return (
      <Empty className="border-y py-12">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ReceiptText aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>{copy.historyEmptyTitle}</EmptyTitle>
          <EmptyDescription>{copy.historyEmptyDescription}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <FilterToolbar
        filter={filter}
        onFilterChange={setFilter}
        query={query}
        onQueryChange={setQuery}
        counts={counts}
      />

      <div className="flex flex-col items-start gap-6 lg:flex-row">
        {/* Left: Master Ledger */}
        <div className="flex w-full min-w-0 flex-1 flex-col gap-3">
          {filtered.length === 0 ? (
            <div className="text-muted-foreground border-y py-10 text-center text-sm">
              No transactions match your current filter.
            </div>
          ) : (
            <ul className="divide-y border-y">
              {filtered.map((entry) => {
                const badge = getEntryBadge(entry, copy);
                const amount = getEntryAmount(entry);
                const isActive = activeEntry?.id === entry.id;

                return (
                  <li key={entry.id}>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setSelectedId(entry.id)}
                      className={cn(
                        'h-auto w-full items-start justify-between gap-3 rounded-none p-3 text-left font-normal',
                        isActive &&
                          'bg-muted/30 ring-primary/40 ring-1 ring-inset',
                      )}>
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                          <span
                            title={formatLocalTimestamp(entry.occurredAt)}
                            className="text-muted-foreground text-xs">
                            {formatRelativeTime(entry.occurredAt)}
                          </span>
                        </div>
                        <span className="line-clamp-1 text-sm font-medium">
                          {getEntryTitle(entry, copy)}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-sm font-semibold tabular-nums">
                        {formatIdr(amount)}
                      </span>
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Subtle reconciled footer below master list */}
          <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
            {isOwner && (
              <div className="flex flex-wrap items-center gap-4">
                <span>
                  {copy.netVerifiedLabel}:{' '}
                  <strong className="text-foreground font-mono tabular-nums">
                    {formatIdr(summary.reconciledNetPaidIdr)}
                  </strong>
                </span>
                {summary.pendingTotalIdr > 0 && (
                  <span>
                    {copy.pendingTotalLabel}:{' '}
                    <strong className="text-foreground font-mono tabular-nums">
                      {formatIdr(summary.pendingTotalIdr)}
                    </strong>
                  </span>
                )}
              </div>
            )}
            <Link
              href="/dashboard/account"
              className="text-foreground inline-flex items-center gap-1 underline underline-offset-4">
              {copy.accountCreditsLink}
              <ExternalLink className="size-3" />
            </Link>
          </div>
        </div>

        {/* Right: Sticky Inspector Card */}
        <aside className="w-full shrink-0 lg:sticky lg:top-6 lg:w-96">
          <VariantBInspector
            weddingId={weddingId}
            activeEntry={activeEntry}
            activeIndex={activeIndex}
            totalCount={filtered.length}
            isOwner={isOwner}
            copy={copy}
            onStep={(delta) => {
              const next = filtered[activeIndex + delta];
              if (next) setSelectedId(next.id);
            }}
            onRequestCancel={onRequestCancel}
          />
        </aside>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Variant C: Timeline Statement + Summary Rail                               */
/* -------------------------------------------------------------------------- */
function VariantC({
  weddingId,
  summary,
  isOwner,
  copy,
  onRequestCancel,
}: {
  weddingId: string;
  summary: TransactionHistorySummary;
  isOwner: boolean;
  copy: BillingCopy;
  onRequestCancel: (orderId: string) => void;
}) {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [dialogEntry, setDialogEntry] =
    useState<TransactionHistoryEntry | null>(null);

  const filtered = useMemo(
    () => summary.entries.filter((e) => matchesFilter(e, filter, '', copy)),
    [summary.entries, filter, copy],
  );

  function renderNodeIcon(entry: TransactionHistoryEntry) {
    if (entry.kind === 'standalone') {
      return <Sparkles className="text-primary size-3.5" />;
    }
    if (entry.status === 'paid') {
      return <CheckCircle2 className="text-primary size-3.5" />;
    }
    if (entry.status === 'pending_verification') {
      return <Clock className="size-3.5 text-amber-600" />;
    }
    if (entry.status === 'refunded') {
      return <RotateCcw className="text-destructive size-3.5" />;
    }
    return <Ban className="text-muted-foreground size-3.5" />;
  }

  return (
    <div className="flex flex-col items-start gap-6 lg:flex-row">
      {/* Left: Chronological Statement Timeline */}
      <div className="w-full min-w-0 flex-1">
        {summary.entries.length === 0 ? (
          <Empty className="border-y py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ReceiptText aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>{copy.historyEmptyTitle}</EmptyTitle>
              <EmptyDescription>
                {copy.historyEmptyDescription}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : filtered.length === 0 ? (
          <div className="text-muted-foreground border-y py-10 text-center text-sm">
            No transactions in this category.
          </div>
        ) : (
          <div className="relative pl-8">
            <div
              aria-hidden="true"
              className="bg-primary/20 absolute inset-y-3 left-3 w-0.5"
            />
            <ol className="flex flex-col gap-6">
              {filtered.map((entry) => {
                const badge = getEntryBadge(entry, copy);
                const amount = getEntryAmount(entry);

                return (
                  <li key={entry.id} className="relative">
                    <span
                      aria-hidden="true"
                      className="bg-background ring-border absolute top-1 -left-8 flex size-6 items-center justify-center rounded-full ring-1">
                      {renderNodeIcon(entry)}
                    </span>

                    <div className="border-b pb-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-col gap-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant={badge.variant}>{badge.label}</Badge>
                            <span
                              title={formatLocalTimestamp(entry.occurredAt)}
                              className="text-muted-foreground text-xs">
                              {formatRelativeTime(entry.occurredAt)}
                            </span>
                          </div>
                          <h3 className="text-sm font-medium">
                            {getEntryTitle(entry, copy)}
                          </h3>
                        </div>
                        <span className="font-mono text-sm font-semibold tabular-nums">
                          {formatIdr(amount)}
                        </span>
                      </div>

                      {/* Inline line items preview */}
                      {entry.kind === 'order' && entry.items.length > 0 && (
                        <ul className="text-muted-foreground mt-2.5 flex flex-col gap-1 text-xs">
                          {entry.items.map((item) => (
                            <li
                              key={item.id}
                              className="flex items-center justify-between gap-2">
                              <span>{item.labelSnapshot}</span>
                              <span className="font-mono tabular-nums">
                                {formatIdr(item.unitPriceIdr)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {entry.kind === 'standalone' && entry.adminNotes && (
                        <p className="text-muted-foreground mt-2 text-xs">
                          {entry.adminNotes}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => setDialogEntry(entry)}>
                          <ReceiptText className="size-3" />
                          Full receipt
                        </Button>
                        {entry.kind === 'order' &&
                          entry.canCancel &&
                          isOwner && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              className="text-destructive hover:text-destructive"
                              onClick={() =>
                                onRequestCancel(entry.billingOrderId)
                              }>
                              <Ban className="size-3" />
                              {copy.cancelPendingOrder}
                            </Button>
                          )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>

      {/* Right: Sticky Summary Rail */}
      <aside className="w-full shrink-0 lg:sticky lg:top-6 lg:w-76">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Wallet className="text-primary size-4" />
              Billing Summary
            </CardTitle>
            <CardDescription className="text-xs">
              Reconciled totals for this wedding.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            {isOwner ? (
              <dl className="flex flex-col gap-2 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">
                    {copy.netVerifiedLabel}
                  </dt>
                  <dd className="font-mono font-semibold tabular-nums">
                    {formatIdr(summary.reconciledNetPaidIdr)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">
                    {copy.pendingTotalLabel}
                  </dt>
                  <dd className="font-mono font-semibold tabular-nums">
                    {formatIdr(summary.pendingTotalIdr)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">Total entries</dt>
                  <dd className="font-mono font-semibold tabular-nums">
                    {summary.entries.length}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-muted-foreground text-xs">
                {copy.receiptOwnerOnlyNotice}
              </p>
            )}

            <Separator />

            <div className="flex flex-col gap-1.5">
              <p className="text-muted-foreground text-xs font-medium">
                Filter timeline
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'paid', 'pending', 'other'] as StatusFilter[]).map(
                  (f) => (
                    <Button
                      key={f}
                      type="button"
                      variant={filter === f ? 'default' : 'secondary'}
                      size="xs"
                      onClick={() => setFilter(f)}
                      className="capitalize">
                      {f}
                    </Button>
                  ),
                )}
              </div>
            </div>
          </CardContent>
          <CardFooter className="border-t pt-3">
            <Link
              href="/dashboard/account"
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs underline underline-offset-4">
              {copy.accountCreditsLink}
              <ExternalLink className="size-3" />
            </Link>
          </CardFooter>
        </Card>
      </aside>

      <Dialog
        open={Boolean(dialogEntry)}
        onOpenChange={(open) => {
          if (!open) setDialogEntry(null);
        }}>
        <DialogContent className="max-h-screen overflow-y-auto sm:max-w-lg">
          {dialogEntry && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <Badge variant={getEntryBadge(dialogEntry, copy).variant}>
                    {getEntryBadge(dialogEntry, copy).label}
                  </Badge>
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {formatLocalTimestamp(dialogEntry.occurredAt)}
                  </span>
                </div>
                <DialogTitle className="font-heading text-lg">
                  {getEntryTitle(dialogEntry, copy)}
                </DialogTitle>
                <DialogDescription>
                  Complete transaction record and receipts.
                </DialogDescription>
              </DialogHeader>
              <EntryDetailBody
                weddingId={weddingId}
                entry={dialogEntry}
                isOwner={isOwner}
                copy={copy}
                onRequestCancel={(orderId) => {
                  setDialogEntry(null);
                  onRequestCancel(orderId);
                }}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Root Prototype Switcher                                                    */
/* -------------------------------------------------------------------------- */
function resolveVariant(raw: string | null): VariantKey {
  const upper = raw?.toUpperCase();
  if (upper === 'B' || upper === 'C') return upper;
  return 'A';
}

function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return (
    el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable
  );
}

export function HistoryPrototype({
  weddingId,
  summary,
  isOwner,
  locale,
  selectedOrderId = null,
}: {
  weddingId: string;
  summary: TransactionHistorySummary;
  isOwner: boolean;
  locale?: string;
  selectedOrderId?: string | null;
}) {
  const copy = getBillingCopy(locale);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const currentVariant = resolveVariant(searchParams.get('variant'));

  const [dataMode, setDataMode] = useState<DataMode>(
    summary.entries.length > 0 ? 'real' : 'sample',
  );
  const [cancelOrderId, setCancelOrderId] = useState<string | null>(null);

  const effectiveSummary: TransactionHistorySummary = useMemo(() => {
    if (dataMode === 'empty') {
      return { reconciledNetPaidIdr: 0, pendingTotalIdr: 0, entries: [] };
    }
    if (dataMode === 'sample') return SAMPLE_SUMMARY;
    return summary;
  }, [dataMode, summary]);

  const matchingOrderExists = useMemo(
    () =>
      Boolean(
        selectedOrderId &&
        effectiveSummary.entries.some(
          (e) => e.kind === 'order' && e.billingOrderId === selectedOrderId,
        ),
      ),
    [selectedOrderId, effectiveSummary.entries],
  );

  function setVariant(next: VariantKey) {
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', 'history');
    params.set('variant', next);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function stepVariant(delta: -1 | 1) {
    const idx = VARIANTS.findIndex((v) => v.key === currentVariant);
    const next = VARIANTS[(idx + delta + VARIANTS.length) % VARIANTS.length];
    setVariant(next.key);
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (isEditableTarget(event.target)) return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        stepVariant(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        stepVariant(1);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const currentMeta = VARIANTS.find((v) => v.key === currentVariant)!;

  return (
    <div className="pb-20">
      {selectedOrderId && !matchingOrderExists && (
        <Alert className="mb-4">
          <AlertTitle>{copy.orderNotFoundTitle}</AlertTitle>
          <AlertDescription>{copy.orderNotFoundDescription}</AlertDescription>
        </Alert>
      )}

      {currentVariant === 'A' && (
        <VariantA
          weddingId={weddingId}
          summary={effectiveSummary}
          isOwner={isOwner}
          copy={copy}
          selectedOrderId={selectedOrderId}
          onRequestCancel={setCancelOrderId}
        />
      )}
      {currentVariant === 'B' && (
        <VariantB
          weddingId={weddingId}
          summary={effectiveSummary}
          isOwner={isOwner}
          copy={copy}
          selectedOrderId={selectedOrderId}
          onRequestCancel={setCancelOrderId}
        />
      )}
      {currentVariant === 'C' && (
        <VariantC
          weddingId={weddingId}
          summary={effectiveSummary}
          isOwner={isOwner}
          copy={copy}
          onRequestCancel={setCancelOrderId}
        />
      )}

      {/* Cancel pending order confirmation dialog (prototype stub) */}
      <AlertDialog
        open={Boolean(cancelOrderId)}
        onOpenChange={(open) => {
          if (!open) setCancelOrderId(null);
        }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel pending order?</AlertDialogTitle>
            <AlertDialogDescription>
              This will cancel order{' '}
              <span className="font-mono">{cancelOrderId}</span> so you can
              adjust your features and submit a new checkout. (Prototype stub —
              no database write.)
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep order</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                toast.success('Prototype stub: pending order cancelled');
                setCancelOrderId(null);
              }}>
              Cancel order
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Floating prototype switcher (dev only) */}
      {process.env.NODE_ENV !== 'production' && (
        <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-zinc-900 px-3 py-1.5 text-xs text-zinc-100 shadow-lg ring-1 ring-white/15">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => stepVariant(-1)}
            aria-label="Previous variant"
            className="rounded-full text-zinc-100 hover:bg-white/10 hover:text-zinc-100">
            <ChevronLeft className="size-3.5" />
          </Button>
          <span className="min-w-48 text-center font-medium">
            {currentMeta.key} ({currentMeta.name})
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => stepVariant(1)}
            aria-label="Next variant"
            className="rounded-full text-zinc-100 hover:bg-white/10 hover:text-zinc-100">
            <ChevronRight className="size-3.5" />
          </Button>

          <span className="h-4 w-px bg-white/20" />

          <div className="flex items-center gap-1">
            {(['sample', 'real', 'empty'] as DataMode[]).map((mode) => (
              <Button
                key={mode}
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => setDataMode(mode)}
                className={cn(
                  'h-6 rounded-full px-2 capitalize',
                  dataMode === mode
                    ? 'bg-white font-medium text-zinc-900 hover:bg-white hover:text-zinc-900'
                    : 'text-zinc-300 hover:bg-white/10 hover:text-zinc-100',
                )}>
                {mode}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
