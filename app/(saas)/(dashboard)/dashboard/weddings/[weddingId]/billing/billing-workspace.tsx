import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/saas-page-header';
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

function BaseWeddingCard({
  baseLabel,
  basePriceIdr,
  isPaid,
}: {
  baseLabel: string;
  basePriceIdr: number;
  isPaid: boolean;
}) {
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 px-4 py-3.5">
        <div className="flex flex-col gap-0.5">
          <CardTitle>
            <h2 className="font-heading text-base">{baseLabel}</h2>
          </CardTitle>
          <CardDescription className="text-xs">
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
      <CardContent className="border-t px-4 py-3">
        <ul className="grid gap-1.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
          {BASE_INCLUDED_CAPABILITIES.map((capability) => (
            <li key={capability} className="text-muted-foreground">
              ✓ {capability}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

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
    <section className="flex flex-col gap-5">
      <PageHeader
        title="Billing & Features"
        description="Choose modular paid features, review itemized integer-IDR totals, and submit manual payment confirmations."
      />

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

      <Tabs defaultValue="features">
        <TabsList aria-label="Billing sections">
          <TabsTrigger value="features">Features &amp; Add-ons</TabsTrigger>
          <TabsTrigger value="checkout">
            Checkout
            {checkout.dueNowIdr > 0 && (
              <Badge variant="default" className="font-mono tabular-nums">
                {formatIdr(checkout.dueNowIdr)}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="orders">
            Orders &amp; History
            {orders.length > 0 && (
              <Badge variant="secondary" className="tabular-nums">
                {orders.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="features" className="gap-4">
          <BaseWeddingCard
            baseLabel={baseLabel}
            basePriceIdr={basePriceIdr}
            isPaid={isPaid}
          />

          <div className="flex flex-col gap-3">
            <h2 className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
              Paid Features
            </h2>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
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
        </TabsContent>

        <TabsContent value="checkout">
          <CheckoutPanel
            weddingId={weddingId}
            weddingStatus={weddingStatus}
            checkout={checkout}
            hasPendingOrder={hasPendingOrder}
            isOwner={isOwner}
          />
        </TabsContent>

        <TabsContent value="orders">
          <OrderHistorySection
            weddingId={weddingId}
            orders={orders}
            paymentHistories={paymentHistories}
            isOwner={isOwner}
          />
        </TabsContent>
      </Tabs>
    </section>
  );
}
