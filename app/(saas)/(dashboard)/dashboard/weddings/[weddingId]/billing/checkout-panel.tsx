'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { cn } from 'cn';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';
import { PaymentInstructionsCard } from '@/components/billing/payment-instructions-card';
import type { calculateWeddingCheckout } from '@/lib/billing/checkout';
import {
  getCheckoutCopy,
  type CheckoutCopy,
} from '@/lib/billing/checkout-copy';
import { formatIdr } from '@/lib/billing/idr';
import { MANUAL_PAYMENT_INSTRUCTIONS } from '@/lib/billing/payment-instructions';
import { buildBillingOrderHref } from '@/lib/billing/transaction-history';
import { submitWeddingOrderAction } from '@/lib/billing/wedding-actions';
import type { BillingOrderView } from '@/lib/billing/wedding-data';

type CheckoutSummary = ReturnType<typeof calculateWeddingCheckout>;

type PendingOrderSummary = {
  id: string;
  totalIdr: number;
};

function LiveWeddingNotice({ copy }: { copy: CheckoutCopy }) {
  return (
    <Alert>
      <AlertTitle>{copy.liveWeddingTitle}</AlertTitle>
      <AlertDescription>{copy.liveWeddingDescription}</AlertDescription>
    </Alert>
  );
}

