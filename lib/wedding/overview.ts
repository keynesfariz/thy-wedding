import type { PublishReadiness } from '@/lib/billing/publish-readiness';
import { isFutureStart } from '@/lib/events/countdown';
import { computeGuestKpis } from '@/lib/guests/summary';
import type { GuestRecord } from '@/lib/guests/types';
import { wishesQueueHref } from '@/lib/wishes/queue';

export type OverviewMetric = {
  id: 'guest_parties' | 'attending_people' | 'awaiting_rsvp' | 'wishes_pending';
  label: string;
  value: number;
  unit: string;
  href: string;
};

type OverviewMetricsInput = {
  weddingId: string;
  smartRsvpEnabled: boolean;
  wishesEnabled: boolean;
  guests: GuestRecord[];
  pendingWishesCount: number;
};

export function buildOverviewMetrics(
  input: OverviewMetricsInput,
): OverviewMetric[] {
  const base = `/dashboard/weddings/${input.weddingId}`;
  const metrics: OverviewMetric[] = [];

  if (input.smartRsvpEnabled) {
    const kpis = computeGuestKpis(input.guests);
    metrics.push(
      {
        id: 'guest_parties',
        label: 'Guest parties',
        value: kpis.invitedParties,
        unit: kpis.invitedParties === 1 ? 'party' : 'parties',
        href: `${base}/guests`,
      },
      {
        id: 'attending_people',
        label: 'Attending people',
        value: kpis.attendingPax,
        unit: kpis.attendingPax === 1 ? 'person' : 'people',
        href: `${base}/guests?status=attending`,
      },
      {
        id: 'awaiting_rsvp',
        label: 'Awaiting RSVP',
        value: kpis.pendingParties,
        unit: kpis.pendingParties === 1 ? 'party' : 'parties',
        href: `${base}/guests?status=pending`,
      },
    );
  }

  if (input.wishesEnabled) {
    metrics.push({
      id: 'wishes_pending',
      label: 'Wishes awaiting approval',
      value: input.pendingWishesCount,
      unit: input.pendingWishesCount === 1 ? 'Wish' : 'Wishes',
      href: wishesQueueHref(input.weddingId, 'pending'),
    });
  }

  return metrics;
}

export function formatCountdownRemaining(
  startAt: string,
  nowMs: number,
): string | null {
  if (!isFutureStart(startAt, nowMs)) return null;
  const totalMinutes = Math.floor((Date.parse(startAt) - nowMs) / 60_000);
  if (totalMinutes < 1) return '< 1m';

  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export type OptionalSetupStatus = {
  coupleDetails: boolean;
  primaryEvent: boolean;
};

type ReadinessBlockerItem = {
  code: string;
  label: string;
  href: string;
  actionLabel: string;
};

type CompletedCheckItem = {
  id: string;
  label: string;
};

type OptionalSetupItem = {
  id: 'couple_details' | 'primary_event';
  label: string;
  done: boolean;
  href: string;
  actionLabel: string;
};

export type ReadinessSections = {
  blockers: ReadinessBlockerItem[];
  completedRequired: CompletedCheckItem[];
  optionalSetup: OptionalSetupItem[];
};

export function buildReadinessSections(input: {
  weddingId: string;
  readiness: PublishReadiness;
  optionalSetup: OptionalSetupStatus;
}): ReadinessSections {
  const base = `/dashboard/weddings/${input.weddingId}`;
  const blockerCodes = new Set(input.readiness.blockers.map((b) => b.code));

  const blockers: ReadinessBlockerItem[] = input.readiness.blockers.map(
    (b) => ({
      code: b.code,
      label: b.label,
      href: `${base}/${b.target}`,
      actionLabel: b.actionLabel,
    }),
  );

  const completedRequired: CompletedCheckItem[] = [];
  if (!blockerCodes.has('base_unpaid')) {
    completedRequired.push({
      id: 'base_paid',
      label: 'Base payment verified',
    });
  }
  if (!blockerCodes.has('missing_design')) {
    completedRequired.push({
      id: 'design_ready',
      label: 'Published Design Version',
    });
  }

  const optionalSetup: OptionalSetupItem[] = [
    {
      id: 'couple_details',
      label: 'Couple details',
      done: input.optionalSetup.coupleDetails,
      href: `${base}/partners`,
      actionLabel: 'Edit Partners',
    },
    {
      id: 'primary_event',
      label: 'Primary Event',
      done: input.optionalSetup.primaryEvent,
      href: `${base}/events`,
      actionLabel: 'Choose Event',
    },
  ];

  return { blockers, completedRequired, optionalSetup };
}
