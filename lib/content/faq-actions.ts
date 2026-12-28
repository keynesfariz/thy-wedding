'use server';
import { getWedding } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { cacheTags, invalidateImmediate } from '@/lib/cache/tags';
import {
  deleteFaqInputSchema,
  faqItemInputSchema,
  reorderFaqInputSchema,
  type FaqFieldErrors,
  type FaqFieldKey,
  type FaqRecord,
} from './faq-schema';
import type { z } from 'zod';

type SaveFaqResult =
  | { ok: true; item: FaqRecord }
  | {
      ok: false;
      code: 'validation' | 'conflict' | 'invalid_scope' | 'duplicate' | 'error';
      message: string;
      fieldErrors?: FaqFieldErrors;
    };

type FaqMutationResult =
  | { ok: true }
  | { ok: false; code: 'validation' | 'conflict' | 'error'; message: string };

const FIELD_KEYS = new Set<FaqFieldKey>([
  'question',
  'answer',
  'category',
  'occasion_id',
]);

function extractFieldErrors(error: z.ZodError): FaqFieldErrors {
  const fieldErrors: FaqFieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === 'string' && FIELD_KEYS.has(key as FaqFieldKey)) {
      const fieldKey = key as FaqFieldKey;
      fieldErrors[fieldKey] ??= issue.message;
    }
  }
  return fieldErrors;
}

function mapSaveRpcError(message: string): SaveFaqResult {
  if (message.includes('FAQ conflict')) {
    return {
      ok: false,
      code: 'conflict',
      message:
        'This FAQ was changed or deleted by someone else. Your draft is preserved — refresh to review the latest list before saving again.',
    };
  }
  if (message.includes('Invalid occasion scope')) {
    const scopeMessage =
      'The selected Event is no longer available for this wedding. Choose another audience and save again.';
    return {
      ok: false,
      code: 'invalid_scope',
      message: scopeMessage,
      fieldErrors: { occasion_id: scopeMessage },
    };
  }
  if (message.includes('FAQ already exists')) {
    return {
      ok: false,
      code: 'duplicate',
      message:
        'This FAQ was already saved. Refresh to see the latest list before making further edits.',
    };
  }
  return {
    ok: false,
    code: 'error',
    message:
      'Unable to save this FAQ. Your draft is still here — check your connection and try again.',
  };
}

function invalidateFaqCache(weddingId: string, slug: string) {
  invalidateImmediate([
    cacheTags.wedding(weddingId),
    cacheTags.weddingSlug(slug),
  ]);
}

export async function saveFaqItem(
  weddingId: string,
  input: unknown,
): Promise<SaveFaqResult> {
  const { wedding } = await getWedding(weddingId);
  const parsed = faqItemInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: 'validation',
      message: 'Fix the highlighted fields and save again.',
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const db = await createSupabaseServerClient();
  const { data, error } = await db.rpc('upsert_faq_item', {
    p_wedding_id: weddingId,
    p_id: parsed.data.id ?? null,
    p_question: parsed.data.question,
    p_answer: parsed.data.answer,
    p_category: parsed.data.category,
    p_occasion_id: parsed.data.occasion_id,
    p_expected_updated_at: parsed.data.expectedUpdatedAt,
  });

  if (error) {
    return mapSaveRpcError(error.message);
  }

  const saved = Array.isArray(data) ? data[0] : data;
  if (!saved) {
    return mapSaveRpcError('Missing saved FAQ');
  }

  invalidateFaqCache(weddingId, wedding.slug);
  return { ok: true, item: saved };
}

export async function deleteFaqItem(
  weddingId: string,
  input: unknown,
): Promise<FaqMutationResult> {
  const { wedding } = await getWedding(weddingId);
  const parsed = deleteFaqInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: 'validation',
      message: 'Unable to delete this FAQ. Refresh and try again.',
    };
  }

  const db = await createSupabaseServerClient();
  const { error } = await db.rpc('delete_faq_item', {
    p_wedding_id: weddingId,
    p_id: parsed.data.id,
    p_expected_updated_at: parsed.data.expectedUpdatedAt,
  });

  if (error) {
    if (error.message.includes('FAQ conflict')) {
      return {
        ok: false,
        code: 'conflict',
        message:
          'This FAQ was already changed or removed by someone else. Refresh to see the latest list.',
      };
    }
    return {
      ok: false,
      code: 'error',
      message: 'Unable to delete this FAQ. Try again or refresh the page.',
    };
  }

  invalidateFaqCache(weddingId, wedding.slug);
  return { ok: true };
}

export async function reorderFaqItems(
  weddingId: string,
  ids: unknown,
): Promise<FaqMutationResult> {
  const { wedding } = await getWedding(weddingId);
  const parsed = reorderFaqInputSchema.safeParse(ids);
  if (!parsed.success) {
    return {
      ok: false,
      code: 'validation',
      message: 'Unable to save FAQ order. Refresh and try again.',
    };
  }

  const db = await createSupabaseServerClient();
  const { error } = await db.rpc('reorder_faqs', {
    p_wedding_id: weddingId,
    p_ids: parsed.data,
  });

  if (error) {
    if (error.message.includes('FAQ order changed')) {
      return {
        ok: false,
        code: 'conflict',
        message:
          'FAQs were added or removed elsewhere. Refresh to reorder the latest list.',
      };
    }
    return {
      ok: false,
      code: 'error',
      message: 'Unable to save FAQ order. Previous order restored.',
    };
  }

  invalidateFaqCache(weddingId, wedding.slug);
  return { ok: true };
}
