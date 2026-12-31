'use client';

import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardFooter,
} from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { toast } from '@/components/ui/toast';
import {
  getCheckoutCopy,
  type CheckoutCopy,
} from '@/lib/billing/checkout-copy';
import { MANUAL_PAYMENT_INSTRUCTIONS } from '@/lib/billing/payment-instructions';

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

export function WhatsAppHelp({ copy }: { copy: CheckoutCopy }) {
  return (
    <a
      href={MANUAL_PAYMENT_INSTRUCTIONS.whatsappHref}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 text-sm underline underline-offset-4">
      {copy.whatsappHelp}
      <ExternalLink className="size-3.5" aria-hidden="true" />
      <span className="sr-only"> ({copy.whatsappOpensNewTab})</span>
    </a>
  );
}

export function PaymentInstructionsCard({ locale }: { locale?: string }) {
  const copy = getCheckoutCopy(locale);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h3>{copy.paymentInstructionsTitle}</h3>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="bank_transfer" className="gap-4">
          <TabsList
            variant="default"
            className="w-full"
            aria-label={copy.paymentMethodLegend}>
            <TabsTrigger value="bank_transfer">
              {copy.bankTransferLabel}
            </TabsTrigger>
            <TabsTrigger value="qris">{copy.qrisLabel}</TabsTrigger>
          </TabsList>
          <TabsContent value="bank_transfer">
            <BankTransferDetails copy={copy} />
          </TabsContent>
          <TabsContent value="qris">
            <QrisDetails copy={copy} />
          </TabsContent>
        </Tabs>
      </CardContent>
      <CardFooter className="border-t">
        <WhatsAppHelp copy={copy} />
      </CardFooter>
    </Card>
  );
}
