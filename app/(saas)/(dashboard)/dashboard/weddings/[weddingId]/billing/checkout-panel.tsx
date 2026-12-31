'use client';

import { useState, useTransition } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  ReceiptText,
  Send,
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
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';
import {
  WhatsAppHelp,
  PaymentInstructionsCard,
} from '@/components/billing/payment-instructions-card';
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
            className="text-muted-foreground hover:text-foreground h-auto w-full justify-between rounded-xl px-3.5 py-2 text-xs font-medium whitespace-normal"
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

function VerificationSupport({ copy }: { copy: CheckoutCopy }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h3>{copy.verificationSupport}</h3>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-muted-foreground text-xs/relaxed">
          {copy.verificationExplanation}
        </p>
        <dl className="flex flex-col gap-2 border-t pt-3 text-xs">
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-muted-foreground">{copy.bankLabel}</dt>
            <dd>{MANUAL_PAYMENT_INSTRUCTIONS.bankName}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-muted-foreground">{copy.accountNumberLabel}</dt>
            <dd className="font-mono tabular-nums">
              {MANUAL_PAYMENT_INSTRUCTIONS.accountNumber}
            </dd>
          </div>
        </dl>
      </CardContent>
      <CardFooter className="border-t">
        <WhatsAppHelp copy={copy} />
      </CardFooter>
    </Card>
  );
}

function AwaitingVerificationCard({
  weddingId,
  showLiveNotice,
  pendingOrder,
  checkout,
  copy,
}: {
  weddingId: string;
  showLiveNotice: boolean;
  pendingOrder: PendingOrderSummary | null;
  checkout: CheckoutSummary;
  copy: CheckoutCopy;
}) {
  const storedAmountIdr = pendingOrder?.totalIdr ?? checkout.pendingIdr;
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
        <a href={orderHref} className={buttonVariants({ variant: 'default' })}>
          {copy.viewOrderInHistory}
          <ArrowRight data-icon="inline-end" aria-hidden="true" />
        </a>
      </CardFooter>
    </Card>
  );
}

