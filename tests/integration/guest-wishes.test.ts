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
import { resetInMemoryRateLimitStore } from '@/lib/rate-limit';

const revalidateTagMock = vi.fn();

vi.mock('next/cache', () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidateTag: (...args: unknown[]) => revalidateTagMock(...args),
  updateTag: vi.fn(),
}));

const local = JSON.parse(
  execFileSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8' }),
);
Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: local.API_URL,
  SUPABASE_SERVICE_ROLE_KEY: local.SERVICE_ROLE_KEY,
});

import { GET, POST } from '@/app/api/guest/wishes/route';

const db = createSupabaseAdminClient();
const version = '019c0000-0000-7000-8000-000000000101';
const randomToken = () => crypto.randomUUID().replaceAll('-', '').slice(0, 12);

const liveWeddingId = crypto.randomUUID();
const liveSlug = 'wishes-int-' + liveWeddingId.slice(0, 8);
const unpaidWeddingId = crypto.randomUUID();
const unpaidSlug = 'wishes-unpaid-' + unpaidWeddingId.slice(0, 8);

const privateOccasionId = crypto.randomUUID();
const guestId = crypto.randomUUID();
const guestToken = randomToken();
const longGuestName = 'Dr. ' + 'K'.repeat(100);

function postWish(body: Record<string, unknown>, ip: string) {
  return POST(
    new Request('http://localhost/api/guest/wishes', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-real-ip': ip,
      },
      body: JSON.stringify({
        clientMountedAtMs: Date.now() - 5000,
        ...body,
      }),
    }),
  );
}

function getWishes(query: string) {
  return GET(new Request(`http://localhost/api/guest/wishes?${query}`));
}

beforeAll(async () => {
  await db
    .from('weddings')
    .insert([
      {
        id: liveWeddingId,
        slug: liveSlug,
        locale: 'en',
        status: 'published',
        is_paid: true,
        wishes_token_only: false,
        wishes_require_approval: false,
        published_design_version_id: version,
      },
      {
        id: unpaidWeddingId,
        slug: unpaidSlug,
        locale: 'en',
        status: 'published',
        is_paid: false,
        wishes_token_only: false,
        wishes_require_approval: false,
        published_design_version_id: version,
      },
    ])
    .throwOnError();

  await db
    .from('wedding_features')
    .insert([
      {
        wedding_id: liveWeddingId,
        feature_key: 'wishes',
        is_paid_feature: true,
        enabled: true,
        billing_status: 'paid',
        sort_order: 1,
      },
      {
        wedding_id: unpaidWeddingId,
        feature_key: 'wishes',
        is_paid_feature: true,
        enabled: true,
        billing_status: 'unpaid',
        sort_order: 1,
      },
    ])
    .throwOnError();

  await db
    .from('occasions')
    .insert({
      id: privateOccasionId,
      wedding_id: liveWeddingId,
      title: 'Secret VIP Afterparty',
      start_at: '2035-06-01T14:00:00Z',
      sort_order: 0,
      visibility: 'invite_only',
    })
    .throwOnError();

  await db
    .from('guests')
    .insert({
      id: guestId,
      wedding_id: liveWeddingId,
      display_name: longGuestName,
      rsvp_token: guestToken,
    })
    .throwOnError();

  await db
    .from('guest_occasion_rsvps')
    .insert({
      wedding_id: liveWeddingId,
      guest_id: guestId,
      occasion_id: privateOccasionId,
      max_pax: 2,
      status: 'attending',
      attending_pax: 2,
    })
    .throwOnError();
});

afterAll(async () => {
  await db
    .from('weddings')
    .delete()
    .in('id', [liveWeddingId, unpaidWeddingId])
    .throwOnError();
});

beforeEach(async () => {
  resetInMemoryRateLimitStore();
  revalidateTagMock.mockReset();
  await db
    .from('wishes')
    .delete()
    .eq('wedding_id', liveWeddingId)
    .throwOnError();
  await db
    .from('weddings')
    .update({ wishes_token_only: false, wishes_require_approval: false })
    .eq('id', liveWeddingId)
    .throwOnError();
});

