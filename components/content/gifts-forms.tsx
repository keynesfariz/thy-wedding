'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, ImagePlus, RefreshCw, X } from 'lucide-react';
import { useStorage } from '@/components/media-storage';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  saveQrisMediaAction,
  saveShippingAddressAction,
  type GiftActionResult,
} from '@/lib/content/gifts-actions';
import {
  extractFieldErrors,
  shippingAddressSchema,
  type GiftAccount,
  type GiftConfig,
  type ShippingAddress,
  type WishlistItem,
} from '@/lib/content/gifts-schema';
import { Photo, Toggle, type Media } from './fields';

function ValidatedField({
  label,
  value,
  onChange,
  required,
  multiline,
  error,
  fieldName,
  placeholder,
}: {
  label: string;
  value?: string | null;
  onChange: (value: string) => void;
  required?: boolean;
  multiline?: boolean;
  error?: string;
  fieldName?: string;
  placeholder?: string;
}) {
  const id = useId();
  const errorId = id + '-error';
  const shared = {
    id,
    value: value ?? '',
    required,
    'data-field': fieldName,
    'aria-required': required || undefined,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? errorId : undefined,
    placeholder,
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => onChange(event.target.value),
  };

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>
        {label}
        {required && (
          <span aria-hidden="true" className="text-destructive">
            *
          </span>
        )}
      </FieldLabel>
      {multiline ? <Textarea {...shared} /> : <Input {...shared} />}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </Field>
  );
}

export function AccountFormFields({
  draft,
  errors,
  onChange,
}: {
  draft: GiftAccount;
  errors: Record<string, string>;
  onChange: (fields: Partial<GiftAccount>) => void;
}) {
  return (
    <FieldGroup className="gap-4">
      <p className="text-muted-foreground text-xs">
        Fields marked with * are required.
      </p>
      <ValidatedField
        label="Bank or e-wallet"
        fieldName="provider"
        value={draft.provider}
        required
        error={errors.provider}
        onChange={(provider) => onChange({ provider })}
      />
      <ValidatedField
        label="Account holder"
        fieldName="account_holder"
        value={draft.account_holder}
        required
        error={errors.account_holder}
        onChange={(account_holder) => onChange({ account_holder })}
      />
      <ValidatedField
        label="Account number"
        fieldName="account_number"
        value={draft.account_number}
        required
        error={errors.account_number}
        onChange={(account_number) => onChange({ account_number })}
      />
    </FieldGroup>
  );
}

