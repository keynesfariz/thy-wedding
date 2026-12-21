import { existsSync } from 'node:fs';
import { createServerClient } from '@supabase/ssr';
import type { Page } from '@playwright/test';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { getSupabasePublicEnv } from '../lib/supabase/env';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

const DESIGN_VERSION_ID = '019c0000-0000-7000-8000-000000000101';
const TRANSPARENT_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

const ALL_FEATURES = [
  'hero',
  'occasions',
  'smart_rsvp',
  'cash_fund_registry',
  'faq',
  'wishes',
  'footer',
  'opening_cover',
] as const;

let ipCounter = 1;

export function nextTestIp(): string {
  const n = ipCounter++;
  const b = Math.floor(n / 250) % 250;
  const c = (n % 250) + 1;
  return `198.51.${b}.${c}`;
}

export function randomToken(): string {
  return crypto.randomUUID().replaceAll('-', '').slice(0, 12);
}

export async function stubExternalNetwork(page: Page) {
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) =>
    route.fulfill({ contentType: 'text/css', body: '' }),
  );
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({ contentType: 'image/png', body: TRANSPARENT_PNG }),
  );
}

export async function seedOwnerSession(
  page: Page,
  baseURL: string,
): Promise<string> {
  const db = createSupabaseAdminClient();
  const { data, error } = await db.auth.admin.generateLink({
    type: 'magiclink',
    email: `slice5-${crypto.randomUUID()}@example.com`,
  });
  if (error) throw error;

  const userId = data.user.id;
  await db
    .from('profiles')
    .update({
      display_name: 'Ari & Lee',
      onboarding_completed_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .throwOnError();

  const { url, key } = getSupabasePublicEnv();
  const client = createServerClient(url, key, {
    cookies: {
      getAll: () => [],
      setAll: async (cookies) =>
        page
          .context()
          .addCookies(
            cookies.map(({ name, value }) => ({ name, value, url: baseURL })),
          ),
    },
  });
  const verified = await client.auth.verifyOtp({
    token_hash: data.properties.hashed_token,
    type: 'email',
  });
  if (verified.error) throw verified.error;
  return userId;
}

export interface SeededSlice5Wedding {
  weddingId: string;
  slug: string;
  home: string;
  inviteToken: string;
  guestId: string;
  ceremonyId: string;
  dinnerId: string;
  brunchId: string;
  cleanup: () => Promise<void>;
}

interface SeedOptions {
  ownerUserId?: string;
  smartRsvpEnabled?: boolean;
  seedWishesCount?: number;
  withGuest?: boolean;
  rsvpDeadline?: string | null;
  seedLockedResponse?: boolean;
}

async function seedOccasionsAndMeals(weddingId: string) {
  const db = createSupabaseAdminClient();
  const ceremonyId = crypto.randomUUID();
  const dinnerId = crypto.randomUUID();
  const brunchId = crypto.randomUUID();

  await db
    .from('occasions')
    .insert([
      {
        id: ceremonyId,
        wedding_id: weddingId,
        title: 'Ceremony',
        sort_order: 0,
        start_at: '2031-05-01T10:00:00Z',
        visibility: 'public',
        venue_name: 'Garden Pavilion',
        venue_lat: -6.2,
        venue_lng: 106.8,
      },
      {
        id: dinnerId,
        wedding_id: weddingId,
        title: 'Secret dinner',
        sort_order: 1,
        start_at: '2031-05-01T18:00:00Z',
        visibility: 'invite_only',
        venue_name: 'Glass House',
        venue_lat: -6.2,
        venue_lng: 106.8,
      },
      {
        id: brunchId,
        wedding_id: weddingId,
        title: 'Hidden brunch',
        sort_order: 2,
        start_at: '2031-05-02T10:00:00Z',
        visibility: 'invite_only',
        venue_name: 'Terrace',
      },
    ])
    .throwOnError();

  await db
    .from('occasion_meal_options')
    .insert([
      {
        wedding_id: weddingId,
        occasion_id: ceremonyId,
        label: 'Beef Rendang',
        description: 'Slow-braised spiced beef',
        sort_order: 0,
        is_active: true,
      },
      {
        wedding_id: weddingId,
        occasion_id: ceremonyId,
        label: 'Vegetarian Pasta',
        description: 'Herb tomato tagliatelle',
        sort_order: 1,
        is_active: true,
      },
    ])
    .throwOnError();

  await db
    .from('faqs')
    .insert([
      {
        wedding_id: weddingId,
        occasion_id: null,
        question: 'General details?',
        answer: 'General answer',
        sort_order: 0,
      },
      {
        wedding_id: weddingId,
        occasion_id: dinnerId,
        question: 'Secret dinner details?',
        answer: 'Secret dinner answer',
        sort_order: 1,
      },
      {
        wedding_id: weddingId,
        occasion_id: brunchId,
        question: 'Hidden brunch details?',
        answer: 'Hidden brunch answer',
        sort_order: 2,
      },
    ])
    .throwOnError();

  return { ceremonyId, dinnerId, brunchId };
}

async function seedWishesBatch(weddingId: string, count: number) {
  if (count <= 0) return;
  const db = createSupabaseAdminClient();
  const baseMs = Date.now() - 3_600_000;
  const rows = Array.from({ length: count }, (_, index) => ({
    wedding_id: weddingId,
    author_name: `Well Wisher ${index + 1}`,
    message: `Warmest wishes number ${index + 1} for Ari and Lee!`,
    moderation_status: 'approved' as const,
    couple_reply: index === count - 1 ? 'Thank you dearly!' : null,
    couple_replied_at:
      index === count - 1
        ? new Date(baseMs + index * 1000).toISOString()
        : null,
    created_at: new Date(baseMs + index * 1000).toISOString(),
  }));
  await db.from('wishes').insert(rows).throwOnError();
}

async function seedGuestAndRsvps(params: {
  weddingId: string;
  guestId: string;
  inviteToken: string;
  ceremonyId: string;
  dinnerId: string;
  seedLockedResponse: boolean;
}) {
  const db = createSupabaseAdminClient();
  const { weddingId, guestId, inviteToken, ceremonyId, dinnerId } = params;
  const now = new Date().toISOString();

  await db
    .from('guests')
    .insert({
      id: guestId,
      wedding_id: weddingId,
      display_name: 'Guest Ada',
      rsvp_token: inviteToken,
    })
    .throwOnError();

  const ceremonyPatch = params.seedLockedResponse
    ? {
        status: 'attending' as const,
        attending_pax: 1,
        dietary_notes: 'No peanuts please',
        responded_at: now,
      }
    : {};
  const dinnerPatch = params.seedLockedResponse
    ? { status: 'declined' as const, responded_at: now }
    : {};

  const { data: rsvpRows } = await db
    .from('guest_occasion_rsvps')
    .insert([
      {
        wedding_id: weddingId,
        guest_id: guestId,
        occasion_id: ceremonyId,
        max_pax: 3,
        ...ceremonyPatch,
      },
      {
        wedding_id: weddingId,
        guest_id: guestId,
        occasion_id: dinnerId,
        max_pax: 2,
        ...dinnerPatch,
      },
    ])
    .select('id, occasion_id')
    .throwOnError();

  if (!params.seedLockedResponse || !rsvpRows) return;
  const ceremonyRsvp = rsvpRows.find((r) => r.occasion_id === ceremonyId);
  const { data: meal } = await db
    .from('occasion_meal_options')
    .select('id')
    .eq('occasion_id', ceremonyId)
    .eq('label', 'Vegetarian Pasta')
    .single()
    .throwOnError();
  if (ceremonyRsvp && meal) {
    await db
      .from('rsvp_meal_selections')
      .insert({
        wedding_id: weddingId,
        guest_occasion_rsvp_id: ceremonyRsvp.id,
        meal_option_id: meal.id,
        quantity: 1,
      })
      .throwOnError();
  }
}

export async function seedSlice5Wedding(
  options: SeedOptions = {},
): Promise<SeededSlice5Wedding> {
  const db = createSupabaseAdminClient();
  const weddingId = crypto.randomUUID();
  const slug = `s5-${weddingId.slice(0, 12)}`;
  const inviteToken = randomToken();
  const guestId = crypto.randomUUID();
  const smartRsvpEnabled = options.smartRsvpEnabled ?? true;

  await db
    .from('weddings')
    .insert({
      id: weddingId,
      slug,
      status: 'published',
      is_paid: true,
      published_design_version_id: DESIGN_VERSION_ID,
      locale: 'en',
      default_max_pax: 2,
      rsvp_deadline: options.rsvpDeadline ?? null,
      opening_cover_enabled: true,
      wishes_require_approval: false,
      wishes_token_only: false,
      partners: ['Ari', 'Lee'].map((nickname) => ({
        nickname,
        full_name: nickname,
        role_label: 'Partner',
      })),
      gifts_config: {
        accounts: [
          {
            id: crypto.randomUUID(),
            provider: 'BCA',
            account_holder: 'Ari',
            account_number: '12345678',
          },
        ],
        wishlist_items: [
          {
            id: crypto.randomUUID(),
            category: 'Kitchen',
            item_name: 'Kettle',
            url: 'https://example.com/gift',
          },
        ],
      },
    })
    .throwOnError();

  if (options.ownerUserId) {
    await db
      .from('wedding_collaborators')
      .insert({
        wedding_id: weddingId,
        user_id: options.ownerUserId,
        role: 'owner',
      })
      .throwOnError();
  }

  await db
    .from('wedding_features')
    .insert(
      ALL_FEATURES.map((feature_key, sort_order) => ({
        wedding_id: weddingId,
        feature_key,
        enabled: feature_key === 'smart_rsvp' ? smartRsvpEnabled : true,
        sort_order,
        is_paid_feature: feature_key === 'smart_rsvp',
        billing_status: 'paid',
        show_banner: true,
      })),
    )
    .throwOnError();

  const { ceremonyId, dinnerId, brunchId } =
    await seedOccasionsAndMeals(weddingId);

  if (options.withGuest ?? true) {
    await seedGuestAndRsvps({
      weddingId,
      guestId,
      inviteToken,
      ceremonyId,
      dinnerId,
      seedLockedResponse: Boolean(options.seedLockedResponse),
    });
  }

  await seedWishesBatch(weddingId, options.seedWishesCount ?? 0);

  return {
    weddingId,
    slug,
    home: `/wedding/${slug}`,
    inviteToken,
    guestId,
    ceremonyId,
    dinnerId,
    brunchId,
    cleanup: async () => {
      await db.from('weddings').delete().eq('id', weddingId).throwOnError();
      if (options.ownerUserId) {
        await db.auth.admin.deleteUser(options.ownerUserId);
      }
    },
  };
}
