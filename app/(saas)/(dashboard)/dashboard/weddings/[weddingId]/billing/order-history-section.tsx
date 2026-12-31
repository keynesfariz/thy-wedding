'use client';
import { useSyncExternalStore, useState, useTransition } from 'react';
import Link from 'next/link';
import { ToggleGroup, Toggle } from '@ui-sdk/react/toggle';
import {
  ChevronRight,
  Copy,
  ExternalLink,
  Link2,
  ReceiptText,
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Separator } from '@/components/ui/separator';
import { toast } from '@/components/ui/toast';
import {
  formatEntryTypeLabel,
  formatPaymentMethodLabel,
  getBillingCopy,
  resolveBillingLocale,
  type BillingCopy,
} from '@/lib/billing/history-copy';
import { formatIdr } from '@/lib/billing/idr';
import {
  buildBillingOrderHref,
  type ReconciledOrderEntry,
  type StandaloneReceiptEntry,
  type TransactionHistorySummary,
} from '@/lib/billing/transaction-history';
import { cancelPendingWeddingOrderAction } from '@/lib/billing/wedding-actions';
import type { PaymentHistoryView } from '@/lib/billing/wedding-data';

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

type Entry = TransactionHistorySummary['entries'][number];

function statusGroup(entry: Entry) {
  if (entry.kind !== 'order') return 'other';
  if (entry.status === 'pending_verification') return 'pending';
  return entry.status === 'paid' ? 'paid' : 'other';
}

function entryTitle(entry: Entry, copy: BillingCopy) {
  return entry.kind === 'order'
    ? describeOrder(entry, copy)
    : describeStandalone(entry, copy);
}

function matchesQuery(entry: Entry, query: string, copy: BillingCopy) {
  if (!query) return true;
  const refs =
    entry.kind === 'order'
      ? [
          entry.transferReference,
          entry.coupleNote,
          ...entry.receipts.map((receipt) => receipt.referenceCode),
        ]
      : [entry.referenceCode, entry.adminNotes];
  return [entry.id, entryTitle(entry, copy), ...refs]
    .join(' ')
    .toLowerCase()
    .includes(query);
}

function subscribeMinutes(refresh: () => void) {
  const id = window.setInterval(refresh, 60000);
  window.addEventListener('focus', refresh);
  return () => {
    window.clearInterval(id);
    window.removeEventListener('focus', refresh);
  };
}

function minuteSnapshot() {
  return Math.floor(Date.now() / 60000);
}

const intervals = [
  [525600, 'year'],
  [43200, 'month'],
  [10080, 'week'],
  [1440, 'day'],
  [60, 'hour'],
  [1, 'minute'],
] as const;

function relativeTime(
  iso: string,
  now: number,
  formatter: Intl.RelativeTimeFormat,
) {
  const minutes = Date.parse(iso) / 60000 - now;
  if (!Number.isFinite(minutes)) return iso;
  const interval = intervals.find(
    ([duration]) => Math.abs(minutes) >= duration,
  );
  if (!interval) return formatter.format(0, 'second');
  const [duration, unit] = interval;
  return formatter.format(Math.round(minutes / duration), unit);
}

const localTimestamp = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function formatLocalTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return localTimestamp.format(date);
}

