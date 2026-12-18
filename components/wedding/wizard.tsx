'use client';
import {
  useState,
  useId,
  useEffect,
  useTransition,
  type FormEvent,
  type ComponentProps,
} from 'react';
import { useSearchParams } from 'next/navigation';
import { ChevronDownIcon } from 'lucide-react';
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldSet,
  FieldLegend,
  FieldDescription,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import { Progress, ProgressLabel } from '@/components/ui/progress';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/components/ui/collapsible';
import { toast } from '@/components/ui/toast';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { checkSlug, createWedding } from '@/lib/wedding/actions';

type SetupProps = {
  timeZones: string[];
  askName: boolean;
  catalog: { code: string; label: string; price_idr: number }[];
  designs: { id: string; label: string }[];
};
const titles = [
  'Profile & couple',
  'Primary event',
  'Choose your features',
  'Starting design',
];

// Keep integer IDR prices identical across server and browser ICU versions.
function formatIdr(amount: number) {
  return `Rp\u00a0${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

function Entry({
  label,
  ...props
}: ComponentProps<typeof Input> & { label: string }) {
  const id = useId();
  return (
    <Field className="min-w-0">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input required pattern=".*\S.*" id={id} {...props} />
    </Field>
  );
}

function Address() {
  const [slug, setSlug] = useState('');
  const [status, setStatus] = useState('');
  useEffect(() => {
    if (!slug) return;
    let active = true;
    function report({ message }: Awaited<ReturnType<typeof checkSlug>>) {
      if (active) {
        setStatus(message);
      }
    }
    const timer = setTimeout(
      () =>
        checkSlug(slug).then(report, () =>
          report({ message: 'Check failed. Try again.', available: false }),
        ),
      400,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [slug]);
  return (
    <div>
      <Entry
        label="Wedding URL"
        name="slug"
        required={false}
        pattern="[a-z0-9]+(-[a-z0-9]+)*"
        minLength={3}
        value={slug}
        maxLength={80}
        placeholder="sam-and-alex"
        onChange={(event) => {
          const next = event.target.value.toLowerCase().replace(/\s+/g, '-');
          if (next === slug) return;

          setStatus(next ? 'Checking…' : '');
          setSlug(next);
        }}
      />
      <p className="text-muted-foreground mt-1 break-all">
        {slug
          ? '/wedding/' + slug
          : 'Leave blank to generate a URL from your names.'}
      </p>
      <p role="status">{status}</p>
    </div>
  );
}

function Partner({ number }: { number: number }) {
  return (
    <FieldSet>
      <FieldLegend>Partner {number}</FieldLegend>
      <Entry label="Full name" name={'name' + number} />
    </FieldSet>
  );
}

function Occasion({
  locale,
  timeZones,
}: {
  locale: string;
  timeZones: string[];
}) {
  return (
    <>
      <Entry
        label="Event title"
        name="title"
        key={locale}
        defaultValue={
          locale === 'id' ? 'Resepsi Pernikahan' : 'Wedding Reception'
        }
        maxLength={120}
      />
      <Entry label="Date and time" type="datetime-local" name="start" />
      <Field>
        <FieldLabel htmlFor="zone">Time zone</FieldLabel>
        <NativeSelect id="zone" name="zone" defaultValue="Asia/Jakarta">
          {timeZones.map((zone) => (
            <NativeSelectOption key={zone}>{zone}</NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <Entry label="Venue name" name="venue" />
    </>
  );
}

function Features({ catalog }: Pick<SetupProps, 'catalog'>) {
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
            <span className="flex-1 wrap-anywhere">{item.label}</span>
            {formatIdr(item.price_idr)}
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

function Designs({ designs }: Pick<SetupProps, 'designs'>) {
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

export function Wizard({ askName, catalog, designs, timeZones }: SetupProps) {
  const [step, setStep] = useState(0);

  const [locale, setLocale] = useState('id');
  const [pending, start] = useTransition();
  const [customize, setCustomize] = useState(false);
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
            <Field>
              <FieldLabel htmlFor="locale">Invitation language</FieldLabel>
              <NativeSelect
                id="locale"
                name="locale"
                value={locale}
                onChange={(e) => setLocale(e.target.value)}>
                <NativeSelectOption value="id">
                  Bahasa Indonesia
                </NativeSelectOption>
                <NativeSelectOption value="en">English</NativeSelectOption>
              </NativeSelect>
            </Field>
            <FieldGroup className="grid gap-3 sm:grid-cols-2">
              <Partner number={1} />
              <Partner number={2} />
            </FieldGroup>
            <Collapsible open={customize} onOpenChange={setCustomize}>
              <CollapsibleTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    className="h-auto min-h-10 w-full justify-between whitespace-normal"
                  />
                }>
                Customize names and URL
                <ChevronDownIcon data-icon="inline-end" />
              </CollapsibleTrigger>
              <CollapsibleContent
                keepMounted
                onInvalidCapture={() => setCustomize(true)}>
                <FieldGroup className="gap-5 pt-6">
                  {askName && (
                    <Entry
                      label="Display name"
                      name="display"
                      required={false}
                      maxLength={80}
                    />
                  )}
                  {[1, 2].map((number) => (
                    <FieldGroup
                      className="grid gap-3 sm:grid-cols-2"
                      key={number}>
                      <Entry
                        label={`Partner ${number} nickname`}
                        required={false}
                        name={'nickname' + number}
                      />
                      <Entry
                        label={`Partner ${number} role`}
                        required={false}
                        name={'role' + number}
                        defaultValue={number === 1 ? 'Bride' : 'Groom'}
                      />
                    </FieldGroup>
                  ))}
                  <Address />
                </FieldGroup>
              </CollapsibleContent>
            </Collapsible>
          </FieldSet>
          <FieldSet
            hidden={step !== 1}
            disabled={step < 1}
            className="min-w-0 gap-5">
            <Occasion timeZones={timeZones} locale={locale} />
          </FieldSet>
          <FieldSet hidden={step !== 2} className="min-w-0 gap-3">
            <FieldLegend className="sr-only">Optional features</FieldLegend>
            <Features catalog={catalog} />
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
