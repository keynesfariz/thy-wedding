'use client';

import { useState, useTransition } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';
import { PaymentInstructionsCard } from '@/components/billing/payment-instructions-card';
import type { calculateWeddingCheckout } from '@/lib/billing/checkout';
import { formatIdr } from '@/lib/billing/idr';
import { submitWeddingOrderAction } from '@/lib/billing/wedding-actions';

type CheckoutSummary = ReturnType<typeof calculateWeddingCheckout>;

function LineItemList({
  title,
  items,
  badgeLabel,
  badgeVariant,
}: {
  title: string;
  items: CheckoutSummary['unpaidItems'];
  badgeLabel: string;
  badgeVariant: 'default' | 'secondary' | 'outline';
}) {
  if (!items.length) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
          {title}
        </p>
        <Badge variant={badgeVariant}>{badgeLabel}</Badge>
      </div>
      <ul className="flex flex-col gap-1.5 text-sm">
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

function CheckoutTotals({ checkout }: { checkout: CheckoutSummary }) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      {checkout.totalPaidIdr > 0 && (
        <div className="text-muted-foreground flex justify-between">
          <span>Total paid</span>
          <span className="font-mono tabular-nums">
            {formatIdr(checkout.totalPaidIdr)}
          </span>
        </div>
      )}
      {checkout.pendingIdr > 0 && (
        <div className="text-muted-foreground flex justify-between">
          <span>Awaiting verification</span>
          <span className="font-mono tabular-nums">
            {formatIdr(checkout.pendingIdr)}
          </span>
        </div>
      )}
      <div className="flex justify-between text-base font-semibold">
        <span>Total due now</span>
        <span className="font-mono tabular-nums">
          {formatIdr(checkout.dueNowIdr)}
        </span>
      </div>
    </div>
  );
}

function CheckoutConfirmationForm({
  weddingId,
  orderKind,
  dueNowIdr,
  canSubmit,
  inputsDisabled,
  isOwner,
}: {
  weddingId: string;
  orderKind: CheckoutSummary['orderKind'];
  dueNowIdr: number;
  canSubmit: boolean;
  inputsDisabled: boolean;
  isOwner: boolean;
}) {
  const [transferReference, setTransferReference] = useState('');
  const [coupleNote, setCoupleNote] = useState('');
  const [pending, startTransition] = useTransition();

  const fieldDisabled = inputsDisabled || pending;
  const fieldDataDisabled = isOwner ? undefined : true;

  async function submitOrder() {
    const res = await submitWeddingOrderAction({
      weddingId,
      orderKind,
      transferReference,
      coupleNote,
    });
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setTransferReference('');
    setCoupleNote('');
    toast.success(
      `Order submitted for verification (${formatIdr(res.totalIdr ?? dueNowIdr)}).`,
    );
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSubmit && !pending) startTransition(submitOrder);
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-4">
      <FieldGroup>
        <Field data-disabled={fieldDataDisabled}>
          <FieldLabel htmlFor="wedding-transfer-ref">
            Transfer Reference
          </FieldLabel>
          <Input
            id="wedding-transfer-ref"
            name="transferReference"
            placeholder="e.g. BCA-20261221-8891"
            value={transferReference}
            onChange={(e) => setTransferReference(e.target.value)}
            disabled={fieldDisabled}
            maxLength={120}
          />
          <FieldDescription>
            Optional bank transfer or QRIS receipt reference to speed up
            verification.
          </FieldDescription>
        </Field>
        <Field data-disabled={fieldDataDisabled}>
          <FieldLabel htmlFor="wedding-couple-note">
            Note for Admin (optional)
          </FieldLabel>
          <Textarea
            id="wedding-couple-note"
            name="coupleNote"
            placeholder="Sender name or transfer time"
            value={coupleNote}
            onChange={(e) => setCoupleNote(e.target.value)}
            disabled={fieldDisabled}
            maxLength={500}
          />
        </Field>
      </FieldGroup>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          className="h-auto max-w-full py-2.5 text-center whitespace-normal"
          disabled={!canSubmit || pending}>
          {pending
            ? 'Submitting...'
            : `Submit Payment Confirmation (${formatIdr(dueNowIdr)})`}
        </Button>
        {!isOwner && (
          <span className="text-muted-foreground text-sm">Owner only</span>
        )}
      </div>
    </form>
  );
}

function CheckoutAlerts({
  showDeltaLive,
  hasPendingOrder,
}: {
  showDeltaLive: boolean;
  hasPendingOrder: boolean;
}) {
  return (
    <>
      {showDeltaLive && (
        <Alert>
          <AlertTitle>Your wedding stays live</AlertTitle>
          <AlertDescription>
            Your live invitation remains online while newly added unpaid
            features or upgrades stay hidden until verified.
          </AlertDescription>
        </Alert>
      )}
      {hasPendingOrder && (
        <Alert>
          <AlertTitle>Order pending verification</AlertTitle>
          <AlertDescription>
            You already have an order awaiting verification. Wait for admin
            approval or cancel the pending order below to make changes.
          </AlertDescription>
        </Alert>
      )}
    </>
  );
}

export function CheckoutPanel({
  weddingId,
  weddingStatus,
  checkout,
  hasPendingOrder,
  isOwner,
}: {
  weddingId: string;
  weddingStatus: string;
  checkout: CheckoutSummary;
  hasPendingOrder: boolean;
  isOwner: boolean;
}) {
  const isDelta = checkout.orderKind === 'delta_upgrade';
  const canSubmit =
    isOwner &&
    !hasPendingOrder &&
    checkout.unpaidItems.length > 0 &&
    checkout.missingCatalogCodes.length === 0;
  const heading = isDelta
    ? 'Post-Payment Delta Checkout'
    : 'Initial Publish Checkout';
  const subtitle = isDelta
    ? 'Pay only for newly enabled features or design upgrades.'
    : 'One-time integer-IDR total to unlock publishing.';

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="font-heading text-xl">{heading}</h2>
          </CardTitle>
          <CardDescription>{subtitle}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <CheckoutAlerts
            showDeltaLive={isDelta && weddingStatus === 'published'}
            hasPendingOrder={hasPendingOrder}
          />
          <LineItemList
            title="Already paid"
            items={checkout.paidItems}
            badgeLabel="Paid"
            badgeVariant="default"
          />
          <LineItemList
            title="Pending verification"
            items={checkout.pendingItems}
            badgeLabel="Pending Verification"
            badgeVariant="secondary"
          />
          <LineItemList
            title="Due now"
            items={checkout.unpaidItems}
            badgeLabel="Unpaid"
            badgeVariant="outline"
          />
          {!checkout.unpaidItems.length && (
            <p className="text-muted-foreground text-sm">
              No unpaid items due right now.
            </p>
          )}
          <Separator />
          <CheckoutTotals checkout={checkout} />
        </CardContent>
        <CardFooter>
          <CheckoutConfirmationForm
            weddingId={weddingId}
            orderKind={checkout.orderKind}
            dueNowIdr={checkout.dueNowIdr}
            canSubmit={canSubmit}
            inputsDisabled={!isOwner || hasPendingOrder}
            isOwner={isOwner}
          />
        </CardFooter>
      </Card>
      <PaymentInstructionsCard />
    </div>
  );
}
