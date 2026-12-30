'use client';

/**
 * PROTOTYPE — THROWAWAY CODE (Issue #168: Billing & Features > Checkout Redesign)
 *
 * Three radically different variants of the Billing > Checkout tab, switchable
 * via `?variant=A|B|C` (or left/right arrow keys) on `/dashboard/weddings/[weddingId]/billing`.
 *
 * - Variant A: Guided 2-Step Checkout (single-column linear flow: Transfer → Confirm)
 * - Variant B: Split Ledger + Sticky Payment Rail (flat invoice/form + sticky instructions card)
 * - Variant C: Invoice-First + Confirmation Sheet (clean statement + right-side confirmation drawer)
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  QrCode,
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
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';
import type { calculateWeddingCheckout } from '@/lib/billing/checkout';
import {
  getCheckoutCopy,
  type CheckoutCopy,
} from '@/lib/billing/checkout-copy';
import { formatIdr } from '@/lib/billing/idr';
import { MANUAL_PAYMENT_INSTRUCTIONS } from '@/lib/billing/payment-instructions';
import { buildBillingOrderHref } from '@/lib/billing/transaction-history';
import type { BillingOrderView } from '@/lib/billing/wedding-data';

type CheckoutSummary = ReturnType<typeof calculateWeddingCheckout>;
type VariantKey = 'A' | 'B' | 'C';
type DemoMode = 'live' | 'unpaid' | 'pending' | 'paid';
type PaymentMethod = 'bank_transfer' | 'qris';

const VARIANTS: { key: VariantKey; name: string }[] = [
  { key: 'A', name: 'Guided 2-Step' },
  { key: 'B', name: 'Split Ledger + Rail' },
  { key: 'C', name: 'Invoice + Sheet' },
];

const DEMO_UNPAID_CHECKOUT: CheckoutSummary = {
  orderKind: 'delta_upgrade',
  dueNowIdr: 149000,
  totalPaidIdr: 199000,
  pendingIdr: 0,
  pendingItems: [],
  missingCatalogCodes: [],
  unpaidItems: [
    {
      itemType: 'feature',
      status: 'unpaid',
      catalogCode: 'photo_gallery',
      label: 'Photo Gallery',
      unitPriceIdr: 79000,
    },
    {
      itemType: 'feature',
      status: 'unpaid',
      catalogCode: 'love_story',
      label: 'Love Story Timeline',
      unitPriceIdr: 70000,
    },
  ],
  paidItems: [
    {
      itemType: 'base_wedding',
      status: 'paid',
      catalogCode: 'base_wedding',
      label: 'Base Wedding Invitation',
      unitPriceIdr: 199000,
    },
  ],
};

const DEMO_PAID_CHECKOUT: CheckoutSummary = {
  ...DEMO_UNPAID_CHECKOUT,
  dueNowIdr: 0,
  totalPaidIdr: 348000,
  unpaidItems: [],
  paidItems: [
    ...DEMO_UNPAID_CHECKOUT.paidItems,
    ...DEMO_UNPAID_CHECKOUT.unpaidItems,
  ],
};

type VariantProps = {
  weddingId: string;
  checkout: CheckoutSummary;
  showLiveNotice: boolean;
  isOwner: boolean;
  copy: CheckoutCopy;
  onMockSubmit: (ref: string, note: string) => void;
};

function useCopyText() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  async function copyText(key: string, value: string, successLabel: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success(successLabel);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      toast.error('Unable to copy automatically');
    }
  }

  return { copiedKey, copyText };
}

function PaidItemsDisclosure({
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
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-foreground -ml-2 h-8 px-2 text-xs font-medium"
          />
        }>
        <span>
          {copy.paidItemsTrigger(items.length, formatIdr(totalPaidIdr))}
        </span>
        <ChevronDown
          data-icon="inline-end"
          aria-hidden="true"
          className={cn(
            'size-3.5 transition-transform motion-reduce:transition-none',
            open && 'rotate-180',
          )}
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-2">
        <ul className="divide-y border-y text-sm">
          {items.map((item) => (
            <li
              key={`${item.itemType}-${item.catalogCode ?? item.designId ?? item.label}`}
              className="flex items-center justify-between gap-3 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <span className="text-muted-foreground wrap-anywhere">
                  {item.label}
                </span>
                <Badge variant="secondary" className="text-xs">
                  {copy.paidBadge}
                </Badge>
              </div>
              <span className="text-muted-foreground shrink-0 font-mono tabular-nums">
                {formatIdr(item.unitPriceIdr)}
              </span>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

function AwaitingVerificationView({
  weddingId,
  showLiveNotice,
  pendingTotalIdr,
  pendingOrderId,
  checkout,
  copy,
}: {
  weddingId: string;
  showLiveNotice: boolean;
  pendingTotalIdr: number;
  pendingOrderId: string | null;
  checkout: CheckoutSummary;
  copy: CheckoutCopy;
}) {
  const orderHref = pendingOrderId
    ? buildBillingOrderHref(weddingId, pendingOrderId)
    : `/dashboard/weddings/${weddingId}/billing?tab=history`;

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {showLiveNotice && (
          <Alert>
            <AlertTitle>{copy.liveWeddingTitle}</AlertTitle>
            <AlertDescription>{copy.liveWeddingDescription}</AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg">
                <Clock className="text-primary size-4" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-1">
                <CardTitle className="font-heading text-lg">
                  {copy.awaitingTitle}
                </CardTitle>
                <p className="text-muted-foreground text-sm">
                  {copy.awaitingDescription}
                </p>
              </div>
            </div>
            <Badge variant="secondary">{copy.pendingStatusBadge}</Badge>
          </CardHeader>

          <CardContent className="flex flex-col gap-4">
            <dl className="grid gap-4 border-y py-4 text-sm sm:grid-cols-2">
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted-foreground text-xs">
                  {copy.submittedAmountLabel}
                </dt>
                <dd className="font-mono text-xl font-semibold tabular-nums">
                  {formatIdr(pendingTotalIdr)}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted-foreground text-xs">
                  {copy.statusLabel}
                </dt>
                <dd className="font-medium">{copy.pendingStatusBadge}</dd>
              </div>
            </dl>

            <PaidItemsDisclosure
              items={checkout.paidItems}
              totalPaidIdr={checkout.totalPaidIdr}
              copy={copy}
            />
          </CardContent>

          <CardFooter className="border-t pt-4">
            <Link
              href={orderHref}
              className={buttonVariants({ variant: 'default' })}>
              {copy.viewOrderInHistory}
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Link>
          </CardFooter>
        </Card>
      </div>

      {/* Right Rail: Verification & Support Info */}
      <Card className="w-full shrink-0 lg:sticky lg:top-6 lg:w-80">
        <CardHeader className="pb-3">
          <CardTitle className="font-heading text-base">
            Verification &amp; Support
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <p className="text-muted-foreground text-xs/relaxed">
            {copy.verificationExplanation}
          </p>
          <dl className="flex flex-col gap-2 border-t pt-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted-foreground">Bank</dt>
              <dd className="font-medium">
                {MANUAL_PAYMENT_INSTRUCTIONS.bankName}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted-foreground">Account</dt>
              <dd className="font-mono tabular-nums">
                {MANUAL_PAYMENT_INSTRUCTIONS.accountNumber}
              </dd>
            </div>
          </dl>
        </CardContent>
        <CardFooter className="border-t pt-3">
          <a
            href={MANUAL_PAYMENT_INSTRUCTIONS.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              buttonVariants({ variant: 'outline', size: 'sm' }),
              'w-full',
            )}>
            {copy.whatsappHelp}
            <ExternalLink data-icon="inline-end" aria-hidden="true" />
          </a>
        </CardFooter>
      </Card>
    </div>
  );
}

