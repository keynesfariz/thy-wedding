import { expect, it, vi } from 'vitest';

const { visibleDetailsMock } = vi.hoisted(() => ({
  visibleDetailsMock: vi.fn(),
}));

vi.mock('@/lib/invitation/details', () => ({
  visibleDetails: visibleDetailsMock,
  eventPhotos: () => [],
  mediaUrls: async () => ({}),
}));

vi.mock('@/lib/invitation/token', () => ({
  resolveScopedToken: async ({
    lookup,
  }: {
    lookup: () => Promise<unknown>;
  }) => ({ ok: true, value: await lookup() }),
}));

import { personalize, sanitizeName } from '@/lib/invitation/guest';
import type { WeddingInvitationViewModel as Wedding } from '@/lib/invitation/model';

it('strips hidden characters and limits greetings by Unicode code point', () => {
  expect(sanitizeName('  \nA\u200b\u200c\u2060\u202eB\u0000 ')).toBe('AB');
  expect(sanitizeName('🌿'.repeat(81))).toBe('🌿'.repeat(80));
});

it('merges public and authorized private occasions chronologically while preserving FAQ sort order', async () => {
  const publicLate = {
    id: 'occ-public-late',
    title: 'Reception',
    start_at: '2030-05-01T12:00:00Z',
    sort_order: 0,
    visibility: 'public',
  };
  const privateEarly = {
    id: 'occ-private-early',
    title: 'Private Tea',
    start_at: '2030-05-01T08:00:00Z',
    sort_order: 5,
    visibility: 'invite_only',
  };
  const publicFaq = {
    id: 'faq-2',
    question: 'Parking',
    answer: 'Valet',
    category: null,
    occasion_id: null,
    sort_order: 2,
  };
  const privateFaq = {
    id: 'faq-1',
    question: 'Tea dress',
    answer: 'Traditional',
    category: null,
    occasion_id: 'occ-private-early',
    sort_order: 1,
  };

  visibleDetailsMock.mockResolvedValueOnce({
    name: 'Ayu',
    rsvps: [],
    occasions: [privateEarly],
    faqs: [privateFaq],
    primary_countdown_occasion_id: null,
  });

  const wedding = {
    id: 'wed-1',
    slug: 'demo',
    occasions: [publicLate],
    faqs: [publicFaq],
    media: {},
    primary_countdown_occasion_id: null,
  } as unknown as Wedding;

  const result = await personalize(
    wedding,
    { invite: 'Ab12Cd34Ef56' },
    async () => new Headers(),
  );

  expect(result?.wedding.occasions.map((o) => o.id)).toEqual([
    'occ-private-early',
    'occ-public-late',
  ]);
  expect(result?.wedding.faqs.map((f) => f.id)).toEqual(['faq-1', 'faq-2']);
});
