'use client';

import { useLayoutEffect, useState, useTransition } from 'react';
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
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/components/ui/toast';
import { formatIdr } from '@/lib/billing/idr';
import { togglePaidFeatureAction } from '@/lib/billing/wedding-actions';
import type { PaidFeatureRow } from '@/lib/billing/wedding-data';

function statusBadgeMeta(feature: PaidFeatureRow): {
  label: string;
  variant: 'default' | 'secondary' | 'outline';
} {
  if (feature.billingStatus === 'paid') {
    return {
      label: feature.enabled ? 'Paid' : 'Paid (Hidden)',
      variant: 'default',
    };
  }
  if (feature.billingStatus === 'pending_verification') {
    return { label: 'Pending Verification', variant: 'secondary' };
  }
  if (feature.enabled) {
    return { label: 'Unpaid', variant: 'outline' };
  }
  return { label: 'Not Enabled', variant: 'secondary' };
}

export function FeatureToggleCard({
  weddingId,
  feature,
  isOwner,
}: {
  weddingId: string;
  feature: PaidFeatureRow;
  isOwner: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [confirmDisable, setConfirmDisable] = useState(false);

  // React <Activity> hygiene: close transient confirmation dialog on hide.
  useLayoutEffect(() => () => setConfirmDisable(false), []);

  const badge = statusBadgeMeta(feature);
  const lockedByPending = feature.billingStatus === 'pending_verification';
  const disabled = !isOwner || pending || lockedByPending;

  function applyToggle(nextEnabled: boolean) {
    startTransition(async () => {
      const result = await togglePaidFeatureAction({
        weddingId,
        featureKey: feature.featureKey,
        enabled: nextEnabled,
      });
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success(
          nextEnabled
            ? `${feature.label} enabled.`
            : `${feature.label} disabled.`,
        );
      }
      setConfirmDisable(false);
    });
  }

  function handleCheckedChange(nextChecked: boolean) {
    if (!nextChecked && feature.billingStatus === 'paid' && feature.enabled) {
      setConfirmDisable(true);
      return;
    }
    applyToggle(nextChecked);
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <CardTitle className="text-base wrap-anywhere">
            {feature.label}
          </CardTitle>
          <CardDescription>
            {feature.description ?? 'Optional modular add-on for your wedding.'}
          </CardDescription>
        </div>
        <Switch
          aria-label={`Toggle ${feature.label}`}
          checked={feature.enabled}
          disabled={disabled}
          onCheckedChange={handleCheckedChange}
        />
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={badge.variant}>{badge.label}</Badge>
          {!isOwner && (
            <span className="text-muted-foreground text-xs">Owner only</span>
          )}
        </div>
        <span className="font-mono font-medium tabular-nums">
          {formatIdr(feature.priceIdr)}
        </span>
      </CardContent>

      <AlertDialog open={confirmDisable} onOpenChange={setConfirmDisable}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disable {feature.label}?</AlertDialogTitle>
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
              onClick={() => applyToggle(false)}>
              Disable Feature (No Refund)
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