function getEntryBadge(entry: Entry, copy: BillingCopy) {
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
            <div className="flex flex-wrap items-center justify-between gap-2">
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
                <span className="font-mono wrap-anywhere">
                  {copy.referenceLabel}: {receipt.referenceCode}
                </span>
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
        {copy.transferHeading}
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
            <dt className="text-muted-foreground">{copy.paidAtLabel}</dt>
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
      <div className="flex flex-wrap items-center justify-between gap-2">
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

function OrderCancelAction({
  entry,
  isOwner,
  copy,
  weddingId,
  onCancelled,
}: {
  entry: ReconciledOrderEntry;
  isOwner: boolean;
  copy: BillingCopy;
  weddingId: string;
  onCancelled: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  if (!entry.canCancel) return null;
  if (!isOwner)
    return (
      <Button disabled variant="outline" size="sm">
        {copy.cancelPendingOrder}
      </Button>
    );
  function confirm() {
    startTransition(async () => {
      const { error } = await cancelPendingWeddingOrderAction({
        orderId: entry.billingOrderId,
        weddingId,
      });
      setOpen(false);
      if (error) {
        toast.error(error);
        return;
      }
      onCancelled();
      toast.success(copy.cancelSuccess);
    });
  }
  return (
    <div className="border-t pt-4">
      <AlertDialog open={open} onOpenChange={setOpen} dismissible={!pending}>
        <AlertDialogTrigger
          render={
            <Button variant="destructive" size="sm" disabled={pending} />
          }>
          {copy.cancelPendingOrder}
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{copy.cancelPrompt}</AlertDialogTitle>
            <AlertDialogDescription>
              {copy.cancelExplanation}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>
              {copy.keepOrder}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={confirm}>
              {pending ? copy.cancellingOrder : copy.confirmCancel}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function OrderLinks({
  href,
  copy,
  orderId,
}: {
  href: string;
  copy: BillingCopy;
  orderId: string;
}) {
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(
        new URL(href, window.location.origin).href,
      );
      toast.success(copy.linkCopied);
    } catch {
      toast.error(copy.copyError);
    }
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      <span className="text-muted-foreground font-mono wrap-anywhere">
        {copy.orderIdLabel}: {orderId}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={copyLink}>
          <Copy data-icon="inline-start" />
          {copy.copyLink}
        </Button>
        <Link
          href={href}
          className="inline-flex items-center gap-1 underline underline-offset-4">
          <Link2 aria-hidden="true" className="size-3.5" />
          {copy.directLinkLabel}
        </Link>
      </div>
    </div>
  );
}

function Ledger({
  entries,
  copy,
  locale,
  onSelect,
  now,
}: {
  now: number | null;
  entries: Entry[];
  copy: BillingCopy;
  locale?: string;
  onSelect: (id: string) => void;
}) {
  const formatter = new Intl.RelativeTimeFormat(resolveBillingLocale(locale), {
    numeric: 'auto',
  });
  if (!entries.length)
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>{copy.noResults}</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  return (
    <ul className="divide-y border-y">
      {entries.map((entry) => {
        const badge = getEntryBadge(entry, copy);
        const amount =
          entry.kind === 'order' ? entry.summaryAmountIdr : entry.amountIdr;
        return (
          <li key={entry.id}>
            <Button
              type="button"
              aria-haspopup="dialog"
              variant="ghost"
              onClick={() => onSelect(entry.id)}
              className="h-auto w-full flex-wrap justify-between gap-3 rounded-none px-4 py-3.5 text-left font-normal whitespace-normal">
              <span className="flex min-w-0 flex-1 basis-36 flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <Badge variant={badge.variant}>{badge.label}</Badge>
                  <time
                    dateTime={entry.occurredAt}
                    title={
                      now === null
                        ? undefined
                        : formatLocalTimestamp(entry.occurredAt)
                    }
                    className="text-muted-foreground text-xs">
                    {now === null
                      ? entry.occurredAt.slice(0, 10)
                      : relativeTime(entry.occurredAt, now, formatter)}
                  </time>
                </span>
                <span className="truncate font-medium">
                  {entryTitle(entry, copy)}
                </span>
              </span>
              <span className="ml-auto flex items-center gap-2">
                <span className="flex flex-col items-end font-mono text-sm font-semibold tabular-nums">
                  {formatIdr(amount)}
                  {entry.kind === 'order' && entry.orderTotalIdr !== amount && (
                    <del className="text-muted-foreground text-xs font-normal">
                      <span className="sr-only">{copy.originalLabel}: </span>
                      {formatIdr(entry.orderTotalIdr)}
                    </del>
                  )}
                </span>
                <ChevronRight aria-hidden="true" />
              </span>
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

function OrderStoredItems({
  entry,
  copy,
}: {
  entry: ReconciledOrderEntry;
  copy: BillingCopy;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {entry.items.length > 0 && (
        <>
          {' '}
          <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
            {copy.storedItemsLabel}
          </p>
          <ul className="divide-y rounded-lg border text-xs">
            {entry.items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="wrap-anywhere">{item.labelSnapshot}</span>
                <span className="shrink-0 font-mono tabular-nums">
                  {formatIdr(item.unitPriceIdr)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="bg-muted/30 flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-xs font-medium">
        <span>{copy.orderTotalLabel}</span>
        <span className="font-mono tabular-nums">
          {formatIdr(entry.orderTotalIdr)}
        </span>
      </div>
    </div>
  );
}

export function OrderHistorySection({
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
  const now = useSyncExternalStore(
    subscribeMinutes,
    minuteSnapshot,
    () => null,
  );

  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const counts = { all: summary.entries.length, paid: 0, pending: 0, other: 0 };
  const filtered = summary.entries.filter((entry) => {
    const group = statusGroup(entry);
    counts[group]++;
    return (
      (filter === 'all' || filter === group) &&
      matchesQuery(entry, search, copy)
    );
  });
  const labels = {
    all: copy.filterAll,
    paid: copy.statusPaid,
    pending: copy.filterPending,
    other: copy.filterOther,
  };

  const linked = summary.entries.find(
    (e) => e.kind === 'order' && e.billingOrderId === selectedOrderId,
  );
  const [activeId, setActiveId] = useState<string | null>(linked?.id ?? null);
  const entry = summary.entries.find((e) => e.id === activeId);

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <h2 className="sr-only">{copy.historyHeading}</h2>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-stretch lg:justify-between">
        <div className="bg-card flex w-fit max-w-full flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border px-4 py-3.5 shadow-xs">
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
                className="hidden h-8 data-vertical:self-center sm:block"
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
              {copy.ownerOnlyBadge}
            </span>
          )}
        </div>

        <Alert
          role="note"
          className="bg-muted/20 flex w-auto flex-col justify-center gap-0.5 rounded-lg border border-dashed px-4 py-3 text-xs lg:items-end lg:text-right">
          <span className="text-muted-foreground">
            {copy.accountCreditsNote}
          </span>
          <Link
            href="/dashboard/account"
            className="text-foreground inline-flex items-center gap-1 font-medium underline underline-offset-4">
            {copy.accountCreditsLink}
            <ExternalLink className="size-3" />
          </Link>
        </Alert>
      </div>

      {selectedOrderId && !linked && (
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
            <EmptyDescription>{copy.historyEmptyDescription}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 px-4">
            <ToggleGroup
              aria-label={copy.filterStatus}
              className="flex flex-wrap gap-1.5"
              value={[filter]}
              deselectable={false}
              onValueChange={([value]) => setFilter(value)}>
              {Object.entries(labels).map(([key, label]) => (
                <Toggle
                  aria-label={label}
                  key={key}
                  value={key}
                  className="bg-secondary text-secondary-foreground data-pressed:bg-primary data-pressed:text-primary-foreground focus-visible:ring-ring inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium focus-visible:ring-2">
                  {label}
                  <span className="tabular-nums opacity-80">
                    {counts[key as keyof typeof counts]}
                  </span>
                </Toggle>
              ))}
            </ToggleGroup>
            <Input
              type="search"
              aria-label={copy.searchLabel}
              placeholder={copy.searchLabel}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="sm:w-64"
            />
          </div>

          <Ledger
            now={now}
            entries={filtered}
            locale={locale}
            copy={copy}
            onSelect={setActiveId}
          />
        </>
      )}
      {now !== null && (
        <TransactionSheet
          entry={entry}
          isOwner={isOwner}
          copy={copy}
          weddingId={weddingId}
          onClose={() => setActiveId(null)}
        />
      )}
    </div>
  );
}

function TransactionSheet({
  entry,
  isOwner,
  copy,
  weddingId,
  onClose,
}: {
  entry: Entry | undefined;
  isOwner: boolean;
  copy: BillingCopy;
  weddingId: string;
  onClose: () => void;
}) {
  const badge = entry && getEntryBadge(entry, copy);
  return (
    <Sheet
      open={Boolean(entry)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}>
      <SheetContent className="overflow-y-auto px-6 pb-6 wrap-anywhere data-[side=right]:w-full data-[side=right]:sm:max-w-xl data-[side=right]:md:max-w-2xl">
        {entry && badge && (
          <>
            <SheetHeader className="pr-8 pl-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={badge.variant}>{badge.label}</Badge>
                <time
                  className="text-muted-foreground text-xs"
                  dateTime={entry.occurredAt}>
                  {formatLocalTimestamp(entry.occurredAt)}
                </time>
              </div>
              <SheetTitle>{entryTitle(entry, copy)}</SheetTitle>
              <SheetDescription>
                {entry.kind === 'order'
                  ? copy.orderDescription
                  : copy.standaloneNote}
              </SheetDescription>
            </SheetHeader>
            {entry.kind === 'order' ? (
              <div className="flex flex-col gap-5">
                <OrderLinks
                  href={buildBillingOrderHref(weddingId, entry.billingOrderId)}
                  orderId={entry.billingOrderId}
                  copy={copy}
                />
                <OrderStoredItems entry={entry} copy={copy} />
                <OrderTransferDetails entry={entry} copy={copy} />
                <Separator />
                <OrderReceiptsBlock
                  entry={entry}
                  copy={copy}
                  isOwner={isOwner}
                />
                <OrderCancelAction
                  entry={entry}
                  weddingId={weddingId}
                  isOwner={isOwner}
                  copy={copy}
                  onCancelled={onClose}
                />
              </div>
            ) : (
              <ReceiptList receipts={[entry]} copy={copy} />
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
