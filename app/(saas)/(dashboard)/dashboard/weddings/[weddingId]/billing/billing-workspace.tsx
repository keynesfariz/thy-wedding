import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type { calculateWeddingCheckout } from '@/lib/billing/checkout';
import { formatIdr } from '@/lib/billing/idr';
import { BASE_INCLUDED_CAPABILITIES } from '@/lib/billing/payment-instructions';
import type {
  BillingOrderView,
  PaidFeatureRow,
  PaymentHistoryView,
} from '@/lib/billing/wedding-data';
import { CheckoutPanel } from './checkout-panel';
import { FeatureToggleCard } from './feature-toggle-card';
import { OrderHistorySection } from './order-history-section';

export function BillingWorkspace({
  weddingId,
  weddingStatus,
  isPaid,
  isOwner,
  baseLabel,
  basePriceIdr,
  paidFeatures,
  checkout,
  hasPendingOrder,
  orders,
  paymentHistories,
}: {
  weddingId: string;
  weddingStatus: string;
  isPaid: boolean;
  isOwner: boolean;
  baseLabel: string;
  basePriceIdr: number;
  paidFeatures: PaidFeatureRow[];
  checkout: ReturnType<typeof calculateWeddingCheckout>;
  hasPendingOrder: boolean;
  orders: BillingOrderView[];
  paymentHistories: PaymentHistoryView[];
}) {
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-3xl">Billing &amp; Features</h1>
        <p className="text-muted-foreground text-sm">
          Choose modular paid features, review itemized integer-IDR totals, and
          submit manual payment confirmations.
        </p>
      </div>

      {!isOwner && (
        <Alert>
          <AlertTitle>Owner only</AlertTitle>
          <AlertDescription>
            You are viewing Billing &amp; Features as an Editor. Only the
            wedding Owner can toggle paid features, submit orders, or cancel
            pending payments.
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle>
              <h2 className="font-heading text-xl">{baseLabel}</h2>
            </CardTitle>
            <CardDescription>
              Required once per wedding before publishing live.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={isPaid ? 'default' : 'outline'}>
              {isPaid ? 'Paid' : 'Unpaid'}
            </Badge>
            <span className="font-mono text-sm font-semibold tabular-nums">
              {formatIdr(basePriceIdr)}
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {BASE_INCLUDED_CAPABILITIES.map((capability) => (
              <li key={capability} className="text-muted-foreground">
                ✓ {capability}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <h2 className="font-heading text-xl">Paid Features</h2>
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {paidFeatures.map((feature) => (
            <FeatureToggleCard
              key={feature.featureKey}
              weddingId={weddingId}
              feature={feature}
              isOwner={isOwner}
            />
          ))}
        </div>
      </div>

      <CheckoutPanel
        weddingId={weddingId}
        weddingStatus={weddingStatus}
        checkout={checkout}
        hasPendingOrder={hasPendingOrder}
        isOwner={isOwner}
      />

      <OrderHistorySection
        weddingId={weddingId}
        orders={orders}
        paymentHistories={paymentHistories}
        isOwner={isOwner}
      />
    </section>
  );
}
