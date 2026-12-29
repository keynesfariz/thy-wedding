import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Field, FieldLabel, FieldDescription } from '@/components/ui/field';
import { Checkbox } from '@/components/ui/checkbox';
import { PaidFeatureIcon } from '@/components/content/paid-feature-icon';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { formatIdr } from '@/lib/billing/idr';
import type { StartingDesignOption } from './starting-design-grid';

type CatalogItem = { code: string; label: string; price_idr: number };

export type WeddingOptions = {
  catalog: CatalogItem[];
  designs: StartingDesignOption[];
};

export function OnboardingFeatures({
  catalog,
  selected: controlledSelected,
  onSelectedChange,
}: {
  catalog: CatalogItem[];
  selected?: string[];
  onSelectedChange?: (next: string[]) => void;
}) {
  const query = useSearchParams();
  const [uncontrolledSelected, setUncontrolledSelected] = useState(
    () => query.get('features')?.split(',').filter(Boolean) ?? [],
  );
  const selected = controlledSelected ?? uncontrolledSelected;
  const updateSelected = onSelectedChange ?? setUncontrolledSelected;
  const options = catalog
    .filter((item) => item.code.startsWith('feature_'))
    .map((item) => ({ ...item, key: item.code.slice(8) }));

  return (
    <>
      <FieldDescription>
        Included with your invitation — Opening cover, Hero, Couple intro,
        Entourage, Countdown, Events, FAQ and Footer.
      </FieldDescription>
      {options.map((item) => (
        <FieldLabel key={item.key}>
          <Field orientation="horizontal">
            <Checkbox
              name="features"
              value={item.key}
              checked={selected.includes(item.key)}
              onCheckedChange={(checked) =>
                updateSelected(
                  checked
                    ? [...selected, item.key]
                    : selected.filter((k) => k !== item.key),
                )
              }
            />
            <span
              className="bg-primary/10 text-primary flex size-7 shrink-0 items-center justify-center rounded-md"
              aria-hidden="true">
              <PaidFeatureIcon featureKey={item.key} />
            </span>
            <span className="flex-1 wrap-anywhere">{item.label}</span>
            <span className="font-mono text-sm tabular-nums">
              {formatIdr(item.price_idr)}
            </span>
          </Field>
        </FieldLabel>
      ))}
    </>
  );
}

export function PricingEstimate({
  catalog,
  selectedFeatures,
  selectedStudioDesign,
}: {
  catalog: CatalogItem[];
  selectedFeatures: string[];
  selectedStudioDesign: StartingDesignOption | null;
}) {
  const base = catalog.find((item) => item.code === 'base_wedding');
  const featuresTotal = catalog.reduce(
    (sum, item) =>
      sum +
      (item.code.startsWith('feature_') &&
      selectedFeatures.includes(item.code.slice(8))
        ? item.price_idr
        : 0),
    0,
  );
  const studioPrice = selectedStudioDesign?.studioPriceIdr ?? 0;

  return (
    <Alert role="note">
      <AlertTitle>
        <strong aria-live="polite">
          {base
            ? 'Estimated total ' +
              formatIdr(base.price_idr + featuresTotal + studioPrice)
            : 'Estimate unavailable'}
        </strong>
      </AlertTitle>
      <AlertDescription>
        {selectedStudioDesign
          ? `Includes ${selectedStudioDesign.name} (${formatIdr(studioPrice)}). Draft & design for free — pay only when publishing.`
          : 'Draft & design for free — pay only when publishing.'}
      </AlertDescription>
    </Alert>
  );
}
