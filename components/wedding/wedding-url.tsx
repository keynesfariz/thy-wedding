'use client';

import { useEffect, useId, useState } from 'react';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { checkSlug } from '@/lib/wedding/actions';

function useSlugAvailability(slug: string, skip: boolean) {
  const [result, setResult] = useState<{ slug: string; message: string }>({
    slug: '',
    message: '',
  });

  useEffect(() => {
    if (!slug || skip) return;
    let active = true;
    const report = ({ message }: Awaited<ReturnType<typeof checkSlug>>) => {
      if (active) setResult({ slug, message });
    };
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
  }, [slug, skip]);

  if (!slug || skip) return '';
  return result.slug === slug ? result.message : 'Checking…';
}

function normalizeTypedSlug(value: string) {
  return value.toLowerCase().replace(/\s+/g, '-');
}

export function Address({
  initial = '',
  locked = false,
  onChange,
}: {
  initial?: string;
  locked?: boolean;
  onChange?: (value: string) => void;
}) {
  const id = useId();
  const [slug, setSlug] = useState(initial);
  const status = useSlugAvailability(slug, locked || slug === initial);

  function updateSlug(value: string) {
    const next = normalizeTypedSlug(value);
    if (next === slug) return;
    setSlug(next);
    onChange?.(next);
  }

  return (
    <Field className="min-w-0">
      <FieldLabel htmlFor={id}>Wedding URL</FieldLabel>
      <Input
        id={id}
        name="slug"
        readOnly={locked}
        pattern="[a-z0-9]+(-[a-z0-9]+)*"
        minLength={3}
        maxLength={80}
        value={slug}
        onValueChange={updateSlug}
        onChange={(event) => updateSlug(event.target.value)}
      />
      <FieldDescription className="break-all">
        {slug
          ? `/wedding/${slug}`
          : initial
            ? 'Enter a wedding URL.'
            : 'Assigned when you create your wedding.'}
      </FieldDescription>
      <p role="status" className="text-muted-foreground text-sm">
        {locked ? (
          'Slug locked after first publication.'
        ) : (
          <span hidden={slug === initial}>{status}</span>
        )}
      </p>
    </Field>
  );
}

function AutomaticWeddingUrl({
  suggested,
  onCustomize,
}: {
  suggested: string | null;
  onCustomize: () => void;
}) {
  return (
    <>
      <input type="hidden" name="slug" value="" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-sm font-medium">Wedding URL</span>
          {suggested && (
            <p className="font-mono text-sm break-all">/wedding/{suggested}</p>
          )}
          <FieldDescription>
            {suggested
              ? 'Assigned when you create your wedding. If taken, we add a short suffix.'
              : 'Assigned when you create your wedding from your names.'}
          </FieldDescription>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onCustomize}>
          Customize
        </Button>
      </div>
    </>
  );
}

function CustomWeddingUrl({
  customSlug,
  error,
  inputRef,
  onReset,
  onCustomSlugChange,
}: {
  customSlug: string;
  error?: string;
  inputRef?: (node: HTMLInputElement | null) => void;
  onReset: () => void;
  onCustomSlugChange: (value: string) => void;
}) {
  const inputId = useId();
  const errorId = useId();
  const status = useSlugAvailability(customSlug, false);

  function updateCustomSlug(value: string) {
    const next = normalizeTypedSlug(value);
    if (next !== customSlug) onCustomSlugChange(next);
  }

  return (
    <Field className="min-w-0" data-invalid={Boolean(error) || undefined}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FieldLabel
          htmlFor={inputId}
          data-required="true"
          className="data-required:after:text-destructive gap-1 data-required:after:content-['*']">
          Wedding URL
        </FieldLabel>
        <Button type="button" variant="outline" size="sm" onClick={onReset}>
          Reset to suggested URL
        </Button>
      </div>
      <Input
        ref={inputRef}
        id={inputId}
        name="slug"
        required
        aria-required="true"
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? errorId : undefined}
        minLength={3}
        maxLength={80}
        value={customSlug}
        onValueChange={updateCustomSlug}
        onChange={(event) => updateCustomSlug(event.target.value)}
      />
      <FieldDescription className="break-all">
        {customSlug ? `/wedding/${customSlug}` : 'Enter a custom URL.'}
      </FieldDescription>
      {error ? (
        <FieldError id={errorId}>{error}</FieldError>
      ) : (
        <p role="status" className="text-muted-foreground text-sm">
          {status}
        </p>
      )}
    </Field>
  );
}

export function SuggestedWeddingUrl({
  suggested,
  customMode,
  customSlug,
  error,
  inputRef,
  onCustomize,
  onReset,
  onCustomSlugChange,
}: {
  suggested: string | null;
  customMode: boolean;
  customSlug: string;
  error?: string;
  inputRef?: (node: HTMLInputElement | null) => void;
  onCustomize: () => void;
  onReset: () => void;
  onCustomSlugChange: (value: string) => void;
}) {
  return (
    <div className="bg-muted/30 flex min-w-0 flex-col gap-3 rounded-2xl border p-4">
      <input
        type="hidden"
        name="slugMode"
        value={customMode ? 'custom' : 'auto'}
      />
      {customMode ? (
        <CustomWeddingUrl
          customSlug={customSlug}
          error={error}
          inputRef={inputRef}
          onReset={onReset}
          onCustomSlugChange={onCustomSlugChange}
        />
      ) : (
        <AutomaticWeddingUrl suggested={suggested} onCustomize={onCustomize} />
      )}
    </div>
  );
}
