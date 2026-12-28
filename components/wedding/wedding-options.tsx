import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Field, FieldLabel, FieldDescription } from '@/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { PaidFeatureIcon } from '@/components/content/paid-feature-icon';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { formatIdr } from '@/lib/billing/idr';

export type WeddingOptions = {
  catalog: { code: string; label: string; price_idr: number }[];
  designs: { id: string; label: string }[];
};

export function OnboardingFeatures({
  catalog,
}: Pick<WeddingOptions, 'catalog'>) {
  const query = useSearchParams();
  const [selected, setSelected] = useState(
    () => query.get('features')?.split(',') ?? [],
  );
  const base = catalog.find((item) => item.code === 'base_wedding');
  const options = catalog
    .filter((item) => item.code.startsWith('feature_'))
    .map((item) => ({ ...item, key: item.code.slice(8) }));
  const extra = options.reduce(
    (sum, item) => sum + (selected.includes(item.key) ? item.price_idr : 0),
    0,
  );
  return (
    <>
      <FieldDescription>
        Included with your invitation — Opening cover, Hero, Couple intro,
        Entourage, Countdown, Occasions, FAQ and Footer.
      </FieldDescription>
      {options.map((item) => (
        <FieldLabel key={item.key}>
          <Field orientation="horizontal">
            <Checkbox
              name="features"
              value={item.key}
              checked={selected.includes(item.key)}
              onCheckedChange={(checked) =>
                setSelected(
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
      <Alert role="note" className="sticky bottom-0">
        <AlertTitle>
          <strong aria-live="polite">
            {base
              ? 'Estimated total ' + formatIdr(base.price_idr + extra)
              : 'Estimate unavailable'}
          </strong>
        </AlertTitle>
        <AlertDescription>
          Draft &amp; design for free — pay only when publishing.
        </AlertDescription>
      </Alert>
    </>
  );
}

export function Designs({ designs }: Pick<WeddingOptions, 'designs'>) {
  const remix = useSearchParams().get('remix')?.toLowerCase();
  const choice = designs.some((d) => d.id === remix) ? remix : 'blank';
  const options = [
    { id: 'blank', label: 'Blank starter' },
    ...designs,
    { id: 'ai', label: 'Start with AI Design Canvas' },
  ];
  return (
    <RadioGroup
      name="design"
      aria-label="Starting design"
      defaultValue={choice}>
      {options.map((d) => (
        <FieldLabel className="wrap-anywhere" key={d.id}>
          <Field orientation="horizontal">
            <RadioGroupItem value={d.id} />
            {d.label}
          </Field>
        </FieldLabel>
      ))}
    </RadioGroup>
  );
}
