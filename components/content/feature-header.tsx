'use client';

import {
  useId,
  useLayoutEffect,
  useState,
  useTransition,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { PageHeader } from '@/components/saas-page-header';
import { saveContent } from '@/lib/content/actions';
import {
  FEATURE_NAMES,
  getFeatureBannerState,
  type FeatureBannerState,
} from '@/lib/content/feature-meta';
import type { Tables } from '@/lib/supabase/database.types';

type FeatureRow = Pick<
  Tables<'wedding_features'>,
  'feature_key' | 'is_paid_feature' | 'enabled' | 'billing_status'
>;

export function ConfirmDisablePaidDialog({
  open,
  onOpenChange,
  name,
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  pending: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Disable {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Disabling this paid feature hides it from your live invitation
            without issuing a refund. Its Paid status is preserved, so you can
            re-enable it later without paying again.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={onConfirm}>
            Disable Feature (No Refund)
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function FeatureLockBadges({
  billingStatus,
  showStatusBadge,
  lockedByOwner,
  lockedByPending,
}: {
  billingStatus: string;
  showStatusBadge: boolean;
  lockedByOwner: boolean;
  lockedByPending: boolean;
}) {
  return (
    <>
      {showStatusBadge && <Badge variant="secondary">{billingStatus}</Badge>}
      {lockedByOwner && <Badge variant="outline">Owner only</Badge>}
      {lockedByPending && (
        <Badge variant="secondary">Pending verification</Badge>
      )}
    </>
  );
}

export function FeatureVisibilitySwitch({
  weddingId,
  item,
  owner,
  label,
  showStatusBadge = false,
  onEnabledChange,
  onResult,
}: {
  weddingId: string;
  item: FeatureRow;
  owner: boolean;
  label?: string;
  showStatusBadge?: boolean;
  onEnabledChange?: (enabled: boolean) => void;
  onResult?: (result: {
    ok: boolean;
    enabled: boolean;
    error?: string;
  }) => void;
}) {
  const router = useRouter();
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [enabled, setEnabled] = useState(item.enabled);
  const [syncedEnabled, setSyncedEnabled] = useState(item.enabled);
  const [error, setError] = useState<string | null>(null);
  const [confirmDisable, setConfirmDisable] = useState(false);

  if (item.enabled !== syncedEnabled) {
    setSyncedEnabled(item.enabled);
    setEnabled(item.enabled);
  }

  useLayoutEffect(() => () => setConfirmDisable(false), []);

  const name = FEATURE_NAMES[item.feature_key] ?? item.feature_key;
  const switchLabel = label ?? `Show ${name}`;
  const lockedByOwner = item.is_paid_feature && !owner;
  const lockedByPending = item.billing_status === 'pending_verification';
  const disabled = lockedByOwner || lockedByPending || pending;

  function rollback(previous: boolean, message: string) {
    setEnabled(previous);
    onEnabledChange?.(previous);
    setError(message);
    onResult?.({ ok: false, enabled: previous, error: message });
  }

  function commitToggle(nextEnabled: boolean) {
    const previous = enabled;
    setError(null);
    setEnabled(nextEnabled);
    onEnabledChange?.(nextEnabled);
    setConfirmDisable(false);

    startTransition(async () => {
      try {
        const err = await saveContent(weddingId, {
          feature: item.feature_key,
          enabled: nextEnabled,
        });
        if (err) {
          rollback(previous, err);
          return;
        }
        onResult?.({ ok: true, enabled: nextEnabled });
        router.refresh();
      } catch {
        rollback(previous, 'Unable to update visibility. Please try again.');
      }
    });
  }

  function handleCheckedChange(nextChecked: boolean) {
    if (disabled) return;
    if (!nextChecked && item.billing_status === 'paid' && enabled) {
      setConfirmDisable(true);
      return;
    }
    commitToggle(nextChecked);
  }

  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        <FeatureLockBadges
          billingStatus={item.billing_status}
          showStatusBadge={showStatusBadge}
          lockedByOwner={lockedByOwner}
          lockedByPending={lockedByPending}
        />
        <div className="flex items-center gap-2">
          <Switch
            id={id}
            checked={enabled}
            disabled={disabled}
            onCheckedChange={handleCheckedChange}
          />
          <label
            htmlFor={id}
            className="text-sm leading-none font-medium select-none">
            {switchLabel}
          </label>
        </div>
      </div>
      {error && (
        <span role="alert" className="text-destructive text-xs">
          {error}
        </span>
      )}
      <ConfirmDisablePaidDialog
        open={confirmDisable}
        onOpenChange={setConfirmDisable}
        name={name}
        pending={pending}
        onConfirm={() => commitToggle(false)}
      />
    </div>
  );
}

function FeatureStatusBanner({
  banner,
  billingHref,
}: {
  banner: FeatureBannerState;
  billingHref: string;
}) {
  return (
    <Alert
      role="status"
      data-feature-banner={banner.kind}
      className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <AlertTitle className="text-sm">{banner.title}</AlertTitle>
        <AlertDescription className="text-xs">
          {banner.description}
        </AlertDescription>
      </div>
      {banner.showBillingLink && (
        <Button
          size="sm"
          variant="outline"
          className="shrink-0"
          render={<Link href={billingHref} />}>
          Billing &amp; Features
        </Button>
      )}
    </Alert>
  );
}

export function FeatureHeader({
  weddingId,
  title,
  description,
  badge,
  actions,
  feature,
  owner,
  switchLabel,
}: {
  weddingId: string;
  title: string;
  description?: string;
  badge?: ReactNode;
  actions?: ReactNode;
  feature: FeatureRow | null;
  owner: boolean;
  switchLabel?: string;
}) {
  const [enabled, setEnabled] = useState(feature?.enabled ?? true);
  const [syncedEnabled, setSyncedEnabled] = useState(feature?.enabled ?? true);

  if (feature && feature.enabled !== syncedEnabled) {
    setSyncedEnabled(feature.enabled);
    setEnabled(feature.enabled);
  }

  const banner = feature
    ? getFeatureBannerState({ ...feature, enabled }, owner)
    : null;
  const billingHref = `/dashboard/weddings/${weddingId}/billing`;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <PageHeader
        title={title}
        description={description}
        badge={badge}
        actions={
          <>
            {actions}
            {feature && (
              <FeatureVisibilitySwitch
                weddingId={weddingId}
                item={feature}
                owner={owner}
                label={switchLabel}
                onEnabledChange={setEnabled}
              />
            )}
          </>
        }
      />
      {banner && (
        <FeatureStatusBanner banner={banner} billingHref={billingHref} />
      )}
    </div>
  );
}
