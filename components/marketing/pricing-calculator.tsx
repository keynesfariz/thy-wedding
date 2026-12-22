'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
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
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldLabel } from '@/components/ui/field';
import { Separator } from '@/components/ui/separator';
import { formatIdr } from '@/lib/billing/idr';
import { BASE_INCLUDED_CAPABILITIES } from '@/lib/billing/payment-instructions';
import {
  buildPricingHandoffHref,
  calculateMarketingTotal,
  type MarketingPricingCatalog,
  type PaidFeatureKey,
} from '@/lib/marketing/pricing';

type PricingCalculatorProps = {
  catalog: MarketingPricingCatalog;
  isAuthenticated?: boolean;
};

export function PricingCalculator({
  catalog,
  isAuthenticated = false,
}: PricingCalculatorProps) {
  const [selected, setSelected] = useState<PaidFeatureKey[]>([]);
  const totals = calculateMarketingTotal(catalog, selected);
  const handoffHref = buildPricingHandoffHref(selected, isAuthenticated);
  const selectedSet = new Set<PaidFeatureKey>(totals.selectedFeatures);

  function toggleFeature(key: PaidFeatureKey, checked: boolean) {
    setSelected((prev) =>
      checked
        ? prev.includes(key)
          ? prev
          : [...prev, key]
        : prev.filter((item) => item !== key),
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      <div className="flex flex-col gap-6 lg:col-span-8">
        <Card>
          <CardHeader className="gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CardTitle>
                  {catalog.baseWedding?.label ?? 'Base Wedding Invitation'}
                </CardTitle>
                <Badge variant="secondary">Included</Badge>
              </div>
              <span className="font-heading text-lg font-semibold">
                {catalog.baseWedding
                  ? formatIdr(catalog.baseWedding.priceIdr)
                  : 'Pricing unavailable'}
              </span>
            </div>
            <CardDescription>
              {catalog.baseWedding?.description ??
                'Published wedding invitation with core sections, custom slug, and 5 starter AI credits.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
              {BASE_INCLUDED_CAPABILITIES.map((capability) => (
                <li key={capability} className="flex items-center gap-2">
                  <Check
                    className="text-primary size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{capability}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-heading text-base font-semibold">
              Optional Paid Features
            </h3>
            <p className="text-muted-foreground text-xs">
              Toggle only what your celebration needs.
            </p>
          </div>
          {catalog.features.length === 0 ? (
            <Alert>
              <AlertDescription>
                Live feature pricing is temporarily unavailable. You can still
                draft your wedding for free and review pricing in your
                dashboard.
              </AlertDescription>
            </Alert>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {catalog.features.map((feature) => {
                const isSelected = selectedSet.has(feature.key);
                return (
                  <FieldLabel
                    key={feature.key}
                    className="border-border bg-card hover:border-ring/60 has-data-checked:border-primary has-data-checked:bg-accent/40 flex cursor-pointer flex-col gap-2 border p-4 transition-colors">
                    <Field
                      orientation="horizontal"
                      className="items-start gap-3">
                      <Checkbox
                        name="features"
                        value={feature.key}
                        checked={isSelected}
                        onCheckedChange={(checked) =>
                          toggleFeature(feature.key, Boolean(checked))
                        }
                      />
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="text-sm font-medium">
                            {feature.label}
                          </span>
                          <span className="text-foreground shrink-0 text-sm font-semibold">
                            {formatIdr(feature.priceIdr)}
                          </span>
                        </span>
                        <span className="text-muted-foreground text-xs/relaxed font-normal">
                          {feature.description}
                        </span>
                      </span>
                    </Field>
                  </FieldLabel>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <Card className="lg:sticky lg:top-6 lg:col-span-4">
        <CardHeader>
          <CardTitle>Your One-Time Estimate</CardTitle>
          <CardDescription>
            Integer-IDR pricing synced with your checkout total.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Base Wedding</span>
              <span className="font-medium">
                {formatIdr(totals.basePriceIdr)}
              </span>
            </div>
            {catalog.features
              .filter((feature) => selectedSet.has(feature.key))
              .map((feature) => (
                <div
                  key={feature.key}
                  className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground truncate">
                    {feature.label}
                  </span>
                  <span className="shrink-0 font-medium">
                    {formatIdr(feature.priceIdr)}
                  </span>
                </div>
              ))}
          </div>
          <Separator />
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-medium">Estimated total</span>
            <strong
              data-testid="calculator-total"
              aria-live="polite"
              className="font-heading text-2xl font-semibold tracking-tight">
              {formatIdr(totals.totalPriceIdr)}
            </strong>
          </div>
          <p className="text-muted-foreground text-xs/relaxed">
            Draft &amp; design for free — pay only when publishing.
          </p>
        </CardContent>
        <CardFooter className="flex flex-col items-stretch gap-2">
          <Button
            size="lg"
            className="h-auto min-h-10 w-full py-2 text-center whitespace-normal"
            render={<Link href={handoffHref} />}>
            Start with these Features
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Button>
          <p className="text-muted-foreground text-center text-xs">
            {totals.selectedFeatures.length === 0
              ? 'Base Wedding selected — add features anytime later.'
              : `${totals.selectedFeatures.length} paid ${totals.selectedFeatures.length === 1 ? 'feature' : 'features'} pre-selected for onboarding.`}
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