function AllPaidView({
  weddingId,
  checkout,
  copy,
}: {
  weddingId: string;
  checkout: CheckoutSummary;
  copy: CheckoutCopy;
}) {
  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <Card className="min-w-0 flex-1">
        <CardContent className="flex flex-col gap-4 pt-6">
          <Empty className="py-6">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CheckCircle2 aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>{copy.noBalanceTitle}</EmptyTitle>
              <EmptyDescription>{copy.noBalanceDescription}</EmptyDescription>
            </EmptyHeader>
          </Empty>

          {checkout.paidItems.length > 0 && (
            <div className="border-t pt-4">
              <PaidItemsDisclosure
                items={checkout.paidItems}
                totalPaidIdr={checkout.totalPaidIdr}
                copy={copy}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Right Rail: Billing Summary & Quick Links */}
      <Card className="w-full shrink-0 lg:sticky lg:top-6 lg:w-80">
        <CardHeader className="pb-3">
          <CardTitle className="font-heading text-base">
            Billing Summary
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <dl className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-muted-foreground text-xs">Total paid</dt>
              <dd className="font-mono text-lg font-semibold tabular-nums">
                {formatIdr(checkout.totalPaidIdr)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 border-t pt-2.5 text-xs">
              <dt className="text-muted-foreground">Paid items</dt>
              <dd className="font-medium tabular-nums">
                {checkout.paidItems.length}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <dt className="text-muted-foreground">Balance due</dt>
              <dd className="font-mono font-medium tabular-nums">
                {formatIdr(0)}
              </dd>
            </div>
          </dl>
        </CardContent>
        <CardFooter className="flex flex-col gap-2 border-t pt-3">
          <Link
            href={`/dashboard/weddings/${weddingId}/billing?tab=history`}
            className={cn(
              buttonVariants({ variant: 'outline', size: 'sm' }),
              'w-full',
            )}>
            {copy.viewOrderInHistory}
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Link>
          <a
            href={MANUAL_PAYMENT_INSTRUCTIONS.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 pt-1 text-xs underline underline-offset-4">
            {copy.whatsappHelp}
            <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        </CardFooter>
      </Card>
    </div>
  );
}

function PaymentMethodToggle({
  method,
  onChange,
  copy,
}: {
  method: PaymentMethod;
  onChange: (next: PaymentMethod) => void;
  copy: CheckoutCopy;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={copy.paymentMethodLegend}
      className="bg-muted grid grid-cols-2 gap-1 rounded-lg p-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        role="radio"
        aria-checked={method === 'bank_transfer'}
        onClick={() => onChange('bank_transfer')}
        className={cn(
          'h-8 rounded-md px-3 text-xs font-medium',
          method === 'bank_transfer'
            ? 'bg-background text-foreground hover:bg-background shadow-xs'
            : 'text-muted-foreground hover:text-foreground hover:bg-transparent',
        )}>
        <Building2 className="size-3.5" aria-hidden="true" />
        {copy.bankTransferLabel}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        role="radio"
        aria-checked={method === 'qris'}
        onClick={() => onChange('qris')}
        className={cn(
          'h-8 rounded-md px-3 text-xs font-medium',
          method === 'qris'
            ? 'bg-background text-foreground hover:bg-background shadow-xs'
            : 'text-muted-foreground hover:text-foreground hover:bg-transparent',
        )}>
        <QrCode className="size-3.5" aria-hidden="true" />
        {copy.qrisLabel}
      </Button>
    </div>
  );
}

function ConfirmationSheet({
  open,
  onOpenChange,
  formId,
  dueNowIdr,
  copy,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formId: string;
  dueNowIdr: number;
  copy: CheckoutCopy;
  onSubmit: (ref: string, note: string) => void;
}) {
  const [transferReference, setTransferReference] = useState('');
  const [coupleNote, setCoupleNote] = useState('');

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b px-6 py-4">
          <SheetTitle>{copy.confirmPayment}</SheetTitle>
          <SheetDescription>
            {copy.amountDueLabel}:{' '}
            <span className="text-foreground font-mono font-semibold tabular-nums">
              {formatIdr(dueNowIdr)}
            </span>
          </SheetDescription>
        </SheetHeader>

        <form
          id={formId}
          onSubmit={(e) => {
            e.preventDefault();
            onOpenChange(false);
            onSubmit(transferReference, coupleNote);
          }}
          className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={`${formId}-ref`}>
                {copy.referenceLabel}
              </FieldLabel>
              <Input
                id={`${formId}-ref`}
                placeholder={copy.referencePlaceholder}
                value={transferReference}
                onChange={(e) => setTransferReference(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${formId}-note`}>
                {copy.noteLabel}
              </FieldLabel>
              <Textarea
                id={`${formId}-note`}
                placeholder={copy.notePlaceholder}
                value={coupleNote}
                onChange={(e) => setCoupleNote(e.target.value)}
              />
            </Field>
          </FieldGroup>
          <p className="text-muted-foreground text-xs">
            {copy.verificationExplanation}
          </p>
        </form>

        <SheetFooter className="flex-row justify-end gap-2 border-t px-6 py-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={formId}>
            <Send data-icon="inline-start" aria-hidden="true" />
            Submit
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

/* -------------------------------------------------------------------------- */
/* Variant A: Guided 2-Step Checkout (single-column linear progression)       */
/* -------------------------------------------------------------------------- */
function VariantAStepOne({
  method,
  onMethodChange,
  copiedKey,
  onCopy,
  copy,
  onContinue,
}: {
  method: PaymentMethod;
  onMethodChange: (next: PaymentMethod) => void;
  copiedKey: string | null;
  onCopy: (key: string, value: string, label: string) => void;
  copy: CheckoutCopy;
  onContinue: () => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <PaymentMethodToggle
        method={method}
        onChange={onMethodChange}
        copy={copy}
      />

      {method === 'bank_transfer' ? (
        <dl className="divide-y border-y text-sm">
          <div className="flex items-center justify-between gap-3 py-3">
            <dt className="text-muted-foreground">{copy.bankLabel}</dt>
            <dd className="font-medium">
              {MANUAL_PAYMENT_INSTRUCTIONS.bankName}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3 py-3">
            <dt className="text-muted-foreground">{copy.accountHolderLabel}</dt>
            <dd className="font-medium">
              {MANUAL_PAYMENT_INSTRUCTIONS.accountHolder}
            </dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <dt className="text-muted-foreground">{copy.accountNumberLabel}</dt>
            <dd className="flex items-center gap-2">
              <span className="font-mono text-base font-semibold tabular-nums">
                {MANUAL_PAYMENT_INSTRUCTIONS.accountNumber}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  onCopy(
                    'acct',
                    MANUAL_PAYMENT_INSTRUCTIONS.accountNumber,
                    copy.copiedAccountNumber,
                  )
                }>
                {copiedKey === 'acct' ? (
                  <Check data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <Copy data-icon="inline-start" aria-hidden="true" />
                )}
                {copiedKey === 'acct'
                  ? copy.copiedAccountNumber
                  : copy.copyAccountNumber}
              </Button>
            </dd>
          </div>
        </dl>
      ) : (
        <div className="flex flex-col gap-1.5 border-y py-4 text-sm">
          <p className="text-muted-foreground text-xs">
            {copy.qrisMerchantHeading}
          </p>
          <p className="font-medium">{MANUAL_PAYMENT_INSTRUCTIONS.qrisLabel}</p>
          <p className="text-muted-foreground text-xs">
            {copy.qrisNoImageNote}
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <a
          href={MANUAL_PAYMENT_INSTRUCTIONS.whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
          {copy.whatsappHelp}
          <ExternalLink data-icon="inline-end" aria-hidden="true" />
        </a>
        <Button type="button" onClick={onContinue}>
          I&apos;ve transferred, continue
          <ArrowRight data-icon="inline-end" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

function VariantA({
  checkout,
  showLiveNotice,
  isOwner,
  copy,
  onMockSubmit,
}: VariantProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [method, setMethod] = useState<PaymentMethod>('bank_transfer');
  const [transferReference, setTransferReference] = useState('');
  const [coupleNote, setCoupleNote] = useState('');
  const { copiedKey, copyText } = useCopyText();

  const heading =
    checkout.orderKind === 'delta_upgrade'
      ? copy.upgradeHeading
      : copy.initialPurchaseHeading;

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      {showLiveNotice && (
        <Alert>
          <AlertTitle>{copy.liveWeddingTitle}</AlertTitle>
          <AlertDescription>{copy.liveWeddingDescription}</AlertDescription>
        </Alert>
      )}

      {/* Compact Order Summary Strip */}
      <div className="flex flex-col gap-3 border-y py-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
              {heading}
            </p>
            <h2 className="font-heading text-lg font-medium">
              {copy.amountDueLabel}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums">
              {formatIdr(checkout.dueNowIdr)}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Copy exact amount"
              onClick={() =>
                copyText(
                  'amount',
                  String(checkout.dueNowIdr),
                  'Amount copied to clipboard',
                )
              }>
              {copiedKey === 'amount' ? (
                <Check className="size-3.5" />
              ) : (
                <Copy className="size-3.5" />
              )}
            </Button>
          </div>
        </div>

        <ul className="divide-y border-t text-sm">
          {checkout.unpaidItems.map((item) => (
            <li
              key={`${item.itemType}-${item.catalogCode ?? item.label}`}
              className="flex items-center justify-between gap-3 py-2">
              <span className="wrap-anywhere">{item.label}</span>
              <span className="shrink-0 font-mono tabular-nums">
                {formatIdr(item.unitPriceIdr)}
              </span>
            </li>
          ))}
        </ul>

        <PaidItemsDisclosure
          items={checkout.paidItems}
          totalPaidIdr={checkout.totalPaidIdr}
          copy={copy}
        />
      </div>

      {/* Stepper Header */}
      <ol className="grid grid-cols-2 gap-3 text-sm">
        <li>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setStep(1)}
            className={cn(
              'h-auto w-full justify-start gap-2.5 rounded-none border-b-2 px-0 pb-2.5 text-left hover:bg-transparent',
              step === 1
                ? 'border-primary text-foreground'
                : 'border-border text-muted-foreground hover:text-foreground',
            )}>
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold',
                step === 1
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground',
              )}>
              01
            </span>
            <span className="font-medium">Transfer Payment</span>
          </Button>
        </li>
        <li>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setStep(2)}
            className={cn(
              'h-auto w-full justify-start gap-2.5 rounded-none border-b-2 px-0 pb-2.5 text-left hover:bg-transparent',
              step === 2
                ? 'border-primary text-foreground'
                : 'border-border text-muted-foreground hover:text-foreground',
            )}>
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold',
                step === 2
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground',
              )}>
              02
            </span>
            <span className="font-medium">Confirm Transfer</span>
          </Button>
        </li>
      </ol>

      {/* Active Step Body */}
      {step === 1 ? (
        <VariantAStepOne
          method={method}
          onMethodChange={setMethod}
          copiedKey={copiedKey}
          onCopy={copyText}
          copy={copy}
          onContinue={() => setStep(2)}
        />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onMockSubmit(transferReference, coupleNote);
          }}
          className="flex flex-col gap-4">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="proto-a-ref">
                {copy.referenceLabel}
              </FieldLabel>
              <Input
                id="proto-a-ref"
                placeholder={copy.referencePlaceholder}
                value={transferReference}
                onChange={(e) => setTransferReference(e.target.value)}
                disabled={!isOwner}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="proto-a-note">{copy.noteLabel}</FieldLabel>
              <Textarea
                id="proto-a-note"
                placeholder={copy.notePlaceholder}
                value={coupleNote}
                onChange={(e) => setCoupleNote(e.target.value)}
                disabled={!isOwner}
              />
            </Field>
          </FieldGroup>

          <p className="text-muted-foreground text-xs">
            {copy.verificationExplanation}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Button type="button" variant="outline" onClick={() => setStep(1)}>
              <ChevronLeft data-icon="inline-start" aria-hidden="true" />
              Back to transfer details
            </Button>
            <Button type="submit" disabled={!isOwner}>
              <Send data-icon="inline-start" aria-hidden="true" />
              {copy.confirmPayment}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Variant B: Invoice Card + Sticky Payment Rail + Confirmation Sheet         */
/* -------------------------------------------------------------------------- */
function VariantB({
  checkout,
  showLiveNotice,
  isOwner,
  copy,
  onMockSubmit,
}: VariantProps) {
  const [method, setMethod] = useState<PaymentMethod>('bank_transfer');
  const [sheetOpen, setSheetOpen] = useState(false);
  const { copiedKey, copyText } = useCopyText();

  const heading =
    checkout.orderKind === 'delta_upgrade'
      ? copy.upgradeHeading
      : copy.initialPurchaseHeading;

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      {/* Left: Encapsulated Invoice Card */}
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {showLiveNotice && (
          <Alert>
            <AlertTitle>{copy.liveWeddingTitle}</AlertTitle>
            <AlertDescription>{copy.liveWeddingDescription}</AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
            <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
              {heading}
            </p>
            <Badge variant="outline">{copy.unpaidBadge}</Badge>
          </CardHeader>

          <CardContent className="flex flex-col gap-4">
            <ul className="divide-y border-y text-sm">
              {checkout.unpaidItems.map((item) => (
                <li
                  key={`${item.itemType}-${item.catalogCode ?? item.label}`}
                  className="flex items-center justify-between gap-3 py-3">
                  <span className="wrap-anywhere">{item.label}</span>
                  <span className="shrink-0 font-mono tabular-nums">
                    {formatIdr(item.unitPriceIdr)}
                  </span>
                </li>
              ))}
              <li className="flex items-baseline justify-between gap-3 py-3.5">
                <span className="font-heading text-base font-medium">
                  {copy.amountDueLabel}
                </span>
                <span className="font-mono text-xl font-semibold tabular-nums">
                  {formatIdr(checkout.dueNowIdr)}
                </span>
              </li>
            </ul>

            <PaidItemsDisclosure
              items={checkout.paidItems}
              totalPaidIdr={checkout.totalPaidIdr}
              copy={copy}
            />
          </CardContent>

          <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <p className="text-muted-foreground text-xs">
              {isOwner ? copy.verificationExplanation : copy.ownerOnly}
            </p>
            <Button
              type="button"
              disabled={!isOwner}
              onClick={() => setSheetOpen(true)}>
              <ReceiptText data-icon="inline-start" aria-hidden="true" />
              {copy.confirmPayment}
            </Button>
          </CardFooter>
        </Card>
      </div>

      {/* Right: Single Sticky Payment Instructions Card */}
      <Card className="w-full shrink-0 lg:sticky lg:top-6 lg:w-80">
        <CardHeader className="pb-3">
          <CardTitle className="font-heading text-base">
            {copy.paymentInstructionsTitle}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-sm">
          <PaymentMethodToggle
            method={method}
            onChange={setMethod}
            copy={copy}
          />

          {method === 'bank_transfer' ? (
            <dl className="flex flex-col gap-3">
              <div>
                <dt className="text-muted-foreground text-xs">
                  {copy.bankLabel}
                </dt>
                <dd className="font-medium">
                  {MANUAL_PAYMENT_INSTRUCTIONS.bankName}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">
                  {copy.accountHolderLabel}
                </dt>
                <dd className="font-medium">
                  {MANUAL_PAYMENT_INSTRUCTIONS.accountHolder}
                </dd>
              </div>
              <div className="flex items-end justify-between gap-2 border-t pt-3">
                <div>
                  <dt className="text-muted-foreground text-xs">
                    {copy.accountNumberLabel}
                  </dt>
                  <dd className="font-mono text-base font-semibold tabular-nums">
                    {MANUAL_PAYMENT_INSTRUCTIONS.accountNumber}
                  </dd>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    copyText(
                      'acct-b',
                      MANUAL_PAYMENT_INSTRUCTIONS.accountNumber,
                      copy.copiedAccountNumber,
                    )
                  }>
                  {copiedKey === 'acct-b' ? (
                    <Check data-icon="inline-start" aria-hidden="true" />
                  ) : (
                    <Copy data-icon="inline-start" aria-hidden="true" />
                  )}
                  {copiedKey === 'acct-b' ? 'Copied' : 'Copy'}
                </Button>
              </div>
            </dl>
          ) : (
            <div className="flex flex-col gap-1.5">
              <p className="text-muted-foreground text-xs">
                {copy.qrisMerchantHeading}
              </p>
              <p className="font-medium">
                {MANUAL_PAYMENT_INSTRUCTIONS.qrisLabel}
              </p>
              <p className="text-muted-foreground text-xs">
                {copy.qrisNoImageNote}
              </p>
            </div>
          )}
        </CardContent>
        <CardFooter className="border-t pt-3">
          <a
            href={MANUAL_PAYMENT_INSTRUCTIONS.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs underline underline-offset-4">
            {copy.whatsappHelp}
            <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        </CardFooter>
      </Card>

      <ConfirmationSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        formId="proto-b-confirm-form"
        dueNowIdr={checkout.dueNowIdr}
        copy={copy}
        onSubmit={onMockSubmit}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Variant C: Invoice-First + Confirmation Sheet                              */
/* -------------------------------------------------------------------------- */
function VariantC({
  checkout,
  showLiveNotice,
  isOwner,
  copy,
  onMockSubmit,
}: VariantProps) {
  const [method, setMethod] = useState<PaymentMethod>('bank_transfer');
  const [sheetOpen, setSheetOpen] = useState(false);
  const { copiedKey, copyText } = useCopyText();

  const heading =
    checkout.orderKind === 'delta_upgrade'
      ? copy.upgradeHeading
      : copy.initialPurchaseHeading;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      {showLiveNotice && (
        <Alert>
          <AlertTitle>{copy.liveWeddingTitle}</AlertTitle>
          <AlertDescription>{copy.liveWeddingDescription}</AlertDescription>
        </Alert>
      )}

      {/* Statement Header Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-5">
        <div className="flex flex-col gap-1">
          <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
            {heading}
          </p>
          <div className="flex items-baseline gap-3">
            <span className="font-mono text-3xl font-semibold tabular-nums">
              {formatIdr(checkout.dueNowIdr)}
            </span>
            <Badge variant="outline">{copy.unpaidBadge}</Badge>
          </div>
          <p className="text-muted-foreground text-xs">
            {copy.verificationExplanation}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={MANUAL_PAYMENT_INSTRUCTIONS.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: 'outline' })}>
            {copy.whatsappHelp}
            <ExternalLink data-icon="inline-end" aria-hidden="true" />
          </a>
          <Button
            type="button"
            disabled={!isOwner}
            onClick={() => setSheetOpen(true)}>
            <ReceiptText data-icon="inline-start" aria-hidden="true" />
            {copy.confirmPayment}
          </Button>
        </div>
      </div>

      {/* Itemized Breakdown */}
      <div className="flex flex-col gap-3">
        <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
          {copy.unpaidItemsLabel}
        </p>
        <ul className="divide-y border-y text-sm">
          {checkout.unpaidItems.map((item) => (
            <li
              key={`${item.itemType}-${item.catalogCode ?? item.label}`}
              className="flex items-center justify-between gap-3 py-3">
              <span className="wrap-anywhere">{item.label}</span>
              <span className="shrink-0 font-mono tabular-nums">
                {formatIdr(item.unitPriceIdr)}
              </span>
            </li>
          ))}
        </ul>
        <PaidItemsDisclosure
          items={checkout.paidItems}
          totalPaidIdr={checkout.totalPaidIdr}
          copy={copy}
        />
      </div>

      {/* Inline Payment Details Strip */}
      <div className="flex flex-col gap-3 border-t pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-heading text-base font-medium">
            {copy.paymentInstructionsTitle}
          </h3>
          <div className="w-full sm:w-64">
            <PaymentMethodToggle
              method={method}
              onChange={setMethod}
              copy={copy}
            />
          </div>
        </div>

        {method === 'bank_transfer' ? (
          <dl className="grid gap-4 border-y py-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-muted-foreground text-xs">
                {copy.bankLabel}
              </dt>
              <dd className="mt-0.5 font-medium">
                {MANUAL_PAYMENT_INSTRUCTIONS.bankName}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">
                {copy.accountHolderLabel}
              </dt>
              <dd className="mt-0.5 font-medium">
                {MANUAL_PAYMENT_INSTRUCTIONS.accountHolder}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 sm:justify-start">
              <div>
                <dt className="text-muted-foreground text-xs">
                  {copy.accountNumberLabel}
                </dt>
                <dd className="mt-0.5 font-mono font-semibold tabular-nums">
                  {MANUAL_PAYMENT_INSTRUCTIONS.accountNumber}
                </dd>
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label={copy.copyAccountNumber}
                onClick={() =>
                  copyText(
                    'acct-c',
                    MANUAL_PAYMENT_INSTRUCTIONS.accountNumber,
                    copy.copiedAccountNumber,
                  )
                }>
                {copiedKey === 'acct-c' ? (
                  <Check className="size-3.5" />
                ) : (
                  <Copy className="size-3.5" />
                )}
              </Button>
            </div>
          </dl>
        ) : (
          <div className="flex flex-col gap-1 border-y py-4 text-sm">
            <p className="text-muted-foreground text-xs">
              {copy.qrisMerchantHeading}
            </p>
            <p className="font-medium">
              {MANUAL_PAYMENT_INSTRUCTIONS.qrisLabel}
            </p>
            <p className="text-muted-foreground text-xs">
              {copy.qrisNoImageNote}
            </p>
          </div>
        )}
      </div>

      <ConfirmationSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        formId="proto-c-confirm-form"
        dueNowIdr={checkout.dueNowIdr}
        copy={copy}
        onSubmit={onMockSubmit}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Prototype Switcher + Host Wrapper                                          */
/* -------------------------------------------------------------------------- */
function parseVariant(raw: string | null): VariantKey {
  if (raw === 'B' || raw === 'C') return raw;
  return 'A';
}

function PrototypeBar({
  activeVariantMeta,
  demoMode,
  onCycleVariant,
  onSelectDemoMode,
}: {
  activeVariantMeta: { key: VariantKey; name: string };
  demoMode: DemoMode;
  onCycleVariant: (delta: -1 | 1) => void;
  onSelectDemoMode: (mode: DemoMode) => void;
}) {
  if (process.env.NODE_ENV === 'production') return null;

  return (
    <div className="bg-foreground text-background fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 flex-wrap items-center gap-1.5 rounded-full px-3 py-1.5 text-xs shadow-lg">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={() => onCycleVariant(-1)}
        aria-label="Previous variant"
        className="text-background hover:bg-background/15 hover:text-background size-6 rounded-full">
        <ChevronLeft className="size-3.5" />
      </Button>
      <span className="min-w-36 text-center font-medium">
        {activeVariantMeta.key} ({activeVariantMeta.name})
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={() => onCycleVariant(1)}
        aria-label="Next variant"
        className="text-background hover:bg-background/15 hover:text-background size-6 rounded-full">
        <ChevronRight className="size-3.5" />
      </Button>

      <span className="bg-background/25 mx-1 h-3.5 w-px" aria-hidden="true" />

      {(['live', 'unpaid', 'pending', 'paid'] as const).map((mode) => (
        <Button
          key={mode}
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onSelectDemoMode(mode)}
          className={cn(
            'h-6 rounded-full px-2 text-xs capitalize',
            demoMode === mode
              ? 'bg-background text-foreground hover:bg-background font-medium'
              : 'text-background/75 hover:bg-background/15 hover:text-background',
          )}>
          {mode}
        </Button>
      ))}
    </div>
  );
}

const VARIANT_COMPONENTS: Record<
  VariantKey,
  React.ComponentType<VariantProps>
> = {
  A: VariantA,
  B: VariantB,
  C: VariantC,
};

function resolveEffectiveCheckout(
  demoMode: DemoMode,
  liveCheckout: CheckoutSummary,
): CheckoutSummary {
  if (demoMode === 'unpaid') return DEMO_UNPAID_CHECKOUT;
  if (demoMode === 'paid') return DEMO_PAID_CHECKOUT;
  return liveCheckout;
}

function useVariantKeyboardNav(cycleVariant: (delta: -1 | 1) => void) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        cycleVariant(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        cycleVariant(1);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });
}

function resolvePendingInfo(
  demoMode: DemoMode,
  pendingOrder: BillingOrderView | null,
  mockSubmittedAmount: number | null,
  fallbackPendingIdr: number,
) {
  if (demoMode === 'pending') {
    return { totalIdr: 149000, orderId: null };
  }
  return {
    totalIdr:
      pendingOrder?.totalIdr ?? mockSubmittedAmount ?? fallbackPendingIdr,
    orderId: pendingOrder?.id ?? null,
  };
}

export function CheckoutPrototype({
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
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentVariant = parseVariant(searchParams.get('variant'));
  const [demoMode, setDemoMode] = useState<DemoMode>('live');
  const [mockSubmittedAmount, setMockSubmittedAmount] = useState<number | null>(
    null,
  );
  const copy = getCheckoutCopy(locale);

  function cycleVariant(delta: -1 | 1) {
    const idx = VARIANTS.findIndex((v) => v.key === currentVariant);
    const next = VARIANTS[(idx + delta + VARIANTS.length) % VARIANTS.length];
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', 'checkout');
    params.set('variant', next.key);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  useVariantKeyboardNav(cycleVariant);

  const effectiveCheckout = resolveEffectiveCheckout(demoMode, checkout);
  const isPending =
    demoMode === 'pending' ||
    (demoMode === 'live' && (hasPendingOrder || mockSubmittedAmount !== null));
  const showLiveNotice =
    effectiveCheckout.orderKind === 'delta_upgrade' &&
    weddingStatus === 'published';
  const ActiveVariant = VARIANT_COMPONENTS[currentVariant];
  const activeVariantMeta =
    VARIANTS.find((v) => v.key === currentVariant) ?? VARIANTS[0];
  const pendingInfo = resolvePendingInfo(
    demoMode,
    pendingOrder,
    mockSubmittedAmount,
    effectiveCheckout.pendingIdr,
  );

  function handleMockSubmit(ref: string) {
    setMockSubmittedAmount(effectiveCheckout.dueNowIdr);
    toast.success(
      `[Prototype] Confirmed ${formatIdr(effectiveCheckout.dueNowIdr)}${ref ? ` (ref: ${ref})` : ''}`,
    );
  }

  let content: React.ReactNode;
  if (isPending) {
    content = (
      <AwaitingVerificationView
        weddingId={weddingId}
        showLiveNotice={showLiveNotice}
        pendingTotalIdr={pendingInfo.totalIdr}
        pendingOrderId={pendingInfo.orderId}
        checkout={effectiveCheckout}
        copy={copy}
      />
    );
  } else if (!effectiveCheckout.unpaidItems.length) {
    content = (
      <AllPaidView
        weddingId={weddingId}
        checkout={effectiveCheckout}
        copy={copy}
      />
    );
  } else {
    content = (
      <ActiveVariant
        weddingId={weddingId}
        checkout={effectiveCheckout}
        showLiveNotice={showLiveNotice}
        isOwner={isOwner}
        copy={copy}
        onMockSubmit={handleMockSubmit}
      />
    );
  }

  return (
    <div className="pb-20">
      {content}
      <PrototypeBar
        activeVariantMeta={activeVariantMeta}
        demoMode={demoMode}
        onCycleVariant={cycleVariant}
        onSelectDemoMode={(mode) => {
          setDemoMode(mode);
          setMockSubmittedAmount(null);
        }}
      />
    </div>
  );
}
