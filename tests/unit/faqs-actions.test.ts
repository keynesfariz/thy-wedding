import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteFaqInputSchema,
  faqItemInputSchema,
  reorderFaqInputSchema,
} from '@/lib/content/faq-schema';

const { mockGetWedding, mockRpc, mockInvalidateImmediate } = vi.hoisted(() => ({
  mockGetWedding: vi.fn(),
  mockRpc: vi.fn(),
  mockInvalidateImmediate: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  getWedding: mockGetWedding,
}));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({ rpc: mockRpc })),
}));

vi.mock('@/lib/cache/tags', async () => {
  const actual =
    await vi.importActual<typeof import('@/lib/cache/tags')>(
      '@/lib/cache/tags',
    );
  return {
    ...actual,
    invalidateImmediate: mockInvalidateImmediate,
  };
});

import {
  deleteFaqItem,
  reorderFaqItems,
  saveFaqItem,
} from '@/lib/content/faq-actions';

const weddingId = '11111111-1111-4111-8111-111111111111';
const slug = 'raka-nadia';

beforeEach(() => {
  vi.clearAllMocks();
  mockGetWedding.mockResolvedValue({
    wedding: { id: weddingId, slug },
    role: 'editor',
  });
});

describe('faqItemInputSchema', () => {
  it('trims required fields and normalizes blank category to null', () => {
    const id = crypto.randomUUID();
    const occasionId = crypto.randomUUID();
    const parsed = faqItemInputSchema.parse({
      id,
      question: '  What should we wear?  ',
      answer: '  Cocktail attire.  ',
      category: '   ',
      occasion_id: occasionId,
      expectedUpdatedAt: '2026-12-28T07:00:00.000Z',
    });

    expect(parsed).toEqual({
      id,
      question: 'What should we wear?',
      answer: 'Cocktail attire.',
      category: null,
      occasion_id: occasionId,
      expectedUpdatedAt: '2026-12-28T07:00:00.000Z',
    });
  });

  it('rejects empty question, empty answer, overlong fields, and invalid occasion_id', () => {
    const valid = {
      question: 'When does dinner start?',
      answer: 'At 7 PM.',
      category: 'Schedule',
      occasion_id: null,
      expectedUpdatedAt: null,
    };

    expect(
      faqItemInputSchema.safeParse({ ...valid, question: '   ' }).success,
    ).toBe(false);
    expect(
      faqItemInputSchema.safeParse({ ...valid, question: 'q'.repeat(301) })
        .success,
    ).toBe(false);
    expect(faqItemInputSchema.safeParse({ ...valid, answer: '' }).success).toBe(
      false,
    );
    expect(
      faqItemInputSchema.safeParse({ ...valid, answer: 'a'.repeat(2001) })
        .success,
    ).toBe(false);
    expect(
      faqItemInputSchema.safeParse({ ...valid, category: 'c'.repeat(81) })
        .success,
    ).toBe(false);
    expect(
      faqItemInputSchema.safeParse({ ...valid, occasion_id: 'not-a-uuid' })
        .success,
    ).toBe(false);
  });
});

describe('deleteFaqInputSchema and reorderFaqInputSchema', () => {
  it('validates delete input and rejects duplicate reorder ids', () => {
    const id = crypto.randomUUID();
    expect(
      deleteFaqInputSchema.parse({
        id,
        expectedUpdatedAt: '2026-12-28T07:00:00.000Z',
      }),
    ).toEqual({
      id,
      expectedUpdatedAt: '2026-12-28T07:00:00.000Z',
    });

    expect(reorderFaqInputSchema.safeParse([id, id]).success).toBe(false);
    expect(reorderFaqInputSchema.safeParse([id]).success).toBe(true);
  });
});

