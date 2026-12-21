import { z } from 'zod';

const UUID_REGEX =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const uuidString = z.string().regex(UUID_REGEX);

const mealSelectionSchema = z.object({
  mealOptionId: uuidString,
  quantity: z.number().int().min(1).max(20),
});

const rsvpResponseItemSchema = z.object({
  occasionId: uuidString,
  status: z.enum(['attending', 'declined']),
  attendingPax: z.number().int().min(1).max(20).nullable().optional(),
  dietaryNotes: z.string().max(500).nullable().optional(),
  mealSelections: z.array(mealSelectionSchema).max(50).optional(),
});

export const rsvpEnvelopeSchema = z.object({
  slug: z.string().trim().min(1).max(120),
  rsvpToken: z.string().min(1).max(64),
  locale: z.enum(['en', 'id']).optional(),
});

export const rsvpResponsesSchema = z
  .array(rsvpResponseItemSchema)
  .min(1)
  .max(50);

type RsvpResponseInput = z.infer<typeof rsvpResponseItemSchema>;

function sanitizeDietaryNotes(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value
    .replace(/[\p{Cc}\p{Cf}]/gu, (ch) => (ch === '\n' ? '\n' : ''))
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}

export function toRpcResponsesPayload(responses: RsvpResponseInput[]) {
  return responses.map((item) => ({
    occasion_id: item.occasionId,
    status: item.status,
    attending_pax:
      item.status === 'attending' ? (item.attendingPax ?? null) : null,
    dietary_notes: sanitizeDietaryNotes(item.dietaryNotes),
    meal_selections:
      item.status === 'attending'
        ? (item.mealSelections ?? []).map((m) => ({
            meal_option_id: m.mealOptionId,
            quantity: m.quantity,
          }))
        : [],
  }));
}
