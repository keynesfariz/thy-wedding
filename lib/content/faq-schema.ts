import { z } from 'zod';

const requiredQuestion = z
  .string()
  .trim()
  .min(1, 'Enter a question.')
  .max(300, 'Question must be 300 characters or fewer.');

const requiredAnswer = z
  .string()
  .trim()
  .min(1, 'Enter an answer.')
  .max(2000, 'Answer must be 2,000 characters or fewer.');

const optionalCategory = z
  .string()
  .trim()
  .max(80, 'Category must be 80 characters or fewer.')
  .nullish()
  .transform((value) => (value && value.length > 0 ? value : null));

export const faqItemInputSchema = z.strictObject({
  id: z.uuid().optional(),
  question: requiredQuestion,
  answer: requiredAnswer,
  category: optionalCategory,
  occasion_id: z.uuid('Select a valid event.').nullable(),
  expectedUpdatedAt: z.string().min(1).nullable(),
});

export const deleteFaqInputSchema = z.strictObject({
  id: z.uuid(),
  expectedUpdatedAt: z.string().min(1).nullable(),
});

export const reorderFaqInputSchema = z
  .array(z.uuid())
  .refine((ids) => new Set(ids).size === ids.length, 'Duplicate FAQ IDs.');

export type FaqFieldKey = 'question' | 'answer' | 'category' | 'occasion_id';

export type FaqFieldErrors = Partial<Record<FaqFieldKey, string>>;

export type FaqRecord = {
  id: string;
  question: string;
  answer: string;
  category: string | null;
  occasion_id: string | null;
  sort_order: number;
  updated_at: string;
};
