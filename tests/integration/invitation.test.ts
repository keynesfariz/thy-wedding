import { invalidateImmediate, cacheTags } from '@/lib/cache/tags';
import { execFileSync } from 'node:child_process';
import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import {
  getApprovedWishes,
  getPublishedWeddingBySlug,
} from '@/lib/invitation/public';
import { cacheLife, cacheTag } from 'next/cache';
import { personalize } from '@/lib/invitation/guest';
import { hashClientIp, checkRateLimit } from '@/lib/rate-limit';
import { proxy } from '@/proxy';
import { NextRequest } from 'next/server';
import { generateMetadata } from '@/app/(public-wedding)/wedding/[slug]/metadata';
vi.mock('next/cache', () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  updateTag: vi.fn(),
}));
const local = JSON.parse(
  execFileSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8' }),
);
Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: local.API_URL,
  SUPABASE_SERVICE_ROLE_KEY: local.SERVICE_ROLE_KEY,
});
const db = createSupabaseAdminClient();
const wedding_id = crypto.randomUUID(),
  slug = 'view-' + wedding_id,
  other = crypto.randomUUID();
const version = '019c0000-0000-7000-8000-000000000101';
const occasions = ['public', 'invite_only', 'invite_only'].map(
  (visibility, index) => ({
    id: crypto.randomUUID(),
    wedding_id,
    title: ['Ceremony', 'Private', 'Hidden'][index],
    start_at: '2030-05-25T00:00:00Z',
    sort_order: index,
    visibility,
  }),
);
const guest_id = crypto.randomUUID();
const token = () => crypto.randomUUID().replaceAll('-', '').slice(0, 12);
const invite = token(),
  cross = token();
beforeAll(async () => {
  await db
    .from('weddings')
    .insert([
      {
        id: wedding_id,
        slug,
        status: 'published',
        published_design_version_id: version,
        gifts_config: {
          shipping_address: {
            recipient_name: 'Secret',
            phone: '123',
            address: 'Secret',
          },
        },
      },
      { id: other, slug: other, status: 'draft', gifts_config: {} },
    ])
    .throwOnError();
  await db
    .from('wedding_features')
    .insert(
      ['occasions', 'faq', 'cash_fund_registry'].map(
        (feature_key, sort_order) => ({
          wedding_id,
          feature_key,
          sort_order,
          enabled: true,
          is_paid_feature: sort_order === 2,
          billing_status: sort_order === 2 ? 'unpaid' : 'free',
        }),
      ),
    )
    .throwOnError();
  await db.from('occasions').insert(occasions).throwOnError();
  await db
    .from('weddings')
    .update({ primary_countdown_occasion_id: occasions[1].id })
    .eq('id', wedding_id)
    .throwOnError();
  await db
    .from('faqs')
    .insert(
      [...occasions, { id: null, title: 'General' }].map(
        ({ id, title }, sort_order) => ({
          wedding_id,
          occasion_id: id,
          question: title,
          answer: title + ' answer',
          sort_order,
        }),
      ),
    )
    .throwOnError();
  await db
    .from('guests')
    .insert([
      {
        wedding_id,
        id: guest_id,
        display_name: 'Guest Name',
        rsvp_token: invite,
      },
      {
        id: crypto.randomUUID(),
        wedding_id: other,
        display_name: 'Elsewhere',
        rsvp_token: cross,
      },
    ])
    .throwOnError();
  await db
    .from('guest_occasion_rsvps')
    .insert(
      occasions.slice(0, 2).map(({ id }) => ({
        occasion_id: id,
        wedding_id,
        guest_id,
        max_pax: 2,
      })),
    )
    .throwOnError();
});
afterAll(async () => {
  await db
    .from('weddings')
    .delete()
    .in('id', [wedding_id, other])
    .throwOnError();
});
it('caches only published content, excluding guests, hidden events, private FAQ and unpaid gifts', async () => {
  const wedding = await getPublishedWeddingBySlug(slug);
  expect(wedding?.occasions.map((x) => x.title)).toEqual(['Ceremony']);
  expect(wedding?.faqs.map((x) => x.question)).toEqual(['Ceremony', 'General']);
  expect(wedding?.primary_countdown_occasion_id).toBeNull();
  expect(wedding?.features.cash_fund_registry).toBeUndefined();
  expect(JSON.stringify(wedding)).not.toMatch(
    /Secret|Guest Name|Private|Hidden/,
  );
  expect(JSON.stringify(wedding)).not.toContain(invite);
  expect(cacheLife).toHaveBeenCalledWith('days');
  expect(cacheTag).toHaveBeenCalledWith('wedding:' + wedding_id);
  expect(cacheTag).toHaveBeenCalledWith('wedding-slug:' + slug);
});
it('caches short misses for unknown slugs and inactive weddings', async () => {
  expect(await getPublishedWeddingBySlug(crypto.randomUUID())).toBeNull();
  for (const status of ['draft', 'unpublished', 'archived']) {
    await db.from('weddings').update({ status }).eq('id', other).throwOnError();
    expect(await getPublishedWeddingBySlug(other)).toBeNull();
  }
  expect(cacheLife).toHaveBeenCalledWith('minutes');
});