function CheckoutConfirmationSheet({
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
    <Sheet
      onOpenChange={(open, details) => {
        if (!open && pending) details.cancel();
      }}>
      <SheetTrigger
        disabled={!isOwner}
        render={<Button type="button" disabled={!isOwner} />}>
        <ReceiptText data-icon="inline-start" aria-hidden="true" />
        {copy.confirmPayment}
      </SheetTrigger>
      <SheetContent
        side="right"
        className="data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <SheetHeader className="border-b py-4 pr-14">
          <SheetTitle>{copy.confirmPayment}</SheetTitle>
          <SheetDescription>
            {copy.amountDueLabel}{' '}
            <strong className="font-mono tabular-nums">
              {formatIdr(dueNowIdr)}
            </strong>
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
            {submitError && (
              <Alert variant="destructive">
                <AlertDescription>{submitError}</AlertDescription>
              </Alert>
            )}
            <FieldGroup>
              <Field data-disabled={pending || undefined}>
                <FieldLabel htmlFor="wedding-transfer-ref">
                  {copy.referenceLabel}
                </FieldLabel>
                <Input
                  id="wedding-transfer-ref"
                  name="transferReference"
                  placeholder={copy.referencePlaceholder}
                  value={transferReference}
                  onChange={(e) => setTransferReference(e.target.value)}
                  disabled={pending}
                  maxLength={120}
                />
              </Field>
              <Field data-disabled={pending || undefined}>
                <FieldLabel htmlFor="wedding-couple-note">
                  {copy.noteLabel}
                </FieldLabel>
                <Textarea
                  id="wedding-couple-note"
                  name="coupleNote"
                  placeholder={copy.notePlaceholder}
                  value={coupleNote}
                  onChange={(e) => setCoupleNote(e.target.value)}
                  disabled={pending}
                  maxLength={500}
                />
              </Field>
            </FieldGroup>
            <p className="text-muted-foreground text-xs">
              {copy.verificationExplanation}
            </p>
          </div>
          <SheetFooter className="flex-row justify-end gap-2 border-t px-6 py-4">
            <SheetClose
              render={
                <Button type="button" variant="outline" disabled={pending} />
              }>
              {copy.cancel}
            </SheetClose>
            <Button type="submit" disabled={pending}>
              <Send data-icon="inline-start" aria-hidden="true" />
              {pending ? copy.submittingPayment : copy.submit}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function InvoiceItems({
  pricingAvailable,
  checkout,
  copy,
}: {
  checkout: CheckoutSummary;
  pricingAvailable: boolean;
  copy: CheckoutCopy;
}) {
  return (
    <>
      {!pricingAvailable && (
        <Alert variant="destructive">
          <AlertTitle>{copy.pricingUnavailableTitle}</AlertTitle>
          <AlertDescription>
            {copy.pricingUnavailableDescription(
              checkout.missingCatalogCodes.join(', '),
            )}
          </AlertDescription>
        </Alert>
      )}
      <ul aria-label={copy.unpaidItemsLabel} className="divide-y border-y">
        {checkout.unpaidItems.map((item) => (
          <li
            key={item.designId ?? item.catalogCode}
            className="flex items-center justify-between gap-3 py-3">
            <span className="wrap-anywhere">{item.label}</span>
            <span className="shrink-0 font-mono tabular-nums">
              {formatIdr(item.unitPriceIdr)}
            </span>
          </li>
        ))}
        <li className="flex flex-wrap items-baseline justify-between gap-3 py-3.5">
          <span className="font-heading text-base font-medium">
            {copy.amountDueLabel}
          </span>
          <span className="font-mono text-xl font-semibold tabular-nums">
            {!pricingAvailable
              ? copy.pricingUnavailableAmount
              : formatIdr(checkout.dueNowIdr)}
          </span>
        </li>
      </ul>
      {pricingAvailable && checkout.dueNowIdr === 0 && (
        <p className="text-muted-foreground text-xs">{copy.zeroPriceNote}</p>
      )}
    </>
  );
}

function ActiveCheckoutCard({
  pricingAvailable,
  weddingId,
  checkout,
  showLiveNotice,
  isOwner,
  copy,
  onSubmitted,
}: {
  pricingAvailable: boolean;
  weddingId: string;
  checkout: CheckoutSummary;
  showLiveNotice: boolean;
  isOwner: boolean;
  copy: CheckoutCopy;
  onSubmitted: (order: PendingOrderSummary) => void;
}) {
  const canConfirm = pricingAvailable && checkout.unpaidItems.length > 0;
  const heading =
    checkout.orderKind === 'delta_upgrade'
      ? copy.upgradeHeading
      : copy.initialPurchaseHeading;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>
          <h2>{heading}</h2>
        </CardTitle>
        <Badge variant="outline">{copy.unpaidBadge}</Badge>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {showLiveNotice && <LiveWeddingNotice copy={copy} />}
        <InvoiceItems
          pricingAvailable={pricingAvailable}
          checkout={checkout}
          copy={copy}
        />
        <CollapsedPaidItems
          items={checkout.paidItems}
          totalPaidIdr={checkout.totalPaidIdr}
          copy={copy}
        />
      </CardContent>

      {canConfirm && (
        <CardFooter className="flex-wrap justify-between gap-3 border-t">
          <p className="text-muted-foreground text-xs">
            {isOwner ? copy.verificationExplanation : copy.ownerOnly}
          </p>
          <CheckoutConfirmationSheet
            weddingId={weddingId}
            orderKind={checkout.orderKind}
            dueNowIdr={checkout.dueNowIdr}
            isOwner={isOwner}
            copy={copy}
            onSubmitted={onSubmitted}
          />
        </CardFooter>
      )}
    </Card>
  );
}

function CheckoutLayout({
  children,
  rail,
}: {
  children: React.ReactNode;
  rail: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <div className="min-w-0 flex-1">{children}</div>
      {rail && (
        <aside className="w-full shrink-0 lg:sticky lg:top-6 lg:w-80">
          {rail}
        </aside>
      )}
    </div>
  );
}

function AllPaidCheckout({
  weddingId,
  checkout,
  copy,
}: {
  weddingId: string;
  checkout: CheckoutSummary;
  copy: CheckoutCopy;
}) {
  const summary = [
    [copy.totalPaid, formatIdr(checkout.totalPaidIdr)],
    [copy.paidItems, checkout.paidItems.length],
    [copy.balanceDue, formatIdr(checkout.dueNowIdr)],
  ] as const;
  return (
    <CheckoutLayout
      rail={
        <Card>
          <CardHeader>
            <CardTitle>
              <h3>{copy.billingSummary}</h3>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-3">
              {summary.map(([label, value]) => (
                <div
                  key={label}
                  className="flex flex-wrap items-baseline justify-between gap-2">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-mono font-medium tabular-nums">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>
          <CardFooter className="flex-col gap-3 border-t">
            <a
              href={`/dashboard/weddings/${weddingId}/billing?tab=history`}
              className={cn(buttonVariants({ variant: 'outline' }), 'w-full')}>
              {copy.orderHistory}
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </a>
            <WhatsAppHelp copy={copy} />
          </CardFooter>
        </Card>
      }>
      <Card>
        <CardContent className="flex flex-col gap-4">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CheckCircle2 aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>{copy.noBalanceTitle}</EmptyTitle>
              <EmptyDescription>{copy.noBalanceDescription}</EmptyDescription>
            </EmptyHeader>
          </Empty>
          <CollapsedPaidItems
            items={checkout.paidItems}
            totalPaidIdr={checkout.totalPaidIdr}
            copy={copy}
          />
        </CardContent>
      </Card>
    </CheckoutLayout>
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
  const activePendingOrder = pendingOrder ?? submittedOrder;

  if (hasPendingOrder || activePendingOrder) {
    return (
      <CheckoutLayout rail={<VerificationSupport copy={copy} />}>
        <AwaitingVerificationCard
          weddingId={weddingId}
          showLiveNotice={showLiveNotice}
          pendingOrder={activePendingOrder}
          checkout={checkout}
          copy={copy}
        />
      </CheckoutLayout>
    );
  }

  const pricingAvailable = checkout.missingCatalogCodes.length === 0;
  if (pricingAvailable && !checkout.unpaidItems.length) {
    return (
      <AllPaidCheckout weddingId={weddingId} checkout={checkout} copy={copy} />
    );
  }
  return (
    <CheckoutLayout
      rail={
        pricingAvailable &&
        checkout.dueNowIdr > 0 && <PaymentInstructionsCard locale={locale} />
      }>
      <ActiveCheckoutCard
        pricingAvailable={pricingAvailable}
        weddingId={weddingId}
        checkout={checkout}
        showLiveNotice={showLiveNotice}
        isOwner={isOwner}
        copy={copy}
        onSubmitted={setSubmittedOrder}
      />
    </CheckoutLayout>
  );
}
