import type { DesignTier, ExclusiveBillingStatus } from './types';

type PublishBlockerCode =
  'base_unpaid' | 'missing_design' | 'exclusive_unpaid' | 'studio_unpaid';

export type PublishBlocker = {
  code: PublishBlockerCode;
  label: string;
  target: 'billing' | 'designs';
  actionLabel: string;
};

type PublishReadinessInput = {
  isPaid: boolean;
  publishedDesignVersionId: string | null;
  publishedDesign: {
    tier: DesignTier;
    exclusiveBillingStatus: ExclusiveBillingStatus;
    studioDesignLocked: boolean;
  } | null;
};

export type PublishReadiness = {
  canPublish: boolean;
  blockers: PublishBlocker[];
};

export function evaluatePublishReadiness(
  input: PublishReadinessInput,
): PublishReadiness {
  const blockers: PublishBlocker[] = [];

  if (!input.isPaid) {
    blockers.push({
      code: 'base_unpaid',
      label: 'Base Wedding payment must be verified before publishing.',
      target: 'billing',
      actionLabel: 'Go to Billing & Features',
    });
  }

  if (!input.publishedDesignVersionId || !input.publishedDesign) {
    blockers.push({
      code: 'missing_design',
      label: 'Publish a Design Version in the Design Canvas before going live.',
      target: 'designs',
      actionLabel: 'Open Designs',
    });
  } else {
    if (
      input.publishedDesign.tier === 'exclusive' &&
      input.publishedDesign.exclusiveBillingStatus !== 'paid'
    ) {
      blockers.push({
        code: 'exclusive_unpaid',
        label: 'Exclusive Design upgrade must be verified before publishing.',
        target: 'billing',
        actionLabel: 'Pay Exclusive Upgrade',
      });
    }

    if (input.publishedDesign.studioDesignLocked) {
      blockers.push({
        code: 'studio_unpaid',
        label: 'Paid Studio Design unlock must be verified before publishing.',
        target: 'billing',
        actionLabel: 'Unlock Studio Design',
      });
    }
  }

  return {
    canPublish: blockers.length === 0,
    blockers,
  };
}

type DashboardBannerInput = {
  status: string;
  isPaid: boolean;
  hasPendingOrder: boolean;
  unpaidDeltaCount: number;
};

export function getDashboardBanner(input: DashboardBannerInput): string | null {
  if (input.hasPendingOrder) {
    return input.status === 'published'
      ? 'Your wedding is live! Add-on payment awaiting verification — new add-ons stay hidden until verified.'
      : 'Payment awaiting verification';
  }

  if (input.status === 'published' && input.unpaidDeltaCount > 0) {
    const noun = input.unpaidDeltaCount === 1 ? 'add-on' : 'add-ons';
    return `Your wedding is live! You have ${input.unpaidDeltaCount} unpaid ${noun} hidden until verified.`;
  }

  if (!input.isPaid && input.status === 'draft') {
    return 'Draft · Payment required before publishing';
  }

  return null;
}
