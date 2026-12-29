'use client';

import { TriangleAlertIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

type Props = {
  pendingCount: number;
  smartRsvpEnabled: boolean;
  tokenOnlyEnabled: boolean;
  busy: boolean;
  onReviewPending: () => void;
  onEnableApproval: () => void;
  onEnableTokenOnly: () => void;
};

export function BurstQuarantineBanner({
  pendingCount,
  smartRsvpEnabled,
  tokenOnlyEnabled,
  busy,
  onReviewPending,
  onEnableApproval,
  onEnableTokenOnly,
}: Props) {
  const wishWord = pendingCount === 1 ? 'Wish' : 'Wishes';

  return (
    <Alert variant="destructive">
      <TriangleAlertIcon aria-hidden="true" />
      <AlertTitle>
        Burst protection active — {pendingCount} {wishWord} waiting for review
      </AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <p>
          A surge of tokenless Wishes was automatically held in the pending
          queue for review so unmoderated messages do not appear on your live
          invitation. You can review them below or tighten posting controls.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReviewPending}>
            Review pending ({pendingCount})
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={busy}
            onClick={onEnableApproval}>
            Enable approval queue
          </Button>
          {smartRsvpEnabled && !tokenOnlyEnabled && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={onEnableTokenOnly}>
              Require personal link
            </Button>
          )}
        </div>
      </AlertDescription>
    </Alert>
  );
}
