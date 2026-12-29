import { sortOccasions } from '@/lib/events/order';
import type {
  GuestFilters,
  GuestRecord,
  MealOptionSummary,
  OccasionSummary,
} from './types';

export interface GuestKpis {
  invitedParties: number;
  attendingPax: number;
  declinedParties: number;
  pendingParties: number;
}

interface MealBreakdownItem {
  mealOptionId: string;
  label: string;
  quantity: number;
}

export interface OccasionBreakdown {
  occasionId: string;
  title: string;
  invitedParties: number;
  attendingParties: number;
  attendingPax: number;
  declinedParties: number;
  pendingParties: number;
  maxPaxTotal: number;
  meals: MealBreakdownItem[];
}

export type GuestRsvpStatus = 'attending' | 'declined' | 'pending';

export type GuestKpiInput = {
  rsvps: readonly {
    status: GuestRsvpStatus;
    attending_pax: number | null;
    max_pax: number;
  }[];
};

interface GuestStatusSummary {
  status: GuestRsvpStatus;
  unansweredCount: number;
  isPartial: boolean;
}

function guestOverallStatus(guest: GuestKpiInput): GuestRsvpStatus {
  if (guest.rsvps.some((r) => r.status === 'attending')) return 'attending';
  if (
    guest.rsvps.length > 0 &&
    guest.rsvps.every((r) => r.status === 'declined')
  ) {
    return 'declined';
  }
  return 'pending';
}

export function resolveGuestStatus(
  guest: GuestRecord,
  occasionId = 'all',
): GuestStatusSummary {
  if (occasionId !== 'all') {
    const rsvp = guest.rsvps.find((r) => r.occasion_id === occasionId);
    return {
      status: rsvp?.status ?? 'pending',
      unansweredCount: 0,
      isPartial: false,
    };
  }
  const unansweredCount = guest.rsvps.filter(
    (r) => r.status === 'pending',
  ).length;
  const answeredCount = guest.rsvps.length - unansweredCount;
  return {
    status: guestOverallStatus(guest),
    unansweredCount,
    isPartial: answeredCount > 0 && unansweredCount > 0,
  };
}

export function formatRsvpStatusLabel(status: GuestRsvpStatus): string {
  if (status === 'attending') return 'Attending';
  if (status === 'declined') return 'Declined';
  return 'Awaiting RSVP';
}

export function formatGuestStatusLabel(summary: GuestStatusSummary): string {
  const base = formatRsvpStatusLabel(summary.status);
  if (!summary.isPartial) return base;
  const noun = summary.unansweredCount === 1 ? 'Event' : 'Events';
  return `${base} · ${summary.unansweredCount} ${noun} unanswered`;
}

export function computeGuestKpis(guests: readonly GuestKpiInput[]): GuestKpis {
  let attendingPax = 0;
  let declinedParties = 0;
  let pendingParties = 0;

  for (const guest of guests) {
    const status = guestOverallStatus(guest);
    if (status === 'attending') {
      const maxAttending = guest.rsvps.reduce(
        (best, r) =>
          r.status === 'attending'
            ? Math.max(best, r.attending_pax ?? 0)
            : best,
        0,
      );
      attendingPax += maxAttending;
    } else if (status === 'declined') {
      declinedParties += 1;
    } else {
      pendingParties += 1;
    }
  }

  return {
    invitedParties: guests.length,
    attendingPax,
    declinedParties,
    pendingParties,
  };
}

function addMealCounts(
  mealCounts: Map<string, number>,
  meals: Array<{ meal_option_id: string; quantity: number }>,
): void {
  for (const selection of meals) {
    mealCounts.set(
      selection.meal_option_id,
      (mealCounts.get(selection.meal_option_id) ?? 0) + selection.quantity,
    );
  }
}

function tallyOccasion(
  guests: GuestRecord[],
  occasion: OccasionSummary,
  options: MealOptionSummary[],
): OccasionBreakdown {
  const counts = { attending: 0, declined: 0, pending: 0 };
  let attendingPax = 0;
  let maxPaxTotal = 0;
  const mealCounts = new Map<string, number>(options.map((m) => [m.id, 0]));

  for (const guest of guests) {
    const rsvp = guest.rsvps.find((r) => r.occasion_id === occasion.id);
    if (!rsvp) continue;
    counts[rsvp.status] += 1;
    maxPaxTotal += rsvp.max_pax;
    if (rsvp.status === 'attending') {
      attendingPax += rsvp.attending_pax ?? 0;
      addMealCounts(mealCounts, rsvp.meals);
    }
  }

  return {
    occasionId: occasion.id,
    title: occasion.title,
    invitedParties: counts.attending + counts.declined + counts.pending,
    attendingParties: counts.attending,
    attendingPax,
    declinedParties: counts.declined,
    pendingParties: counts.pending,
    maxPaxTotal,
    meals: options.map((opt) => ({
      mealOptionId: opt.id,
      label: opt.label,
      quantity: mealCounts.get(opt.id) ?? 0,
    })),
  };
}

export function computeOccasionBreakdown(
  guests: GuestRecord[],
  occasions: OccasionSummary[],
  mealOptions: MealOptionSummary[],
): OccasionBreakdown[] {
  return sortOccasions(occasions).map((occasion) => {
    const options = mealOptions.filter((m) => m.occasion_id === occasion.id);
    return tallyOccasion(guests, occasion, options);
  });
}

function matchesSearch(guest: GuestRecord, query: string): boolean {
  if (!query) return true;
  const needle = query.toLowerCase();
  const inName = guest.display_name.toLowerCase().includes(needle);
  const inPhone = (guest.phone ?? '').toLowerCase().includes(needle);
  return inName || inPhone;
}

function matchesSent(guest: GuestRecord, sent: GuestFilters['sent']): boolean {
  if (sent === 'all') return true;
  return sent === 'sent'
    ? guest.invitation_sent_at !== null
    : guest.invitation_sent_at === null;
}

function matchesOccasionAndStatus(
  guest: GuestRecord,
  occasionId: string,
  status: GuestFilters['status'],
): boolean {
  if (occasionId !== 'all') {
    const rsvp = guest.rsvps.find((r) => r.occasion_id === occasionId);
    if (!rsvp) return false;
    return status === 'all' || rsvp.status === status;
  }
  return status === 'all' || guestOverallStatus(guest) === status;
}

export function filterGuests(
  guests: GuestRecord[],
  filters: GuestFilters,
): GuestRecord[] {
  const search = filters.search.trim();
  return guests.filter((guest) => {
    if (!matchesSearch(guest, search)) return false;
    if (filters.group && guest.group_label !== filters.group) {
      return false;
    }
    if (!matchesSent(guest, filters.sent)) return false;
    return matchesOccasionAndStatus(guest, filters.occasionId, filters.status);
  });
}