function WishlistPhotoField({
  photoId,
  photoUrl,
  triggerRef,
  onOpenPicker,
  onRemove,
}: {
  photoId?: string | null;
  photoUrl?: string;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  onOpenPicker: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">Gift photo</span>
      {photoId ? (
        <div className="flex flex-wrap items-center gap-4">
          {photoUrl ? (
            <picture className="bg-muted block h-16 w-20 shrink-0 overflow-hidden rounded-lg">
              <img
                src={photoUrl}
                alt="gift photo"
                className="size-full object-cover"
              />
            </picture>
          ) : (
            <div className="bg-muted text-muted-foreground flex h-16 w-20 shrink-0 items-center justify-center rounded-lg text-xs">
              Selected
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              ref={triggerRef}
              type="button"
              variant="outline"
              size="sm"
              aria-label="Replace gift photo"
              onClick={onOpenPicker}>
              <RefreshCw data-icon="inline-start" />
              Replace
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Remove gift photo"
              onClick={onRemove}>
              <X data-icon="inline-start" />
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <Button
          ref={triggerRef}
          type="button"
          variant="outline"
          aria-label="Choose gift photo"
          className="h-auto min-h-16 w-full justify-start gap-3 rounded-xl border-dashed p-4 whitespace-normal"
          onClick={onOpenPicker}>
          <ImagePlus data-icon="inline-start" />
          <span>Choose or upload gift photo</span>
        </Button>
      )}
    </div>
  );
}

export function WishlistFormFields({
  draft,
  media,
  errors,
  photoButtonRef,
  onOpenPicker,
  onChange,
}: {
  draft: WishlistItem;
  media: Media;
  errors: Record<string, string>;
  photoButtonRef: React.RefObject<HTMLButtonElement | null>;
  onOpenPicker: () => void;
  onChange: (fields: Partial<WishlistItem>) => void;
}) {
  const { images } = useStorage();
  const photoUrl = draft.photo_media_id
    ? (media.urls[draft.photo_media_id] ??
      images.find((img) => img.id === draft.photo_media_id)?.url)
    : undefined;

  return (
    <FieldGroup className="gap-4">
      <p className="text-muted-foreground text-xs">
        Fields marked with * are required.
      </p>
      <WishlistPhotoField
        photoId={draft.photo_media_id}
        photoUrl={photoUrl}
        triggerRef={photoButtonRef}
        onOpenPicker={onOpenPicker}
        onRemove={() => onChange({ photo_media_id: null })}
      />
      <ValidatedField
        label="Gift category"
        fieldName="category"
        value={draft.category}
        required
        error={errors.category}
        onChange={(category) => onChange({ category })}
      />
      <ValidatedField
        label="Item name"
        fieldName="item_name"
        value={draft.item_name}
        required
        error={errors.item_name}
        onChange={(item_name) => onChange({ item_name })}
      />
      <ValidatedField
        label="Gift URL"
        fieldName="url"
        value={draft.url}
        required
        placeholder="https://"
        error={errors.url}
        onChange={(url) => onChange({ url })}
      />
      <ValidatedField
        label="Price hint (optional)"
        value={draft.price_hint}
        onChange={(price_hint) => onChange({ price_hint })}
      />
      <ValidatedField
        label="Note (optional)"
        value={draft.note}
        onChange={(note) => onChange({ note })}
      />
    </FieldGroup>
  );
}

function ConflictAlert({
  message,
  alertRef,
  onLoadLatest,
}: {
  message: string;
  alertRef: React.RefObject<HTMLDivElement | null>;
  onLoadLatest?: () => void;
}) {
  useEffect(() => {
    alertRef.current?.focus();
  }, [message, alertRef]);

  return (
    <Alert
      ref={alertRef}
      tabIndex={-1}
      variant="destructive"
      className="focus-visible:ring-ring outline-none focus-visible:ring-2">
      <AlertCircle />
      <AlertDescription className="flex flex-col gap-2">
        <span>{message}</span>
        {onLoadLatest && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit"
            onClick={onLoadLatest}>
            Load latest
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

function useIndependentFieldSave<T>({
  initial,
  pick,
  successText,
  fallbackError,
  onSaved,
  save,
}: {
  initial: T;
  pick: (config: GiftConfig) => T;
  successText: string;
  fallbackError: string;
  onSaved: (config: GiftConfig) => void;
  save: (draft: T, expected: T) => Promise<GiftActionResult>;
}) {
  const [draft, setDraft] = useState<T>(initial);
  const [expected, setExpected] = useState<T>(initial);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [staleLatest, setStaleLatest] = useState<T | undefined>(undefined);
  const busyRef = useRef(false);
  const alertRef = useRef<HTMLDivElement | null>(null);

  async function submit() {
    if (busyRef.current) return;
    busyRef.current = true;
    setSaving(true);
    setStatus('');
    setError('');
    try {
      const result = await save(draft, expected);
      if (result.ok) {
        const nextVal = pick(result.config);
        setDraft(nextVal);
        setExpected(nextVal);
        setStaleLatest(undefined);
        onSaved(result.config);
        setStatus(successText);
        return;
      }
      if (result.fieldErrors) setFieldErrors(result.fieldErrors);
      if (result.code === 'stale' && result.latestConfig) {
        onSaved(result.latestConfig);
        const latest = pick(result.latestConfig);
        setExpected(latest);
        setStaleLatest(latest);
      }
      setError(result.error);
    } catch {
      setError(fallbackError);
    } finally {
      busyRef.current = false;
      setSaving(false);
    }
  }

  function loadLatest() {
    if (staleLatest === undefined) return;
    setDraft(staleLatest);
    setStaleLatest(undefined);
    setError('');
  }

  return {
    draft,
    setDraft,
    saving,
    status,
    setStatus,
    error,
    fieldErrors,
    setFieldErrors,
    staleLatest,
    alertRef,
    submit,
    loadLatest,
  };
}

export function QrisSection({
  media,
  savedId,
  onSaved,
}: {
  media: Media;
  savedId: string | null;
  onSaved: (config: GiftConfig) => void;
}) {
  const state = useIndependentFieldSave<string | null>({
    initial: savedId,
    pick: (config) => config.qris_media_id ?? null,
    successText: 'QRIS saved',
    fallbackError: 'Unable to save QRIS image. Refresh and try again.',
    onSaved,
    save: (qrisMediaId, expected) =>
      saveQrisMediaAction(media.weddingId, { qrisMediaId, expected }),
  });

  return (
    <Card className="w-full min-w-0 shrink-0 lg:sticky lg:top-20 lg:w-76">
      <CardHeader>
        <CardTitle>QRIS</CardTitle>
        <CardDescription>
          Guests can scan this code to send a cash gift.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {state.error && (
          <ConflictAlert
            message={state.error}
            alertRef={state.alertRef}
            onLoadLatest={
              state.staleLatest !== undefined ? state.loadLatest : undefined
            }
          />
        )}
        <Photo
          media={media}
          id={state.draft}
          category="qris"
          label="QRIS"
          onChange={(id) => {
            state.setDraft(id);
            state.setStatus('');
          }}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            disabled={state.saving}
            onClick={state.submit}
            className="h-auto min-h-10 whitespace-normal">
            {state.saving
              ? 'Saving…'
              : state.staleLatest !== undefined
                ? 'Overwrite QRIS'
                : 'Save QRIS'}
          </Button>
          <span role="status" className="text-muted-foreground text-sm">
            {state.status}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

export function ShippingSection({
  weddingId,
  savedAddress,
  onSaved,
}: {
  weddingId: string;
  savedAddress: ShippingAddress | null;
  onSaved: (config: GiftConfig) => void;
}) {
  const formRef = useRef<HTMLDivElement | null>(null);

  const state = useIndependentFieldSave<ShippingAddress | null>({
    initial: savedAddress,
    pick: (config) => config.shipping_address ?? null,
    successText: 'Shipping address saved',
    fallbackError: 'Unable to save shipping address. Refresh and try again.',
    onSaved,
    save: (address, expected) =>
      saveShippingAddressAction(weddingId, { address, expected }),
  });

  function handleSave() {
    state.setFieldErrors({});
    if (state.draft !== null) {
      const check = shippingAddressSchema.safeParse(state.draft);
      if (!check.success) {
        const nextErrors = extractFieldErrors(check.error);
        state.setFieldErrors(nextErrors);
        const firstKey = Object.keys(nextErrors)[0];
        if (firstKey) {
          formRef.current
            ?.querySelector<HTMLElement>('[data-field="' + firstKey + '"]')
            ?.focus();
        }
        return;
      }
    }
    void state.submit();
  }

  return (
    <Card className="w-full min-w-0 shrink-0 lg:sticky lg:top-20 lg:w-80">
      <CardHeader>
        <CardTitle>Shipping address</CardTitle>
        <CardDescription>
          Give guests a delivery address for registry gifts.
        </CardDescription>
      </CardHeader>
      <CardContent ref={formRef} className="flex flex-col gap-4">
        {state.error && (
          <ConflictAlert
            message={state.error}
            alertRef={state.alertRef}
            onLoadLatest={
              state.staleLatest !== undefined ? state.loadLatest : undefined
            }
          />
        )}
        <Toggle
          label="Show shipping address"
          checked={state.draft !== null}
          onChange={(enabled) => {
            state.setDraft(
              enabled ? { recipient_name: '', phone: '', address: '' } : null,
            );
            state.setFieldErrors({});
            state.setStatus('');
          }}
        />
        {state.draft && (
          <FieldGroup className="gap-4">
            <p className="text-muted-foreground text-xs">
              Fields marked with * are required.
            </p>
            <ValidatedField
              label="Recipient name"
              fieldName="recipient_name"
              value={state.draft.recipient_name}
              required
              error={state.fieldErrors.recipient_name}
              onChange={(recipient_name) =>
                state.setDraft({ ...state.draft!, recipient_name })
              }
            />
            <ValidatedField
              label="Phone"
              fieldName="phone"
              value={state.draft.phone}
              required
              error={state.fieldErrors.phone}
              onChange={(phone) => state.setDraft({ ...state.draft!, phone })}
            />
            <ValidatedField
              label="Address"
              fieldName="address"
              value={state.draft.address}
              required
              multiline
              error={state.fieldErrors.address}
              onChange={(address) =>
                state.setDraft({ ...state.draft!, address })
              }
            />
          </FieldGroup>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            disabled={state.saving}
            onClick={handleSave}
            className="h-auto min-h-10 whitespace-normal">
            {state.saving
              ? 'Saving…'
              : state.staleLatest !== undefined
                ? 'Overwrite shipping address'
                : 'Save shipping address'}
          </Button>
          <span role="status" className="text-muted-foreground text-sm">
            {state.status}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
