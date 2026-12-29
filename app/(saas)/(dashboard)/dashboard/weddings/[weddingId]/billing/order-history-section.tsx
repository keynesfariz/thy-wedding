'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { ChevronDown, Link2, ReceiptText } from 'lucide-react';
import { cn } from 'cn';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Separator } from '@/components/ui/separator';
import { toast } from '@/components/ui/toast';
import { formatUtcTimestamp } from '@/lib/billing/format';
import {
  formatEntryTypeLabel,
  formatPaymentMethodLabel,
  getBillingCopy,
  type BillingCopy,
} from '@/lib/billing/history-copy';
import { formatIdr } from '@/lib/billing/idr';
import {
  buildBillingOrderHref,
  reconcileTransactionHistory,
  type ReconciledOrderEntry,
  type StandaloneReceiptEntry,
} from '@/lib/billing/transaction-history';
import { cancelPendingWeddingOrderAction } from '@/lib/billing/wedding-actions';
import type {
  BillingOrderView,
  PaymentHistoryView,
} from '@/lib/billing/wedding-data';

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

function ReceiptDetailsList({
  receipts,
  copy,
}: {
  receipts: PaymentHistoryView[];
  copy: BillingCopy;
}) {
  return (
    <ul className="flex flex-col gap-2">
      {receipts.map((receipt) => {
        const variant = RECEIPT_TYPE_VARIANTS[receipt.entryType] ?? 'outline';
        return (
          <li
            key={receipt.id}
            className="bg-muted/40 flex flex-col gap-1.5 rounded-lg border p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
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
            <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
              <span>
                {copy.recordedAtLabel}: {formatUtcTimestamp(receipt.recordedAt)}{' '}
                UTC
              </span>
              {receipt.referenceCode && (
                <span>
                  {copy.referenceLabel}: {receipt.referenceCode}
                </span>
              )}
            </div>
            {receipt.adminNotes && (
              <p className="text-muted-foreground wrap-anywhere">
                {copy.notesLabel}: {receipt.adminNotes}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function OrderReceiptsSection({
  entry,
  isOwner,
  copy,
}: {
  entry: ReconciledOrderEntry;
  isOwner: boolean;
  copy: BillingCopy;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
        {copy.receiptsHeading}
      </p>
      {!isOwner ? (
        <p className="text-muted-foreground text-xs">
          {copy.receiptOwnerOnlyNotice}
        </p>
      ) : entry.receipts.length === 0 ? (
        <p className="text-muted-foreground text-xs">
          {entry.status === 'pending_verification'
            ? copy.noReceiptPending
            : copy.noReceiptRecorded}
        </p>
      ) : (
        <>
          <ReceiptDetailsList receipts={entry.receipts} copy={copy} />
          {entry.receiptsNetIdr !== null && (
            <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>{copy.netRecordedLabel}</span>
              <span className="font-mono font-semibold tabular-nums">
                {formatIdr(entry.receiptsNetIdr)}
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function OrderStoredItems({
  entry,
  copy,
}: {
  entry: ReconciledOrderEntry;
  copy: BillingCopy;
}) {
  if (!entry.items.length) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
        {copy.storedItemsLabel}
      </p>
      <ul className="flex flex-col gap-1 text-xs">
        {entry.items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3">
            <span className="wrap-anywhere">{item.labelSnapshot}</span>
            <span className="shrink-0 font-mono tabular-nums">
              {formatIdr(item.unitPriceIdr)}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-3 pt-1 text-xs font-medium">
        <span>{copy.orderTotalLabel}</span>
        <span className="font-mono tabular-nums">
          {formatIdr(entry.orderTotalIdr)}
        </span>
      </div>
    </div>
  );
}

function OrderMetadataDetails({
  entry,
  copy,
}: {
  entry: ReconciledOrderEntry;
  copy: BillingCopy;
}) {
  const hasMetadata = Boolean(
    entry.transferReference ||
    entry.coupleNote ||
    entry.submittedAt ||
    entry.paidAt,
  );
  if (!hasMetadata) return null;
  return (
    <div className="text-muted-foreground flex flex-col gap-1 text-xs">
      {entry.transferReference && (
        <p className="wrap-anywhere">
          {copy.transferReferenceLabel}: {entry.transferReference}
        </p>
      )}
      {entry.coupleNote && (
        <p className="wrap-anywhere">
          {copy.coupleNoteLabel}: {entry.coupleNote}
        </p>
      )}
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {entry.submittedAt && (
          <span>
            {copy.submittedAtLabel}: {formatUtcTimestamp(entry.submittedAt)} UTC
          </span>
        )}
        {entry.paidAt && (
          <span>
            {copy.paidAtLabel}: {formatUtcTimestamp(entry.paidAt)} UTC
          </span>
        )}
      </div>
    </div>
  );
}

function OrderCancelAction({
  orderId,
  canCancel,
  isOwner,
  pending,
  copy,
  onCancel,
}: {
  orderId: string;
  canCancel: boolean;
  isOwner: boolean;
  pending: boolean;
  copy: BillingCopy;
  onCancel: (orderId: string) => void;
}) {
  if (!canCancel) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 pt-1">
      <Button
        variant="outline"
        size="sm"
        disabled={!isOwner || pending}
        onClick={() => onCancel(orderId)}>
        {pending ? copy.cancellingOrder : copy.cancelPendingOrder}
      </Button>
      {!isOwner && (
        <span className="text-muted-foreground text-xs">
          {copy.ownerOnlyBadge}
        </span>
      )}
    </div>
  );
}

function OrderHistoryRow({
  weddingId,
  entry,
  isOwner,
  isOpen,
  isHighlighted,
  pending,
  copy,
  onToggle,
  onCancel,
}: {
  weddingId: string;
  entry: ReconciledOrderEntry;
  isOwner: boolean;
  isOpen: boolean;
  isHighlighted: boolean;
  pending: boolean;
  copy: BillingCopy;
  onToggle: (open: boolean) => void;
  onCancel: (orderId: string) => void;
}) {
  const statusLabel = copy.orderStatus[entry.status] ?? entry.status;
  const statusVariant = ORDER_STATUS_VARIANTS[entry.status] ?? 'outline';
  const showOriginal =
    entry.hasAdjustments && entry.summaryAmountIdr !== entry.orderTotalIdr;

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={onToggle}
      id={`order-${entry.billingOrderId}`}
      data-order-id={entry.billingOrderId}
      data-highlighted={isHighlighted ? 'true' : undefined}
      className={cn(
        'rounded-xl border transition-colors',
        isHighlighted && 'ring-ring ring-2',
      )}>
      <CollapsibleTrigger className="hover:bg-muted/40 focus-visible:ring-ring/50 flex min-h-11 w-full items-start justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm focus-visible:ring-2 focus-visible:outline-none">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusVariant}>{statusLabel}</Badge>
            <span className="text-muted-foreground text-xs tabular-nums">
              {formatUtcTimestamp(entry.occurredAt)} UTC
            </span>
          </div>
          <span className="font-medium wrap-anywhere">
            {describeOrder(entry, copy)}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <div className="flex flex-col items-end">
            <span className="font-mono font-semibold tabular-nums">
              {formatIdr(entry.summaryAmountIdr)}
            </span>
            {showOriginal && (
              <span className="text-muted-foreground font-mono text-xs tabular-nums">
                {copy.originalLabel}: {formatIdr(entry.orderTotalIdr)}
              </span>
            )}
          </div>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              'text-muted-foreground size-4 shrink-0 transition-transform motion-reduce:transition-none',
              isOpen && 'rotate-180',
            )}
          />
        </div>
      </CollapsibleTrigger>

      <CollapsibleContent className="border-t px-4 py-3.5 text-sm">
        <div className="flex flex-col gap-3">
          <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono wrap-anywhere">
              {copy.orderIdLabel}: {entry.billingOrderId}
            </span>
            <Link
              href={buildBillingOrderHref(weddingId, entry.billingOrderId)}
              className="text-foreground inline-flex items-center gap-1 underline underline-offset-4">
              <Link2 aria-hidden="true" className="size-3.5" />
              {copy.directLinkLabel}
            </Link>
          </div>
          <OrderStoredItems entry={entry} copy={copy} />
          <OrderMetadataDetails entry={entry} copy={copy} />
          <Separator />
          <OrderReceiptsSection entry={entry} isOwner={isOwner} copy={copy} />
          <OrderCancelAction
            orderId={entry.billingOrderId}
            canCancel={entry.canCancel}
            isOwner={isOwner}
            pending={pending}
            copy={copy}
            onCancel={onCancel}
          />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function StandaloneHistoryRow({
  entry,
  isOpen,
  copy,
  onToggle,
}: {
  entry: StandaloneReceiptEntry;
  isOpen: boolean;
  copy: BillingCopy;
  onToggle: (open: boolean) => void;
}) {
  const statusLabel = formatEntryTypeLabel(entry.entryType, copy);
  const statusVariant = RECEIPT_TYPE_VARIANTS[entry.entryType] ?? 'outline';
  const description = describeStandalone(entry, copy);
  const timestamp = formatUtcTimestamp(entry.occurredAt);

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={onToggle}
      className="rounded-xl border">
      <CollapsibleTrigger className="hover:bg-muted/40 focus-visible:ring-ring/50 flex min-h-11 w-full items-start justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm focus-visible:ring-2 focus-visible:outline-none">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusVariant}>{statusLabel}</Badge>
            <span className="text-muted-foreground text-xs tabular-nums">
              {timestamp} UTC
            </span>
          </div>
          <span className="font-medium wrap-anywhere">{description}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="font-mono font-semibold tabular-nums">
            {formatIdr(entry.amountIdr)}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              'text-muted-foreground size-4 shrink-0 transition-transform motion-reduce:transition-none',
              isOpen && 'rotate-180',
            )}
          />
        </div>
      </CollapsibleTrigger>

      <CollapsibleContent className="border-t px-4 py-3.5 text-xs">
        <div className="text-muted-foreground flex flex-col gap-1.5">
          <p>{copy.standaloneNote}</p>
          <p>
            {copy.methodLabel}:{' '}
            {formatPaymentMethodLabel(entry.paymentMethod, copy)}
          </p>
          {entry.referenceCode && (
            <p className="wrap-anywhere">
              {copy.referenceLabel}: {entry.referenceCode}
            </p>
          )}
          <p>
            {copy.recordedAtLabel}: {formatUtcTimestamp(entry.recordedAt)} UTC
          </p>
          {entry.adminNotes && (
            <p className="wrap-anywhere">
              {copy.notesLabel}: {entry.adminNotes}
            </p>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function OrderHistorySection({
  weddingId,
  orders,
  paymentHistories,
  isOwner,
  locale,
  selectedOrderId = null,
}: {
  weddingId: string;
  orders: BillingOrderView[];
  paymentHistories: PaymentHistoryView[];
  isOwner: boolean;
  locale?: string;
  selectedOrderId?: string | null;
}) {
  const copy = getBillingCopy(locale);
  const [pending, startTransition] = useTransition();

  const summary = useMemo(
    () => reconcileTransactionHistory(orders, paymentHistories),
    [orders, paymentHistories],
  );

  const matchingOrderExists = useMemo(
    () =>
      Boolean(
        selectedOrderId &&
        summary.entries.some(
          (entry) =>
            entry.kind === 'order' && entry.billingOrderId === selectedOrderId,
        ),
      ),
    [selectedOrderId, summary.entries],
  );

  const [expandedIds, setExpandedIds] = useState<Set<string>>(() =>
    matchingOrderExists && selectedOrderId
      ? new Set([selectedOrderId])
      : new Set(),
  );
  const [syncedOrderId, setSyncedOrderId] = useState<string | null>(
    selectedOrderId,
  );

  if (selectedOrderId !== syncedOrderId) {
    setSyncedOrderId(selectedOrderId);
    if (selectedOrderId && matchingOrderExists) {
      setExpandedIds((prev) => new Set([...prev, selectedOrderId]));
    }
  }

  useEffect(() => {
    if (!selectedOrderId || !matchingOrderExists) return;
    const target = document.getElementById(`order-${selectedOrderId}`);
    if (!target || typeof target.scrollIntoView !== 'function') return;
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      block: 'nearest',
    });
  }, [selectedOrderId, matchingOrderExists]);

  function toggleRow(id: string, open: boolean) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (open) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function handleCancelOrder(orderId: string) {
    startTransition(async () => {
      const res = await cancelPendingWeddingOrderAction({
        weddingId,
        orderId,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(copy.cancelSuccess);
      }
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>
            <h2 className="font-heading text-xl">{copy.historyHeading}</h2>
          </CardTitle>
          {isOwner && summary.entries.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="bg-muted/60 flex items-center gap-1.5 rounded-full px-3 py-1">
                <span className="text-muted-foreground">
                  {copy.netVerifiedLabel}:
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatIdr(summary.reconciledNetPaidIdr)}
                </span>
              </div>
              {summary.pendingTotalIdr > 0 && (
                <div className="bg-muted/60 flex items-center gap-1.5 rounded-full px-3 py-1">
                  <span className="text-muted-foreground">
                    {copy.pendingTotalLabel}:
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatIdr(summary.pendingTotalIdr)}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
        <p className="text-muted-foreground text-xs">
          {copy.accountCreditsNote}{' '}
          <Link
            href="/dashboard/account"
            className="text-foreground underline underline-offset-4">
            {copy.accountCreditsLink}
          </Link>
        </p>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {selectedOrderId && !matchingOrderExists && (
          <Alert>
            <AlertTitle>{copy.orderNotFoundTitle}</AlertTitle>
            <AlertDescription>{copy.orderNotFoundDescription}</AlertDescription>
          </Alert>
        )}

        {summary.entries.length === 0 ? (
          <Empty>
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
        ) : (
          <div className="flex flex-col gap-2.5">
            {summary.entries.map((entry) =>
              entry.kind === 'order' ? (
                <OrderHistoryRow
                  key={entry.id}
                  weddingId={weddingId}
                  entry={entry}
                  isOwner={isOwner}
                  isOpen={expandedIds.has(entry.id)}
                  isHighlighted={selectedOrderId === entry.billingOrderId}
                  pending={pending}
                  copy={copy}
                  onToggle={(open) => toggleRow(entry.id, open)}
                  onCancel={handleCancelOrder}
                />
              ) : (
                <StandaloneHistoryRow
                  key={entry.id}
                  entry={entry}
                  isOpen={expandedIds.has(entry.id)}
                  copy={copy}
                  onToggle={(open) => toggleRow(entry.id, open)}
                />
              ),
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