function CollapsedPaidItems({
  items,
  totalPaidIdr,
  copy,
}: {
  items: CheckoutSummary['paidItems'];
  totalPaidIdr: number;
  copy: CheckoutCopy;
}) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-muted-foreground hover:text-foreground w-full justify-between rounded-xl px-3.5 text-xs font-medium"
          />
        }>
        <span>
          {copy.paidItemsTrigger(items.length, formatIdr(totalPaidIdr))}
        </span>
        <ChevronDown
          data-icon="inline-end"
          aria-hidden="true"
          className={cn(
            'transition-transform motion-reduce:transition-none',
            open && 'rotate-180',
          )}
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-2">
        <ul className="bg-muted/30 flex flex-col gap-1.5 rounded-xl border px-3.5 py-3 text-sm">
          {items.map((item) => (
            <li
              key={`${item.itemType}-${item.catalogCode ?? item.designId ?? item.label}`}
              className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <span className="wrap-anywhere">{item.label}</span>
                <Badge variant="secondary">{copy.paidBadge}</Badge>
              </div>
              <span className="shrink-0 font-mono tabular-nums">
                {formatIdr(item.unitPriceIdr)}
              </span>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

function UnpaidItemsList({
  items,
  copy,
}: {
  items: CheckoutSummary['unpaidItems'];
  copy: CheckoutCopy;
}) {
  if (!items.length) return null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
          {copy.unpaidItemsLabel}
        </p>
        <Badge variant="outline">{copy.unpaidBadge}</Badge>
      </div>
      <ul className="flex flex-col gap-2 text-sm">
        {items.map((item) => (
          <li
            key={`${item.itemType}-${item.catalogCode ?? item.designId ?? item.label}`}
            className="flex items-center justify-between gap-3">
            <span className="wrap-anywhere">{item.label}</span>
            <span className="shrink-0 font-mono tabular-nums">
              {formatIdr(item.unitPriceIdr)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AwaitingVerificationCard({
  weddingId,
  showLiveNotice,
  pendingOrder,
  fallbackPendingIdr,
  checkout,
  copy,
}: {
  weddingId: string;
  showLiveNotice: boolean;
  pendingOrder: PendingOrderSummary | null;
  fallbackPendingIdr: number;
  checkout: CheckoutSummary;
  copy: CheckoutCopy;
}) {
  const storedAmountIdr = pendingOrder?.totalIdr ?? fallbackPendingIdr;
  const orderHref = pendingOrder
    ? buildBillingOrderHref(weddingId, pendingOrder.id)
    : `/dashboard/weddings/${weddingId}/billing?tab=history`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 className="font-heading flex items-center gap-2 text-xl">
            <Clock aria-hidden="true" className="size-5 shrink-0" />
            {copy.awaitingTitle}
          </h2>
        </CardTitle>
        <CardDescription>{copy.awaitingDescription}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {showLiveNotice && <LiveWeddingNotice copy={copy} />}
        <dl className="bg-muted/40 grid gap-3 rounded-xl border p-4 text-sm sm:grid-cols-2">
          <div className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground text-xs">
              {copy.submittedAmountLabel}
            </dt>
            <dd className="font-mono text-lg font-semibold tabular-nums">
              {formatIdr(storedAmountIdr)}
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-muted-foreground text-xs">
              {copy.statusLabel}
            </dt>
            <dd>
              <Badge variant="secondary">{copy.pendingStatusBadge}</Badge>
            </dd>
          </div>
        </dl>
        <CollapsedPaidItems
          items={checkout.paidItems}
          totalPaidIdr={checkout.totalPaidIdr}
          copy={copy}
        />
      </CardContent>
      <CardFooter className="flex flex-wrap items-center gap-3">
        <Link
          href={orderHref}
          className={buttonVariants({ variant: 'default' })}>
          {copy.viewOrderInHistory}
          <ArrowRight data-icon="inline-end" aria-hidden="true" />
        </Link>
        <a
          href={MANUAL_PAYMENT_INSTRUCTIONS.whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: 'outline' })}>
          {copy.whatsappHelp}
          <ExternalLink data-icon="inline-end" aria-hidden="true" />
          <span className="sr-only"> ({copy.whatsappOpensNewTab})</span>
        </a>
      </CardFooter>
    </Card>
  );
}

function CheckoutConfirmationForm({
  weddingId,
  orderKind,
  dueNowIdr,
  isOwner,
  copy,
  onSubmitted,
}: {
  weddingId: string;
  orderKind: CheckoutSummary['orderKind'];
  dueNowIdr: number;
  isOwner: boolean;
  copy: CheckoutCopy;
  onSubmitted: (order: PendingOrderSummary) => void;
}) {
  const [transferReference, setTransferReference] = useState('');
  const [coupleNote, setCoupleNote] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const fieldDisabled = !isOwner || pending;
  const fieldDataDisabled = isOwner ? undefined : true;

  async function submitOrder() {
    setSubmitError(null);
    try {
      const res = await submitWeddingOrderAction({
        weddingId,
        orderKind,
        transferReference,
        coupleNote,
      });
      if (res.error) {
        setSubmitError(res.error);
        toast.error(res.error);
        return;
      }
      const submittedAmount = res.totalIdr ?? dueNowIdr;
      setTransferReference('');
      setCoupleNote('');
      toast.success(copy.submitSuccess(formatIdr(submittedAmount)));
      if (res.orderId) {
        onSubmitted({ id: res.orderId, totalIdr: submittedAmount });
      }
    } catch {
      setSubmitError(copy.submitUnexpectedError);
      toast.error(copy.submitUnexpectedError);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isOwner && !pending) startTransition(submitOrder);
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-4">
      {submitError && (
        <Alert variant="destructive">
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      )}
      <FieldGroup>
        <Field data-disabled={fieldDataDisabled}>
          <FieldLabel htmlFor="wedding-transfer-ref">
            {copy.referenceLabel}
          </FieldLabel>
          <Input
            id="wedding-transfer-ref"
            name="transferReference"
            placeholder={copy.referencePlaceholder}
            value={transferReference}
            onChange={(e) => setTransferReference(e.target.value)}
            disabled={fieldDisabled}
            maxLength={120}
          />
        </Field>
        <Field data-disabled={fieldDataDisabled}>
          <FieldLabel htmlFor="wedding-couple-note">
            {copy.noteLabel}
          </FieldLabel>
          <Textarea
            id="wedding-couple-note"
            name="coupleNote"
            placeholder={copy.notePlaceholder}
            value={coupleNote}
            onChange={(e) => setCoupleNote(e.target.value)}
            disabled={fieldDisabled}
            maxLength={500}
          />
        </Field>
      </FieldGroup>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            className="h-auto max-w-full py-2.5 text-center whitespace-normal"
            disabled={!isOwner || pending}>
            {pending ? copy.submittingPayment : copy.confirmPayment}
          </Button>
          <a
            href={MANUAL_PAYMENT_INSTRUCTIONS.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: 'outline' })}>
            {copy.whatsappHelp}
            <ExternalLink data-icon="inline-end" aria-hidden="true" />
            <span className="sr-only"> ({copy.whatsappOpensNewTab})</span>
          </a>
          {!isOwner && (
            <span className="text-muted-foreground text-sm">
              {copy.ownerOnly}
            </span>
          )}
        </div>
        <p className="text-muted-foreground text-xs">
          {copy.verificationExplanation}
        </p>
      </div>
    </form>
  );
}

function CheckoutStatusBody({
  checkout,
  copy,
}: {
  checkout: CheckoutSummary;
  copy: CheckoutCopy;
}) {
  if (checkout.missingCatalogCodes.length > 0) {
    return (
      <>
        <Alert variant="destructive">
          <AlertTitle>{copy.pricingUnavailableTitle}</AlertTitle>
          <AlertDescription>
            {copy.pricingUnavailableDescription(
              checkout.missingCatalogCodes.join(', '),
            )}
          </AlertDescription>
        </Alert>
        <UnpaidItemsList items={checkout.unpaidItems} copy={copy} />
      </>
    );
  }

  if (!checkout.unpaidItems.length) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CheckCircle2 aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>{copy.noBalanceTitle}</EmptyTitle>
          <EmptyDescription>{copy.noBalanceDescription}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <>
      <UnpaidItemsList items={checkout.unpaidItems} copy={copy} />
      {checkout.dueNowIdr === 0 && (
        <p className="text-muted-foreground text-xs">{copy.zeroPriceNote}</p>
      )}
    </>
  );
}

function ActiveCheckoutCard({
  weddingId,
  checkout,
  showLiveNotice,
  isOwner,
  copy,
  onSubmitted,
}: {
  weddingId: string;
  checkout: CheckoutSummary;
  showLiveNotice: boolean;
  isOwner: boolean;
  copy: CheckoutCopy;
  onSubmitted: (order: PendingOrderSummary) => void;
}) {
  const hasMissingPricing = checkout.missingCatalogCodes.length > 0;
  const canConfirm = !hasMissingPricing && checkout.unpaidItems.length > 0;
  const heading =
    checkout.orderKind === 'delta_upgrade'
      ? copy.upgradeHeading
      : copy.initialPurchaseHeading;

  return (
    <Card>
      <CardHeader>
        <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
          {heading}
        </p>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle>
            <h2 className="font-heading text-xl">{copy.amountDueLabel}</h2>
          </CardTitle>
          <span className="font-mono text-2xl font-semibold tabular-nums">
            {hasMissingPricing
              ? copy.pricingUnavailableAmount
              : formatIdr(checkout.dueNowIdr)}
          </span>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {showLiveNotice && <LiveWeddingNotice copy={copy} />}
        <CheckoutStatusBody checkout={checkout} copy={copy} />
        <CollapsedPaidItems
          items={checkout.paidItems}
          totalPaidIdr={checkout.totalPaidIdr}
          copy={copy}
        />
      </CardContent>

      {canConfirm && (
        <>
          <Separator />
          <CardFooter className="pt-4">
            <CheckoutConfirmationForm
              weddingId={weddingId}
              orderKind={checkout.orderKind}
              dueNowIdr={checkout.dueNowIdr}
              isOwner={isOwner}
              copy={copy}
              onSubmitted={onSubmitted}
            />
          </CardFooter>
        </>
      )}
    </Card>
  );
}

export function CheckoutPanel({
  weddingId,
  weddingStatus,
  checkout,
  hasPendingOrder,
  pendingOrder = null,
  isOwner,
  locale,
}: {
  weddingId: string;
  weddingStatus: string;
  checkout: CheckoutSummary;
  hasPendingOrder: boolean;
  pendingOrder?: BillingOrderView | null;
  isOwner: boolean;
  locale?: string;
}) {
  const copy = getCheckoutCopy(locale);
  const [submittedOrder, setSubmittedOrder] =
    useState<PendingOrderSummary | null>(null);

  const showLiveNotice =
    checkout.orderKind === 'delta_upgrade' && weddingStatus === 'published';
  const activePendingOrder: PendingOrderSummary | null = pendingOrder
    ? { id: pendingOrder.id, totalIdr: pendingOrder.totalIdr }
    : submittedOrder;

  if (hasPendingOrder || activePendingOrder) {
    return (
      <AwaitingVerificationCard
        weddingId={weddingId}
        showLiveNotice={showLiveNotice}
        pendingOrder={activePendingOrder}
        fallbackPendingIdr={checkout.pendingIdr}
        checkout={checkout}
        copy={copy}
      />
    );
  }

  const showTransferInstructions =
    checkout.missingCatalogCodes.length === 0 &&
    checkout.unpaidItems.length > 0 &&
    checkout.dueNowIdr > 0;

  return (
    <div
      className={cn(
        'grid gap-6',
        showTransferInstructions && 'lg:grid-cols-2',
      )}>
      <ActiveCheckoutCard
        weddingId={weddingId}
        checkout={checkout}
        showLiveNotice={showLiveNotice}
        isOwner={isOwner}
        copy={copy}
        onSubmitted={setSubmittedOrder}
      />
      {showTransferInstructions && (
        <PaymentInstructionsCard locale={locale} showWhatsApp={false} />
      )}
    </div>
  );
}
