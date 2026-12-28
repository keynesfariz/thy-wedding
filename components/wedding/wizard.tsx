'use client';
import { useState, useTransition, type FormEvent } from 'react';
import { FieldSet, FieldLegend } from '@/components/ui/field';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import { Progress, ProgressLabel } from '@/components/ui/progress';
import { toast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { createWedding } from '@/lib/wedding/actions';
import { Couple, Occasion } from './wedding-details';
import {
  OnboardingFeatures,
  Designs,
  type WeddingOptions,
} from './wedding-options';

type SetupProps = WeddingOptions & { timeZones: string[]; askName: boolean };
const titles = [
  'Profile & couple',
  'Primary event',
  'Choose your features',
  'Starting design',
];

export function Wizard({ askName, catalog, designs, timeZones }: SetupProps) {
  const [step, setStep] = useState(0);

  const [locale, setLocale] = useState('id');
  const [pending, start] = useTransition();
  const last = step === titles.length - 1;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!last) {
      setStep(step + 1);
      return;
    }
    const form = new FormData(event.currentTarget);
    start(async () => {
      const message = await createWedding(form);
      toast(message);
    });
  }
  return (
    <form className="mx-auto w-full max-w-xl py-4" onSubmit={submit}>
      <Card size="sm" className="overflow-visible">
        <CardHeader>
          <Progress value={step + 1} max={titles.length}>
            <ProgressLabel>
              ThyWedding · Step {step + 1} of {titles.length}
            </ProgressLabel>
          </Progress>
          <CardTitle className="mt-3">
            <h1 aria-live="polite">{titles[step]}</h1>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <FieldSet hidden={step !== 0} className="min-w-0">
            <Couple
              askName={askName}
              locale={locale}
              onLocaleChange={setLocale}
            />
          </FieldSet>
          <FieldSet
            hidden={step !== 1}
            disabled={step < 1}
            className="min-w-0 gap-5">
            <Occasion timeZones={timeZones} locale={locale} />
          </FieldSet>
          <FieldSet hidden={step !== 2} className="min-w-0 gap-3">
            <FieldLegend className="sr-only">Optional features</FieldLegend>
            <OnboardingFeatures catalog={catalog} />
          </FieldSet>
          <FieldSet hidden={!last} className="min-w-0 gap-3">
            <FieldLegend className="sr-only">Starting design</FieldLegend>
            <Designs designs={designs} />
          </FieldSet>
        </CardContent>
        <CardFooter className="flex-wrap justify-end gap-3">
          {step > 0 && (
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setStep(step - 1)}>
              Back
            </Button>
          )}
          <Button type="submit" disabled={pending}>
            {submitLabel(pending, last)}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}

function submitLabel(pending: boolean, last: boolean) {
  if (pending) return 'Creating…';
  return last ? 'Create wedding' : 'Continue';
}
