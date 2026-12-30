'use client';

import { useMemo, useState } from 'react';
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
import { getBillingCopy } from '@/lib/billing/history-copy';
import { formatIdr } from '@/lib/billing/idr';
import { BASE_INCLUDED_CAPABILITIES } from '@/lib/billing/payment-instructions';
import {
  reconcileTransactionHistory,
  type BillingTab,
} from '@/lib/billing/transaction-history';
import type {
  BillingOrderView,
  PaidFeatureRow,
  PaymentHistoryView,
} from '@/lib/billing/wedding-data';
import { CheckoutPrototype } from '@/components/billing/checkout-prototype';
import { FeatureToggleCard } from './feature-toggle-card';
import { OrderHistorySection } from './order-history-section';

function BaseWeddingCard({
  baseLabel,
  basePriceIdr,
  isPaid,
  locale,
}: {
  baseLabel: string;
  basePriceIdr: number;
  isPaid: boolean;
  locale?: string;
}) {
  const copy = getBillingCopy(locale);
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 px-4 py-3.5">
        <div className="flex flex-col gap-0.5">
          <CardTitle>
            <h2 className="font-heading text-base">{baseLabel}</h2>
          </CardTitle>
          <CardDescription className="text-xs">
            {copy.baseRequiredHint}
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={isPaid ? 'default' : 'outline'}>
            {isPaid ? copy.statusPaid : copy.statusUnpaid}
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
  locale,
  baseLabel,
  basePriceIdr,
  paidFeatures,
  checkout,
  hasPendingOrder,
  orders,
  paymentHistories,
  initialTab = 'features',
  selectedOrderId = null,
}: {
  weddingId: string;
  weddingStatus: string;
  isPaid: boolean;
  isOwner: boolean;
  locale?: string;
  baseLabel: string;
  basePriceIdr: number;
  paidFeatures: PaidFeatureRow[];
  checkout: ReturnType<typeof calculateWeddingCheckout>;
  hasPendingOrder: boolean;
  orders: BillingOrderView[];
  paymentHistories: PaymentHistoryView[];
  initialTab?: BillingTab;
  selectedOrderId?: string | null;
}) {
  const copy = getBillingCopy(locale);
  const resolvedInitialTab: BillingTab = selectedOrderId
    ? 'history'
    : initialTab;
  const [activeTab, setActiveTab] = useState<BillingTab>(resolvedInitialTab);
  const [syncedNavKey, setSyncedNavKey] = useState(
    `${resolvedInitialTab}:${selectedOrderId ?? ''}`,
  );

  const navKey = `${resolvedInitialTab}:${selectedOrderId ?? ''}`;
  if (navKey !== syncedNavKey) {
    setSyncedNavKey(navKey);
    setActiveTab(resolvedInitialTab);
  }

  const pendingOrder = useMemo(
    () =>
      orders.find((order) => order.status === 'pending_verification') ?? null,
    [orders],
  );

  const historySummary = useMemo(
    () => reconcileTransactionHistory(orders, paymentHistories),
    [orders, paymentHistories],
  );
  const historyCount = historySummary.entries.length;

  function handleTabChange(nextValue: string | null) {
    if (
      nextValue === 'features' ||
      nextValue === 'checkout' ||
      nextValue === 'history'
    ) {
      setActiveTab(nextValue);
    }
  }

  return (
    <section className="flex flex-col gap-5">
      <PageHeader title={copy.pageTitle} />

      {!isOwner && (
        <Alert>
          <AlertTitle>{copy.ownerOnlyTitle}</AlertTitle>
          <AlertDescription>{copy.ownerOnlyDescription}</AlertDescription>
        </Alert>
      )}

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList variant="line" aria-label={copy.tabsAriaLabel}>
          <TabsTrigger value="features">{copy.tabFeatures}</TabsTrigger>
          <TabsTrigger value="checkout">
            {copy.tabCheckout}
            {checkout.dueNowIdr > 0 && (
              <Badge variant="default" className="font-mono tabular-nums">
                {formatIdr(checkout.dueNowIdr)}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="history">
            {copy.tabHistory}
            {historyCount > 0 && (
              <Badge variant="secondary" className="tabular-nums">
                {historyCount}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="features" className="flex flex-col gap-4">
          <BaseWeddingCard
            baseLabel={baseLabel}
            basePriceIdr={basePriceIdr}
            isPaid={isPaid}
            locale={locale}
          />

          <div className="flex flex-col gap-3">
            <h2 className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
              {copy.paidFeaturesHeading}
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

        <TabsContent value="checkout" className="pt-4">
          <CheckoutPrototype
            weddingId={weddingId}
            weddingStatus={weddingStatus}
            checkout={checkout}
            hasPendingOrder={hasPendingOrder}
            pendingOrder={pendingOrder}
            isOwner={isOwner}
            locale={locale}
          />
        </TabsContent>

        <TabsContent value="history">
          <OrderHistorySection
            weddingId={weddingId}
            summary={historySummary}
            isOwner={isOwner}
            locale={locale}
            selectedOrderId={selectedOrderId}
          />
        </TabsContent>
      </Tabs>
    </section>
  );
}
