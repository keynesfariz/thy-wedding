import { z } from 'zod';

const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value ? value : null));

const occasionAssignmentSchema = z.strictObject({
  occasion_id: z.uuid(),
  max_pax: z.int().min(1).max(20),
});

export const guestInputSchema = z.strictObject({
  display_name: z.string().trim().min(1, 'Name is required').max(120),
  phone: optionalTrimmed(40),
  group_label: optionalTrimmed(60),
  occasions: z
    .array(occasionAssignmentSchema)
    .refine(
      (rows) => new Set(rows.map((r) => r.occasion_id)).size === rows.length,
      'Duplicate Occasion assignment',
    ),
});

export const importBatchSchema = z
  .array(guestInputSchema)
  .min(1, 'At least one valid guest row is required')
  .max(500, 'Import at most 500 guests per batch');

export const whatsappTemplateSchema = z
  .string()
  .trim()
  .max(2000, 'WhatsApp template must be 2,000 characters or fewer');

export const markSentSchema = z.strictObject({
  guestId: z.uuid(),
  sent: z.boolean(),
});