it('separates approved wishes and couple replies from private guest references', async () => {
  await db
    .from('wishes')
    .insert(
      ['approved', 'pending', 'hidden'].map((moderation_status) => ({
        wedding_id,
        guest_id,
        author_name: 'A',
        message: moderation_status,
        couple_reply: 'Thanks',
        moderation_status,
      })),
    )
    .throwOnError();
  expect(await getApprovedWishes(wedding_id)).toEqual({
    items: [
      {
        id: expect.any(String),
        author_name: 'A',
        message: 'approved',
        couple_reply: 'Thanks',
        couple_replied_at: null,
        created_at: expect.any(String),
        is_attending: false,
      },
    ],
    nextCursor: null,
  });
  expect(cacheLife).toHaveBeenLastCalledWith('hours');
  expect(cacheTag).toHaveBeenLastCalledWith('wedding-wishes:' + wedding_id);
});
it('keeps anonymous and name-only requests independent of invite credentials', async () => {
  const wedding = (await getPublishedWeddingBySlug(slug))!;
  const headers = vi.fn();
  expect(await personalize(wedding, {}, headers)).toBeNull();
  expect((await personalize(wedding, { to: ' Sam ' }, headers))?.guest).toEqual(
    { query: '?to=Sam', name: 'Sam', invalid: false, rsvps: null },
  );
  expect(headers).not.toHaveBeenCalled();
});
it('charges only malformed, unknown and cross-wedding lookups, short-circuiting exhausted IPs without hitting Postgres', async () => {
  const wedding = (await getPublishedWeddingBySlug(slug))!;
  const headers = async () => new Headers({ 'x-real-ip': '192.0.2.1' });
  const ip = hashClientIp(await headers());
  for (const bad of ['!', cross, ...Array.from({ length: 9 }, token)]) {
    const result = await personalize(wedding, { invite: bad }, headers);
    expect(result?.wedding).toEqual(wedding);
    expect(result?.guest).toMatchObject({
      name: '',
      invalid: true,
      rsvps: null,
    });
  }
  expect(
    (await checkRateLimit('invalidInvitePerSlug', ip + ':' + slug)).success,
  ).toBe(false);
  const requests = vi.spyOn(globalThis, 'fetch');
  try {
    for (let i = 0; i < 3; i++) {
      expect(
        (await personalize(wedding, { invite: token() }, headers))?.guest
          .invalid,
      ).toBe(true);
    }
    expect(
      (await personalize(wedding, { invite, to: 'Sam' }, headers))?.guest
        .invalid,
    ).toBe(true);
    expect(
      requests.mock.calls.filter(([url]) =>
        /guests|invitation_details|invitation_fingerprints/.test(String(url)),
      ),
    ).toHaveLength(0);
  } finally {
    requests.mockRestore();
  }
  const cleanHeaders = async () => new Headers({ 'x-real-ip': '192.0.2.2' });
  const view = await personalize(wedding, { invite, to: 'Sam' }, cleanHeaders);
  expect(view?.wedding.primary_countdown_occasion_id).toBe(occasions[1].id);
  expect(view?.guest.name).toBe('Guest Name');
  expect(view?.guest.rsvps).toHaveLength(2);
  expect(view?.wedding.occasions.map((o) => o.title)).toEqual([
    'Ceremony',
    'Private',
  ]);
  expect(view?.wedding.faqs.map((o) => o.question)).toEqual([
    'Ceremony',
    'Private',
    'General',
  ]);
  expect(view?.wedding.faqs.map((item) => item.answer)).toContain(
    'Private answer',
  );
  expect(JSON.stringify(wedding)).not.toContain('Private answer');
  expect(wedding.occasions).toHaveLength(1);
  expect((await checkRateLimit('invalidInvitePerIp', ip)).remaining).toBe(9);
});
it('rejects missing weddings and closed pages before streaming while preserving privacy headers', async () => {
  for (const [path, status] of [
    [slug, 200],
    [slug + '/events', 200],
    [slug + '/gifts', 404],
    [slug + '/rsvp', 404],
    [other, 404],
    ['__placeholder__', 404],
  ] as const) {
    const res = await proxy(
      new NextRequest('http://localhost/wedding/' + path + '?to=Sam'),
    );
    expect(res.status, path).toBe(status);
    expect(res.headers.get('referrer-policy')).toBe('no-referrer');
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow');
  }
});
it('uses only public couple and occasion data for social previews', async () => {
  const metadata = await generateMetadata({
    params: Promise.resolve({ slug }),
    searchParams: Promise.resolve({ invite, to: 'Secret' }),
  });
  expect(metadata.description).toContain('2030');
  expect(JSON.stringify(metadata)).not.toMatch(/Guest Name|Secret/);
});

it('shields repeated misses across pages until publication invalidates the slug', async () => {
  const id = crypto.randomUUID();
  const request = () => new NextRequest('http://localhost/wedding/' + id);
  const requests = vi.spyOn(globalThis, 'fetch');
  try {
    expect((await proxy(request())).status).toBe(404);
    expect((await proxy(request())).status).toBe(404);
    expect(requests).toHaveBeenCalledTimes(1);
    await db
      .from('weddings')
      .insert({
        id,
        slug: id,
        status: 'published',
        published_design_version_id: version,
      })
      .throwOnError();
    invalidateImmediate(cacheTags.weddingSlug(id));
    expect((await proxy(request())).status).toBe(200);
  } finally {
    requests.mockRestore();
    await db.from('weddings').delete().eq('id', id).throwOnError();
  }
});