describe('saveFaqItem', () => {
  it('returns field validation errors without calling RPC or invalidating cache', async () => {
    const result = await saveFaqItem(weddingId, {
      question: '  ',
      answer: '',
      category: null,
      occasion_id: null,
      expectedUpdatedAt: null,
    });

    expect(result).toMatchObject({
      ok: false,
      code: 'validation',
      fieldErrors: {
        question: 'Enter a question.',
        answer: 'Enter an answer.',
      },
    });
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockInvalidateImmediate).not.toHaveBeenCalled();
  });

  it('persists one FAQ via upsert_faq_item and invalidates wedding cache tags', async () => {
    const occasionId = crypto.randomUUID();
    const created = {
      id: crypto.randomUUID(),
      question: 'Is parking free?',
      answer: 'Yes, valet is complimentary.',
      category: 'Logistics',
      occasion_id: occasionId,
      sort_order: 2,
      updated_at: '2026-12-28T08:00:00.000Z',
    };
    mockRpc.mockResolvedValue({ data: [created], error: null });

    const result = await saveFaqItem(weddingId, {
      question: ' Is parking free? ',
      answer: ' Yes, valet is complimentary. ',
      category: ' Logistics ',
      occasion_id: occasionId,
      expectedUpdatedAt: null,
    });

    expect(mockGetWedding).toHaveBeenCalledWith(weddingId);
    expect(mockRpc).toHaveBeenCalledWith('upsert_faq_item', {
      p_wedding_id: weddingId,
      p_id: null,
      p_question: 'Is parking free?',
      p_answer: 'Yes, valet is complimentary.',
      p_category: 'Logistics',
      p_occasion_id: occasionId,
      p_expected_updated_at: null,
    });
    expect(mockInvalidateImmediate).toHaveBeenCalledWith([
      `wedding:${weddingId}`,
      `wedding-slug:${slug}`,
    ]);
    expect(result).toEqual({ ok: true, item: created });
  });

  it('maps stale conflict, invalid occasion scope, and duplicate errors cleanly', async () => {
    const id = crypto.randomUUID();
    const base = {
      id,
      question: 'When?',
      answer: 'At noon.',
      category: null,
      occasion_id: null,
      expectedUpdatedAt: '2026-12-28T07:00:00.000Z',
    };

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'FAQ conflict' },
    });
    expect(await saveFaqItem(weddingId, base)).toMatchObject({
      ok: false,
      code: 'conflict',
    });

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'Invalid occasion scope' },
    });
    expect(await saveFaqItem(weddingId, base)).toMatchObject({
      ok: false,
      code: 'invalid_scope',
      fieldErrors: { occasion_id: expect.any(String) },
    });

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'FAQ already exists' },
    });
    expect(await saveFaqItem(weddingId, base)).toMatchObject({
      ok: false,
      code: 'duplicate',
    });

    expect(mockInvalidateImmediate).not.toHaveBeenCalled();
  });
});

describe('deleteFaqItem and reorderFaqItems', () => {
  it('deletes a single FAQ and invalidates cache tags', async () => {
    const id = crypto.randomUUID();
    mockRpc.mockResolvedValue({ data: null, error: null });

    const result = await deleteFaqItem(weddingId, {
      id,
      expectedUpdatedAt: '2026-12-28T07:00:00.000Z',
    });

    expect(mockRpc).toHaveBeenCalledWith('delete_faq_item', {
      p_wedding_id: weddingId,
      p_id: id,
      p_expected_updated_at: '2026-12-28T07:00:00.000Z',
    });
    expect(mockInvalidateImmediate).toHaveBeenCalledWith([
      `wedding:${weddingId}`,
      `wedding-slug:${slug}`,
    ]);
    expect(result).toEqual({ ok: true });
  });

  it('returns conflict when deleting a stale FAQ', async () => {
    const id = crypto.randomUUID();
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: 'FAQ conflict' },
    });

    expect(
      await deleteFaqItem(weddingId, {
        id,
        expectedUpdatedAt: '2026-12-28T07:00:00.000Z',
      }),
    ).toMatchObject({ ok: false, code: 'conflict' });
    expect(mockInvalidateImmediate).not.toHaveBeenCalled();
  });

  it('reorders FAQs and handles stale order conflicts', async () => {
    const ids = [crypto.randomUUID(), crypto.randomUUID()];
    mockRpc.mockResolvedValueOnce({ data: null, error: null });

    expect(await reorderFaqItems(weddingId, ids)).toEqual({ ok: true });
    expect(mockRpc).toHaveBeenCalledWith('reorder_faqs', {
      p_wedding_id: weddingId,
      p_ids: ids,
    });
    expect(mockInvalidateImmediate).toHaveBeenCalledWith([
      `wedding:${weddingId}`,
      `wedding-slug:${slug}`,
    ]);

    mockInvalidateImmediate.mockClear();
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'FAQ order changed' },
    });
    expect(await reorderFaqItems(weddingId, ids)).toMatchObject({
      ok: false,
      code: 'conflict',
    });
    expect(mockInvalidateImmediate).not.toHaveBeenCalled();
  });
});
