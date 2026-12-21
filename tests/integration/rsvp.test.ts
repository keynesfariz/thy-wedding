import { execFileSync } from 'node:child_process';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import {
  checkRateLimit,
  hashClientIp,
  resetInMemoryRateLimitStore,
} from '@/lib/rate-limit';
import { getPublishedWeddingBySlug } from '@/lib/invitation/public';
import { personalize } from '@/lib/invitation/guest';

vi.mock('next/cache', () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
}));

const local = JSON.parse(
  execFileSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8' }),
);
Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: local.API_URL,
  SUPABASE_SERVICE_ROLE_KEY: local.SERVICE_ROLE_KEY,
});

import { POST } from '@/app/api/guest/rsvp/route';

const db = createSupabaseAdminClient();
const version = '019c0000-0000-7000-8000-000000000101';
const randomToken = () => crypto.randomUUID().replaceAll('-', '').slice(0, 12);

const liveWeddingId = crypto.randomUUID();
const liveSlug = 'rsvp-int-' + liveWeddingId.slice(0, 8);
const otherWeddingId = crypto.randomUUID();
const otherSlug = 'rsvp-other-' + otherWeddingId.slice(0, 8);
const closedWeddingId = crypto.randomUUID();
const closedSlug = 'rsvp-closed-' + closedWeddingId.slice(0, 8);

const ceremonyId = crypto.randomUUID();
const dinnerId = crypto.randomUUID();
const closedOccasionId = crypto.randomUUID();

const beefId = crypto.randomUUID();
const salmonId = crypto.randomUUID();
const inactiveMealId = crypto.randomUUID();

const guestId = crypto.randomUUID();
const closedGuestId = crypto.randomUUID();
const guestToken = randomToken();
const crossToken = randomToken();
const closedToken = randomToken();

function postRsvp(body: unknown, ip: string) {
  return POST(
    new Request('http://localhost/api/guest/rsvp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-real-ip': ip,
      },
      body: JSON.stringify(body),
    }),
  );
}

beforeAll(async () => {
  await db
    .from('weddings')
    .insert([
      {
        id: liveWeddingId,
        slug: liveSlug,
        locale: 'id',
        status: 'published',
        is_paid: true,
        rsvp_deadline: '2035-01-01T00:00:00Z',
        published_design_version_id: version,
      },
      {
        id: otherWeddingId,
        slug: otherSlug,
        locale: 'en',
        status: 'published',
        is_paid: true,
        published_design_version_id: version,
      },
      {
        id: closedWeddingId,
        slug: closedSlug,
        locale: 'en',
        status: 'published',
        is_paid: true,
        rsvp_deadline: '2020-01-01T00:00:00Z',
        published_design_version_id: version,
      },
    ])
    .throwOnError();

  await db
    .from('wedding_features')
    .insert([
      {
        wedding_id: liveWeddingId,
        feature_key: 'smart_rsvp',
        is_paid_feature: true,
        enabled: true,
        billing_status: 'paid',
        sort_order: 1,
      },
      {
        wedding_id: closedWeddingId,
        feature_key: 'smart_rsvp',
        is_paid_feature: true,
        enabled: true,
        billing_status: 'paid',
        sort_order: 1,
      },
    ])
    .throwOnError();

  await db
    .from('occasions')
    .insert([
      {
        id: ceremonyId,
        wedding_id: liveWeddingId,
        title: 'Akad Nikah',
        start_at: '2035-05-01T02:00:00Z',
        sort_order: 0,
        visibility: 'public',
      },
      {
        id: dinnerId,
        wedding_id: liveWeddingId,
        title: 'Resepsi Malam',
        start_at: '2035-05-01T11:00:00Z',
        sort_order: 1,
        visibility: 'invite_only',
      },
      {
        id: closedOccasionId,
        wedding_id: closedWeddingId,
        title: 'Closed Dinner',
        start_at: '2035-05-01T11:00:00Z',
        sort_order: 0,
        visibility: 'public',
      },
    ])
    .throwOnError();

  await db
    .from('occasion_meal_options')
    .insert([
      {
        id: beefId,
        wedding_id: liveWeddingId,
        occasion_id: dinnerId,
        label: 'Beef Rendang',
        sort_order: 0,
        is_active: true,
      },
      {
        id: salmonId,
        wedding_id: liveWeddingId,
        occasion_id: dinnerId,
        label: 'Grilled Salmon',
        sort_order: 1,
        is_active: true,
      },
      {
        id: inactiveMealId,
        wedding_id: liveWeddingId,
        occasion_id: dinnerId,
        label: 'Old Menu',
        sort_order: 2,
        is_active: false,
      },
    ])
    .throwOnError();

  await db
    .from('guests')
    .insert([
      {
        id: guestId,
        wedding_id: liveWeddingId,
        display_name: 'Siti Rahma',
        rsvp_token: guestToken,
      },
      {
        id: crypto.randomUUID(),
        wedding_id: otherWeddingId,
        display_name: 'Other Guest',
        rsvp_token: crossToken,
      },
      {
        id: closedGuestId,
        wedding_id: closedWeddingId,
        display_name: 'Late Guest',
        rsvp_token: closedToken,
      },
    ])
    .throwOnError();

  await db
    .from('guest_occasion_rsvps')
    .insert([
      {
        wedding_id: liveWeddingId,
        guest_id: guestId,
        occasion_id: ceremonyId,
        max_pax: 2,
      },
      {
        wedding_id: liveWeddingId,
        guest_id: guestId,
        occasion_id: dinnerId,
        max_pax: 3,
      },
      {
        wedding_id: closedWeddingId,
        guest_id: closedGuestId,
        occasion_id: closedOccasionId,
        max_pax: 2,
      },
    ])
    .throwOnError();
});

