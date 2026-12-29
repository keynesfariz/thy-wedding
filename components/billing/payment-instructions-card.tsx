'use client';

import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Field,
  FieldContent,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from '@/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Separator } from '@/components/ui/separator';
import { toast } from '@/components/ui/toast';
import {
  getCheckoutCopy,
  type CheckoutCopy,
} from '@/lib/billing/checkout-copy';
import { MANUAL_PAYMENT_INSTRUCTIONS } from '@/lib/billing/payment-instructions';

type PaymentMethod = 'bank_transfer' | 'qris';

function BankTransferDetails({ copy }: { copy: CheckoutCopy }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  async function handleCopyAccountNumber() {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(
        MANUAL_PAYMENT_INSTRUCTIONS.accountNumber,
      );
      setCopied(true);
      toast.success(copy.copiedAccountNumber);
    } catch {
      setCopied(false);
      setCopyError(copy.copyFallback);
    }
  }

  return (
    <div className="bg-muted/40 flex flex-col gap-3 rounded-xl border p-4 text-sm">
      <dl className="flex flex-col gap-2">
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground text-xs">{copy.bankLabel}</dt>
          <dd className="font-medium">
            {MANUAL_PAYMENT_INSTRUCTIONS.bankName}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground text-xs">
            {copy.accountHolderLabel}
          </dt>
          <dd className="font-medium">
            {MANUAL_PAYMENT_INSTRUCTIONS.accountHolder}
          </dd>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col gap-0.5">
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
            onClick={handleCopyAccountNumber}>
            {copied ? (
              <Check data-icon="inline-start" aria-hidden="true" />
            ) : (
              <Copy data-icon="inline-start" aria-hidden="true" />
            )}
            {copied ? copy.copiedAccountNumber : copy.copyAccountNumber}
          </Button>
        </div>
      </dl>
      {copyError && (
        <p role="status" className="text-destructive text-xs">
          {copyError}
        </p>
      )}
    </div>
  );
}

function QrisDetails({ copy }: { copy: CheckoutCopy }) {
  return (
    <div className="bg-muted/40 flex flex-col gap-2 rounded-xl border p-4 text-sm">
      <p className="text-muted-foreground text-xs">
        {copy.qrisMerchantHeading}
      </p>
      <p className="font-medium wrap-anywhere">
        {MANUAL_PAYMENT_INSTRUCTIONS.qrisLabel}
      </p>
      <p className="text-muted-foreground text-xs">{copy.qrisNoImageNote}</p>
    </div>
  );
}

export function PaymentInstructionsCard({
  locale,
  showWhatsApp = true,
}: {
  locale?: string;
  showWhatsApp?: boolean;
}) {
  const copy = getCheckoutCopy(locale);
  const [method, setMethod] = useState<PaymentMethod>('bank_transfer');

  function handleMethodChange(next: string | null) {
    if (next === 'bank_transfer' || next === 'qris') {
      setMethod(next);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h3 className="font-heading text-lg">
            {copy.paymentInstructionsTitle}
          </h3>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <FieldSet className="gap-3">
          <FieldLegend variant="label" className="mb-0">
            {copy.paymentMethodLegend}
          </FieldLegend>
          <RadioGroup
            aria-label={copy.paymentMethodLegend}
            className="grid grid-cols-1 gap-2 sm:grid-cols-2"
            value={method}
            onValueChange={handleMethodChange}>
            <FieldLabel htmlFor="payment-method-bank-transfer">
              <Field orientation="horizontal" className="p-3">
                <RadioGroupItem
                  id="payment-method-bank-transfer"
                  value="bank_transfer"
                />
                <FieldContent>
                  <FieldTitle>{copy.bankTransferLabel}</FieldTitle>
                </FieldContent>
              </Field>
            </FieldLabel>
            <FieldLabel htmlFor="payment-method-qris">
              <Field orientation="horizontal" className="p-3">
                <RadioGroupItem id="payment-method-qris" value="qris" />
                <FieldContent>
                  <FieldTitle>{copy.qrisLabel}</FieldTitle>
                </FieldContent>
              </Field>
            </FieldLabel>
          </RadioGroup>
        </FieldSet>

        {method === 'bank_transfer' ? (
          <BankTransferDetails copy={copy} />
        ) : (
          <QrisDetails copy={copy} />
        )}

        {showWhatsApp && (
          <>
            <Separator />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted-foreground text-xs">
                {copy.whatsappHelp}
              </span>
              <a
                href={MANUAL_PAYMENT_INSTRUCTIONS.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm underline underline-offset-4">
                {MANUAL_PAYMENT_INSTRUCTIONS.whatsappNumber}
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
