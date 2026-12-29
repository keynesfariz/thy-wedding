'use client';

import {
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from 'react';
import { useSearchParams } from 'next/navigation';
import { cn } from 'cn';
import { FieldDescription, FieldLegend, FieldSet } from '@/components/ui/field';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Progress, ProgressLabel } from '@/components/ui/progress';
import { toast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { derivePartnerLabels } from '@/lib/content/partner-labels';
import { createWedding } from '@/lib/wedding/actions';
import { INVALID_SLUG_MESSAGE, validSlug } from '@/lib/wedding/slug';
import { Couple, Occasion, type WizardPartner } from './wedding-details';
import {
  OnboardingFeatures,
  PricingEstimate,
  type WeddingOptions,
} from './wedding-options';
import {
  PreviewDesignDialog,
  StartingDesignGrid,
  type StartingDesignOption,
} from './starting-design-grid';

type SetupProps = WeddingOptions & { timeZones: string[]; askName: boolean };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function resolveInitialRemix(
  rawRemix: string | null,
  designs: StartingDesignOption[],
): { choice: string; notice: string | null } {
  const remix = rawRemix?.trim().toLowerCase() ?? '';
  if (remix && designs.some((d) => d.id === remix)) {
    return { choice: remix, notice: null };
  }
  if (remix && UUID_RE.test(remix)) {
    return {
      choice: 'blank',
      notice:
        'The linked starting design is no longer available. Blank starter is selected instead.',
    };
  }
  return { choice: 'blank', notice: null };
}

const titles = [
  'Profile & couple',
  'Primary event',
  'Choose your features',
  'Starting design',
];

const INITIAL_PARTNERS: WizardPartner[] = [
  { role_label: 'Bride', full_name: '', nickname: '' },
  { role_label: 'Groom', full_name: '', nickname: '' },
];

const STEP_TRANSITION =
  'animate-in fade-in duration-150 motion-reduce:animate-none';

function validateStepZero(
  partners: WizardPartner[],
  customMode: boolean,
  customSlug: string,
) {
  const labels = derivePartnerLabels(partners);
  const errors: Record<string, string> = {};
  partners.forEach((partner, index) => {
    if (!partner.full_name.trim()) {
      errors[`name${index + 1}`] = `Enter ${labels[index].fullName}.`;
    }
  });
  if (customMode && !validSlug(customSlug)) {
    errors.slug = INVALID_SLUG_MESSAGE;
  }
  return errors;
}

function validateStepOne(form: FormData) {
  const errors: Record<string, string> = {};
  const requiredFields: readonly [string, string][] = [
    ['title', 'Event title'],
    ['start', 'Date and time'],
    ['venue', 'Venue name'],
  ];
  for (const [key, label] of requiredFields) {
    if (!String(form.get(key) ?? '').trim()) {
      errors[key] = `Enter ${label}.`;
    }
  }
  return errors;
}

export function Wizard({ askName, catalog, designs, timeZones }: SetupProps) {
  const query = useSearchParams();
  const [step, setStep] = useState(0);
  const [locale, setLocale] = useState('id');
  const [partners, setPartners] = useState<WizardPartner[]>(INITIAL_PARTNERS);
  const [customMode, setCustomMode] = useState(false);
  const [customSlug, setCustomSlug] = useState('');
  const [selectedFeatures, setSelectedFeatures] = useState(
    () => query.get('features')?.split(',').filter(Boolean) ?? [],
  );
  const [initialRemix] = useState(() =>
    resolveInitialRemix(query.get('remix'), designs),
  );
  const [selectedDesign, setSelectedDesign] = useState(initialRemix.choice);
  const [unavailableDesignIds, setUnavailableDesignIds] = useState<string[]>(
    [],
  );
  const [designNotice, setDesignNotice] = useState<string | null>(
    initialRemix.notice,
  );
  const [previewDesign, setPreviewDesign] =
    useState<StartingDesignOption | null>(null);
  useLayoutEffect(() => () => setPreviewDesign(null), []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const last = step === titles.length - 1;
  const availableDesigns = designs.filter(
    (d) => !unavailableDesignIds.includes(d.id),
  );
  const selectedStudioDesign =
    availableDesigns.find(
      (d) =>
        d.id === selectedDesign && d.kind === 'studio' && d.studioPriceIdr > 0,
    ) ?? null;

  function registerInput(key: string, node: HTMLInputElement | null) {
    inputRefs.current[key] = node;
  }

  function clearError(key: string) {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function focusField(key: string) {
    requestAnimationFrame(() => inputRefs.current[key]?.focus());
  }

  function applyErrors(nextErrors: Record<string, string>) {
    const firstKey = Object.keys(nextErrors)[0];
    if (!firstKey) return false;
    setErrors(nextErrors);
    inputRefs.current[firstKey]?.focus();
    return true;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const form = new FormData(event.currentTarget);
    if (step === 0) {
      if (applyErrors(validateStepZero(partners, customMode, customSlug))) {
        return;
      }
      setStep(1);
      return;
    }
    if (step === 1) {
      if (applyErrors(validateStepOne(form))) return;
      setStep(2);
      return;
    }
    if (!last) {
      setStep(step + 1);
      return;
    }

    start(async () => {
      const result = await createWedding(form);
      if (!result) return;
      toast(result.message);
      if (result.field === 'slug') {
        setStep(0);
        setCustomMode(true);
        setErrors((prev) => ({ ...prev, slug: result.message }));
        focusField('slug');
        return;
      }
      if (result.field === 'design') {
        setStep(titles.length - 1);
        setDesignNotice(result.message);
        if (result.unavailableDesignId) {
          setUnavailableDesignIds((prev) =>
            prev.includes(result.unavailableDesignId!)
              ? prev
              : [...prev, result.unavailableDesignId!],
          );
          setSelectedDesign('blank');
        }
      }
    });
  }

  return (
    <>
      <form
        noValidate
        className={cn('m-auto w-full py-2', last ? 'max-w-2xl' : 'max-w-xl')}
        onSubmit={submit}>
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
            {step <= 1 && (
              <FieldDescription>
                Fields marked with{' '}
                <span className="text-destructive" aria-hidden="true">
                  *
                </span>{' '}
                are required.
              </FieldDescription>
            )}
          </CardHeader>
          <CardContent>
            <FieldSet
              hidden={step !== 0}
              className={cn('min-w-0', step === 0 && STEP_TRANSITION)}>
              <Couple
                askName={askName}
                locale={locale}
                onLocaleChange={setLocale}
                partners={partners}
                onPartnersChange={setPartners}
                errors={errors}
                registerInput={registerInput}
                onClearError={clearError}
                slugControl={{
                  customMode,
                  customSlug,
                  onCustomize: (suggested) => {
                    setCustomMode(true);
                    setCustomSlug(suggested ?? '');
                    clearError('slug');
                    focusField('slug');
                  },
                  onReset: () => {
                    setCustomMode(false);
                    setCustomSlug('');
                    clearError('slug');
                  },
                  onCustomSlugChange: (value) => {
                    setCustomSlug(value);
                    clearError('slug');
                  },
                }}
              />
            </FieldSet>
            <FieldSet
              hidden={step !== 1}
              className={cn('min-w-0 gap-5', step === 1 && STEP_TRANSITION)}>
              <Occasion
                timeZones={timeZones}
                locale={locale}
                errors={errors}
                registerInput={registerInput}
                onClearError={clearError}
              />
            </FieldSet>
            <FieldSet
              hidden={step !== 2}
              className={cn('min-w-0 gap-3', step === 2 && STEP_TRANSITION)}>
              <FieldLegend className="sr-only">Optional features</FieldLegend>
              <OnboardingFeatures
                catalog={catalog}
                selected={selectedFeatures}
                onSelectedChange={setSelectedFeatures}
              />
            </FieldSet>
            <FieldSet
              hidden={!last}
              className={cn('min-w-0 gap-3', last && STEP_TRANSITION)}>
              <FieldLegend className="sr-only">Starting design</FieldLegend>
              <StartingDesignGrid
                designs={availableDesigns}
                value={selectedDesign}
                onValueChange={(next) => {
                  setSelectedDesign(next);
                  setDesignNotice(null);
                }}
                onPreview={setPreviewDesign}
                active={last}
                unavailableNotice={designNotice}
              />
            </FieldSet>
            {step >= 2 && (
              <div className="mt-4">
                <PricingEstimate
                  catalog={catalog}
                  selectedFeatures={selectedFeatures}
                  selectedStudioDesign={selectedStudioDesign}
                />
              </div>
            )}
          </CardContent>
          <CardFooter className="bg-card/95 sticky bottom-0 flex-wrap justify-end gap-3 border-t backdrop-blur-sm">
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
      <PreviewDesignDialog
        design={previewDesign}
        onClose={() => setPreviewDesign(null)}
      />
    </>
  );
}

function submitLabel(pending: boolean, last: boolean) {
  if (pending) return 'Creating…';
  return last ? 'Create wedding' : 'Continue';
}
