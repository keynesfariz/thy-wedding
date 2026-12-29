import type { GuestOccasionRsvp, MealOption } from '@/lib/invitation/model';

interface RetainedMealSelection {
  id: string;
  label: string;
  quantity: number;
}

export interface OccasionDraft {
  occasionId: string;
  title: string;
  maxPax: number;
  status: 'pending' | 'attending' | 'declined';
  attendingPax: number;
  dietaryNotes: string;
  mealOptions: MealOption[];
  mealQuantities: Record<string, number>;
  inactiveSelections: RetainedMealSelection[];
}

function buildInactiveSelections(
  response: GuestOccasionRsvp,
  mealOptions: MealOption[],
): RetainedMealSelection[] {
  const activeIds = new Set(mealOptions.map((m) => m.id));
  return (response.meal_selections ?? [])
    .filter((sel) => !activeIds.has(sel.meal_option_id) && sel.quantity > 0)
    .map((sel) => ({
      id: sel.meal_option_id,
      label: sel.label ?? sel.meal_option_id,
      quantity: sel.quantity,
    }));
}

function buildInitialMealQuantities(
  response: GuestOccasionRsvp,
  mealOptions: MealOption[],
): Record<string, number> {
  const activeIds = new Set(mealOptions.map((m) => m.id));
  const mealQuantities: Record<string, number> = {};
  for (const sel of response.meal_selections ?? []) {
    if (activeIds.has(sel.meal_option_id) && sel.quantity > 0) {
      mealQuantities[sel.meal_option_id] = sel.quantity;
    }
  }
  return mealQuantities;
}

function toOccasionDraft(
  occasion: { id: string; title: string },
  response: GuestOccasionRsvp,
): OccasionDraft {
  const mealOptions = response.meal_options ?? [];
  const status =
    response.status === 'attending' || response.status === 'declined'
      ? response.status
      : 'pending';
  return {
    occasionId: occasion.id,
    title: occasion.title,
    maxPax: response.max_pax,
    status,
    attendingPax: Math.min(
      Math.max(response.attending_pax ?? 1, 1),
      response.max_pax,
    ),
    dietaryNotes: response.dietary_notes ?? '',
    mealOptions,
    mealQuantities: buildInitialMealQuantities(response, mealOptions),
    inactiveSelections: buildInactiveSelections(response, mealOptions),
  };
}

export function buildInitialDrafts(
  occasions: { id: string; title: string }[],
  responses: GuestOccasionRsvp[],
): OccasionDraft[] {
  const byOccasion = new Map(responses.map((r) => [r.occasion_id, r]));
  return occasions.flatMap((occasion) => {
    const response = byOccasion.get(occasion.id);
    return response ? [toOccasionDraft(occasion, response)] : [];
  });
}

export function totalSelectedMeals(quantities: Record<string, number>): number {
  return Object.values(quantities).reduce((sum, qty) => sum + qty, 0);
}

function clampMealQuantities(
  quantities: Record<string, number>,
  options: MealOption[],
  targetPax: number,
): Record<string, number> {
  if (options.length === 0) return {};
  if (targetPax === 1) {
    const firstSelected = options.find((opt) => (quantities[opt.id] ?? 0) > 0);
    return firstSelected ? { [firstSelected.id]: 1 } : {};
  }

  const next: Record<string, number> = {};
  let remaining = targetPax;
  for (const opt of options) {
    const current = quantities[opt.id] ?? 0;
    if (current > 0 && remaining > 0) {
      const kept = Math.min(current, remaining);
      next[opt.id] = kept;
      remaining -= kept;
    }
  }
  return next;
}

export function setDraftStatus(
  draft: OccasionDraft,
  status: 'attending' | 'declined',
): OccasionDraft {
  if (status === 'declined') {
    return { ...draft, status: 'declined', mealQuantities: {} };
  }
  const pax = Math.min(Math.max(draft.attendingPax, 1), draft.maxPax);
  return {
    ...draft,
    status: 'attending',
    attendingPax: pax,
    mealQuantities: clampMealQuantities(
      draft.mealQuantities,
      draft.mealOptions,
      pax,
    ),
  };
}

export function setDraftPax(
  draft: OccasionDraft,
  nextPax: number,
): OccasionDraft {
  const clamped = Math.min(Math.max(nextPax, 1), draft.maxPax);
  return {
    ...draft,
    attendingPax: clamped,
    mealQuantities: clampMealQuantities(
      draft.mealQuantities,
      draft.mealOptions,
      clamped,
    ),
  };
}

export function selectSingleMeal(
  draft: OccasionDraft,
  mealOptionId: string,
): OccasionDraft {
  return {
    ...draft,
    mealQuantities: { [mealOptionId]: 1 },
  };
}

export function adjustMealQuantity(
  draft: OccasionDraft,
  mealOptionId: string,
  delta: number,
): OccasionDraft {
  const current = draft.mealQuantities[mealOptionId] ?? 0;
  const currentSum = totalSelectedMeals(draft.mealQuantities);
  const next = current + delta;

  if (next < 0) return draft;
  if (delta > 0 && currentSum + delta > draft.attendingPax) return draft;

  const mealQuantities = { ...draft.mealQuantities };
  if (next === 0) {
    delete mealQuantities[mealOptionId];
  } else {
    mealQuantities[mealOptionId] = next;
  }
  return { ...draft, mealQuantities };
}

export function validateDrafts(
  drafts: OccasionDraft[],
): 'ok' | 'incomplete_status' | 'meal_sum_mismatch' {
  for (const draft of drafts) {
    if (draft.status === 'pending') return 'incomplete_status';
    if (draft.status === 'attending' && draft.mealOptions.length > 0) {
      if (totalSelectedMeals(draft.mealQuantities) !== draft.attendingPax) {
        return 'meal_sum_mismatch';
      }
    }
  }
  return 'ok';
}

export function toSubmitResponses(drafts: OccasionDraft[]) {
  return drafts.map((draft) => {
    const isAttending = draft.status === 'attending';
    const mealSelections = isAttending
      ? draft.mealOptions
          .filter((opt) => (draft.mealQuantities[opt.id] ?? 0) > 0)
          .map((opt) => ({
            mealOptionId: opt.id,
            quantity: draft.mealQuantities[opt.id],
          }))
      : [];

    const trimmedNotes = draft.dietaryNotes.trim();
    return {
      occasionId: draft.occasionId,
      status: draft.status as 'attending' | 'declined',
      attendingPax: isAttending ? draft.attendingPax : null,
      dietaryNotes: trimmedNotes.length > 0 ? trimmedNotes : null,
      mealSelections,
    };
  });
}
