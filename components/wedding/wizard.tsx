'use client';
import {
  useState,
  useEffect,
  useTransition,
  type FormEvent,
  type ComponentProps,
} from 'react';
import { useSearchParams } from 'next/navigation';
import { Field, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import {
  Toast,
  ToastTitle,
  ToastRegion,
  createToaster,
} from '@ui-sdk/react/toast';
import { Button } from '@/components/ui/button';
import { checkSlug, createWedding } from '@/lib/wedding/actions';

type SetupProps = {
  timeZones: string[];
  askName: boolean;
  catalog: { code: string; label: string; price_idr: number }[];
  designs: { id: string; label: string }[];
};
const control =
  'w-full min-w-0 rounded-lg border bg-background p-2 text-base outline-primary';
const card =
  'flex cursor-pointer items-center gap-3 rounded-xl border p-4 has-checked:border-primary has-checked:bg-muted';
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
  return (
    <Field className="grid min-w-0 gap-1">
      <FieldLabel>{label}</FieldLabel>
      <Input required pattern=".*\S.*" className={control} {...props} />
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
      <p className="mt-1 break-all text-muted-foreground">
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
    <fieldset className="grid gap-3 rounded-xl border p-4">
      <legend className="px-1 font-semibold">Partner {number}</legend>
      <Entry label="Full name" name={'name' + number} />
    </fieldset>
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
      <label>
        Time zone
        <select name="zone" className={control} defaultValue="Asia/Jakarta">
          {timeZones.map((zone) => (
            <option key={zone}>{zone}</option>
          ))}
        </select>
      </label>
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
      <p>
        Included with your invitation — Opening cover, Hero, Couple intro,
        Entourage, Countdown, Occasions, FAQ and Footer.
      </p>
      {options.map((item) => (
        <label className={card} key={item.key}>
          <input
            type="checkbox"
            name="features"
            value={item.key}
            checked={selected.includes(item.key)}
            onChange={(e) =>
              setSelected(
                e.target.checked
                  ? [...selected, item.key]
                  : selected.filter((k) => k !== item.key),
              )
            }
          />
          <span className="flex-1">{item.label}</span>
          {formatIdr(item.price_idr)}
        </label>
      ))}
      <div className="
        sticky bottom-0 rounded-xl bg-secondary p-4 text-secondary-foreground
      ">
        <strong aria-live="polite">
          {base
            ? 'Estimated total ' + formatIdr(base.price_idr + extra)
            : 'Estimate unavailable'}
        </strong>
        <p>Draft &amp; design for free — pay only when publishing.</p>
      </div>
    </>
  );
}

function Designs({ designs }: Pick<SetupProps, 'designs'>) {
  const remix = useSearchParams().get('remix')?.toLowerCase();
  const choice = designs.some((d) => d.id === remix) ? remix : 'blank';
  return [
    { id: 'blank', label: 'Blank starter' },
    ...designs,
    { id: 'ai', label: 'Start with AI Design Canvas' },
  ].map((d) => (
    <label className={card} key={d.id}>
      <input
        type="radio"
        name="design"
        value={d.id}
        defaultChecked={choice === d.id}
      />
      {d.label}
    </label>
  ));
}

export function Wizard({ askName, catalog, designs, timeZones }: SetupProps) {
  const [step, setStep] = useState(0);

  const [locale, setLocale] = useState('id');
  const [pending, start] = useTransition();
  const [toast] = useState(() => createToaster());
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
    <form
      className="mx-auto grid w-full max-w-xl gap-5 py-8 text-sm"
      onSubmit={submit}>
      <header>
        <p className="mb-2 text-muted-foreground">
          ThyWedding · Step {step + 1} of 4
        </p>
        <h1 aria-live="polite" className="font-heading text-3xl font-semibold">
          {titles[step]}
        </h1>
      </header>
      <fieldset hidden={step !== 0} className="grid gap-4">
        <label>
          Invitation language
          <select
            name="locale"
            className={control}
            value={locale}
            onChange={(e) => setLocale(e.target.value)}>
            <option value="id">Bahasa Indonesia</option>
            <option value="en">English</option>
          </select>
        </label>
        <div className="
          grid gap-3
          sm:grid-cols-2
        ">
          <Partner number={1} />
          <Partner number={2} />
        </div>
        <details>
          <summary className="cursor-pointer font-medium">
            Customize names and URL
          </summary>
          <div className="mt-4 grid gap-4">
            {askName && (
              <Entry
                label="Display name"
                name="display"
                required={false}
                maxLength={80}
              />
            )}
            {[1, 2].map((number) => (
              <div className="
                grid gap-3
                sm:grid-cols-2
              " key={number}>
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
              </div>
            ))}
            <Address />
          </div>
        </details>
      </fieldset>
      <fieldset hidden={step !== 1} disabled={step < 1} className="grid gap-4">
        <Occasion timeZones={timeZones} locale={locale} />
      </fieldset>
      <fieldset hidden={step !== 2} className="grid gap-3">
        <Features catalog={catalog} />
      </fieldset>
      <fieldset hidden={!last} className="grid gap-3">
        <Designs designs={designs} />
      </fieldset>
      <div className="flex justify-end gap-3">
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
      </div>
      <ToastRegion toaster={toast} className="fixed right-4 bottom-4">
        {() => (
          <Toast className="rounded-xl border bg-background p-4 shadow-sm">
            <ToastTitle />
          </Toast>
        )}
      </ToastRegion>
    </form>
  );
}

function submitLabel(pending: boolean, last: boolean) {
  if (pending) return 'Creating…';
  return last ? 'Create wedding' : 'Continue';
}