describe('POST & GET /api/guest/wishes (local Supabase)', () => {
  it('returns 404 for unpaid/disabled weddings and sinkholes honeypot fills with zero DB rows', async () => {
    const unpaidRes = await postWish(
      { slug: unpaidSlug, authorName: 'Test', message: 'Hello' },
      '203.0.113.10',
    );
    expect(unpaidRes.status).toBe(404);

    const hpRes = await postWish(
      {
        slug: liveSlug,
        authorName: 'Bot',
        message: 'Spam',
        website: 'http://bot.example',
      },
      '203.0.113.10',
    );
    expect(hpRes.status).toBe(201);

    const { data: rows } = await db
      .from('wishes')
      .select('id')
      .eq('wedding_id', liveWeddingId)
      .throwOnError();
    expect(rows).toHaveLength(0);
  });

  it('binds authoritative 80-char capped display_name, derives generic is_attending without leaking guest_id or private occasion names, and rejects 10m duplicates with 409', async () => {
    const res = await postWish(
      {
        slug: liveSlug,
        rsvpToken: guestToken,
        authorName: 'Spoofed Name',
        message: 'Wishing you both endless happiness!',
      },
      '203.0.113.11',
    );

    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      ok: boolean;
      status: string;
      wish: {
        id: string;
        author_name: string;
        message: string;
        is_attending: boolean;
      };
    };
    expect(body.status).toBe('approved');
    expect(body.wish.author_name).toBe(longGuestName.slice(0, 80));
    expect(body.wish.is_attending).toBe(true);
    expect(revalidateTagMock).toHaveBeenCalledWith(
      `wedding-wishes:${liveWeddingId}`,
      'max',
    );

    const dup = await postWish(
      {
        slug: liveSlug,
        rsvpToken: guestToken,
        authorName: 'Another Spoof',
        message: '  wishing you both endless happiness! ',
      },
      '203.0.113.11',
    );
    expect(dup.status).toBe(409);

    const listRes = await getWishes(`slug=${liveSlug}`);
    expect(listRes.status).toBe(200);
    const listText = await listRes.text();
    expect(listText).not.toContain(guestId);
    expect(listText).not.toContain(guestToken);
    expect(listText).not.toContain('Secret VIP Afterparty');
    const listJson = JSON.parse(listText) as {
      items: Array<Record<string, unknown>>;
      nextCursor: string | null;
    };
    expect(listJson.items).toHaveLength(1);
    expect(listJson.items[0]).toMatchObject({
      author_name: longGuestName.slice(0, 80),
      message: 'Wishing you both endless happiness!',
      is_attending: true,
    });
    expect(listJson.items[0]).not.toHaveProperty('guest_id');
  });

  it('enforces wishes_token_only, stealth-quarantines >20/10m tokenless burst to pending, and paginates approved wishes 15 per page newest-first', async () => {
    await db
      .from('weddings')
      .update({ wishes_token_only: true })
      .eq('id', liveWeddingId)
      .throwOnError();

    const blocked = await postWish(
      { slug: liveSlug, authorName: 'Anon', message: 'Hello!' },
      '203.0.113.20',
    );
    expect(blocked.status).toBe(403);

    await db
      .from('weddings')
      .update({ wishes_token_only: false })
      .eq('id', liveWeddingId)
      .throwOnError();

    // Post 21 tokenless wishes from distinct IPs
    for (let i = 1; i <= 21; i++) {
      const res = await postWish(
        { slug: liveSlug, authorName: `Guest ${i}`, message: `Wish #${i}` },
        `198.51.100.${10 + i}`,
      );
      expect(res.status).toBe(201);
      const data = (await res.json()) as { status: string };
      expect(data.status).toBe(i <= 20 ? 'approved' : 'pending');
    }

    // 20 approved wishes should paginate as 15 + 5 newest-first
    const page1Res = await getWishes(`slug=${liveSlug}`);
    expect(page1Res.status).toBe(200);
    const page1 = (await page1Res.json()) as {
      items: Array<{ id: string; message: string }>;
      nextCursor: string | null;
    };
    expect(page1.items).toHaveLength(15);
    expect(page1.nextCursor).toEqual(expect.any(String));

    const page2Res = await getWishes(
      `slug=${liveSlug}&cursor=${encodeURIComponent(page1.nextCursor!)}`,
    );
    expect(page2Res.status).toBe(200);
    const page2 = (await page2Res.json()) as {
      items: Array<{ id: string; message: string }>;
      nextCursor: string | null;
    };
    expect(page2.items).toHaveLength(5);
    expect(page2.nextCursor).toBeNull();

    const allIds = new Set([
      ...page1.items.map((w) => w.id),
      ...page2.items.map((w) => w.id),
    ]);
    expect(allIds.size).toBe(20);
  });
});
