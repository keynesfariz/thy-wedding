import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { MANUAL_PAYMENT_INSTRUCTIONS } from '@/lib/billing/payment-instructions';

export function PaymentInstructionsCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h3 className="font-heading text-lg">Manual Payment Instructions</h3>
        </CardTitle>
        <CardDescription>
          {MANUAL_PAYMENT_INSTRUCTIONS.verificationNote}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        <div className="flex flex-col gap-1">
          <p className="text-muted-foreground text-xs tracking-wider uppercase">
            Bank Transfer
          </p>
          <p className="font-medium">{MANUAL_PAYMENT_INSTRUCTIONS.bankName}</p>
          <p className="font-mono tabular-nums">
            {MANUAL_PAYMENT_INSTRUCTIONS.accountNumber}
          </p>
          <p className="text-muted-foreground">
            a.n. {MANUAL_PAYMENT_INSTRUCTIONS.accountHolder}
          </p>
        </div>
        <Separator />
        <div className="flex flex-col gap-1">
          <p className="text-muted-foreground text-xs tracking-wider uppercase">
            QRIS
          </p>
          <p>{MANUAL_PAYMENT_INSTRUCTIONS.qrisLabel}</p>
        </div>
        <Separator />
        <div className="flex flex-col gap-1">
          <p className="text-muted-foreground text-xs tracking-wider uppercase">
            WhatsApp / Admin Confirmation
          </p>
          <a
            href={MANUAL_PAYMENT_INSTRUCTIONS.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="underline">
            {MANUAL_PAYMENT_INSTRUCTIONS.whatsappNumber}
          </a>
        </div>
      </CardContent>
    </Card>
  );
}