afterAll(async () => {
  await db
    .from('weddings')
    .delete()
    .in('id', [liveWeddingId, otherWeddingId, closedWeddingId])
    .throwOnError();
});

beforeEach(() => {
  resetInMemoryRateLimitStore();
});

describe('POST /api/guest/rsvp & unified token resolution (local Supabase)', () => {
  it('persists multi-occasion RSVP atomically, reflects meal options in personalize(), and clears meals on revisit-to-decline', async () => {
    const res = await postRsvp(
      {
        slug: liveSlug,
        rsvpToken: guestToken,
        responses: [
          {
            occasionId: ceremonyId,
            status: 'attending',
            attendingPax: 1,
            dietaryNotes: '  No nuts  ',
          },
          {
            occasionId: dinnerId,
            status: 'attending',
            attendingPax: 3,
            dietaryNotes: 'Halal',
            mealSelections: [
              { mealOptionId: beefId, quantity: 2 },
              { mealOptionId: salmonId, quantity: 1 },
            ],
          },
        ],
      },
      '203.0.113.11',
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.rsvps).toHaveLength(2);

    const wedding = (await getPublishedWeddingBySlug(liveSlug))!;
    const view = await personalize(
      wedding,
      { invite: guestToken },
      async () => new Headers({ 'x-real-ip': '203.0.113.11' }),
    );
    const dinnerRsvp = view?.guest.rsvps?.find(
      (r) => r.occasion_id === dinnerId,
    );
    expect(dinnerRsvp?.status).toBe('attending');
    expect(dinnerRsvp?.attending_pax).toBe(3);
    expect(dinnerRsvp?.dietary_notes).toBe('Halal');
    expect(dinnerRsvp?.meal_selections).toHaveLength(2);
    expect(dinnerRsvp?.meal_options?.map((m) => m.label)).toEqual([
      'Beef Rendang',
      'Grilled Salmon',
    ]);

    const declined = await postRsvp(
      {
        slug: liveSlug,
        rsvpToken: guestToken,
        responses: [{ occasionId: dinnerId, status: 'declined' }],
      },
      '203.0.113.11',
    );
    expect(declined.status).toBe(200);

    const { data: mealsAfter } = await db
      .from('rsvp_meal_selections')
      .select('id')
      .eq('wedding_id', liveWeddingId)
      .throwOnError();
    expect(mealsAfter).toHaveLength(0);
  });

  it('shares the failure-weighted invalid-token budget across personalize() and POST /api/guest/rsvp', async () => {
    const sharedIp = '198.51.100.55';
    const headers = async () => new Headers({ 'x-real-ip': sharedIp });
    const ipHash = hashClientIp(await headers());
    const wedding = (await getPublishedWeddingBySlug(liveSlug))!;

    for (let i = 0; i < 5; i++) {
      const view = await personalize(
        wedding,
        { invite: randomToken() },
        headers,
      );
      expect(view?.guest.invalid).toBe(true);
    }

    for (let i = 0; i < 5; i++) {
      const res = await postRsvp(
        {
          slug: liveSlug,
          rsvpToken: i === 0 ? crossToken : randomToken(),
          locale: 'en',
          responses: [{ occasionId: ceremonyId, status: 'declined' }],
        },
        sharedIp,
      );
      expect(res.status).toBe(400);
    }

    expect(
      (await checkRateLimit('invalidInvitePerSlug', `${ipHash}:${liveSlug}`))
        .success,
    ).toBe(false);

    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    try {
      const throttledRes = await postRsvp(
        {
          slug: liveSlug,
          rsvpToken: guestToken,
          responses: [{ occasionId: ceremonyId, status: 'declined' }],
        },
        sharedIp,
      );
      expect(throttledRes.status).toBe(400);
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }

    const validRes = await postRsvp(
      {
        slug: liveSlug,
        rsvpToken: guestToken,
        responses: [{ occasionId: ceremonyId, status: 'declined' }],
      },
      '198.51.100.56',
    );
    expect(validRes.status).toBe(200);
  });

  it('rejects submissions after rsvp_deadline with localized 422 deadline_passed', async () => {
    const res = await postRsvp(
      {
        slug: closedSlug,
        rsvpToken: closedToken,
        responses: [
          {
            occasionId: closedOccasionId,
            status: 'attending',
            attendingPax: 1,
          },
        ],
      },
      '203.0.113.99',
    );

    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error.code).toBe('deadline_passed');
    expect(body.error.message).toContain('deadline');
  });
});
