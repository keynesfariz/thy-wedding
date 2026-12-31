import { existsSync } from 'node:fs';
import { createServerClient } from '@supabase/ssr';
import type { Browser, BrowserContext, Page } from '@playwright/test';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { getSupabasePublicEnv } from '../lib/supabase/env';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

const BASE_FREE_FEATURES = [
  'hero',
  'occasions',
  'footer',
  'faq',
  'opening_cover',
] as const;

const PAID_FEATURES = [
  'smart_rsvp',
  'love_story',
  'photo_gallery',
  'video_embed',
  'cash_fund_registry',
  'wishes',
] as const;

export interface SeededUserSession {
  context: BrowserContext;
  page: Page;
  userId: string;
  email: string;
  cleanup: () => Promise<void>;
}

export async function seedUserSession(
  browser: Browser,
  baseURL: string,
  options: {
    prefix: string;
    displayName: string;
    isSaasAdmin?: boolean;
    spoofUserMetadataAdmin?: boolean;
    viewport?: { width: number; height: number } | null;
  },
): Promise<SeededUserSession> {
  const db = createSupabaseAdminClient();
  const email = `${options.prefix}-${crypto.randomUUID()}@example.com`;
  const { data: created, error: createError } = await db.auth.admin.createUser({
    email,
    email_confirm: true,
    app_metadata: options.isSaasAdmin ? { is_saas_admin: true } : {},
    user_metadata: options.spoofUserMetadataAdmin
      ? { is_saas_admin: true }
      : {},
  });
  if (createError || !created.user) {
    throw createError ?? new Error('Failed to create test user');
  }
  const userId = created.user.id;

  await db
    .from('profiles')
    .update({
      display_name: options.displayName,
      onboarding_completed_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .throwOnError();

  const { data: linkData, error: linkError } = await db.auth.admin.generateLink(
    {
      type: 'magiclink',
      email,
    },
  );
  if (linkError) throw linkError;

  const context = await browser.newContext({
    baseURL,
    ...(options.viewport ? { viewport: options.viewport } : {}),
  });
  const { url, key } = getSupabasePublicEnv();
  const client = createServerClient(url, key, {
    cookies: {
      getAll: () => [],
      setAll: async (cookies) => {
        await context.addCookies(
          cookies.map(({ name, value }) => ({ name, value, url: baseURL })),
        );
      },
    },
  });
  const verified = await client.auth.verifyOtp({
    token_hash: linkData.properties.hashed_token,
    type: 'email',
  });
  if (verified.error) throw verified.error;

  const page = await context.newPage();

  return {
    context,
    page,
    userId,
    email,
    cleanup: async () => {
      await context.close();
      await db.auth.admin.deleteUser(userId);
    },
  };
}

export interface SeededJourney2Wedding {
  weddingId: string;
  slug: string;
  designId: string;
  versionId: string;
  cleanup: () => Promise<void>;
}

export async function seedJourney2Wedding(
  ownerId: string,
  options: {
    prefix?: string;
    editorId?: string;
    published?: boolean;
  } = {},
): Promise<SeededJourney2Wedding> {
  const db = createSupabaseAdminClient();
  const weddingId = crypto.randomUUID();
  const slug = `${options.prefix ?? 'j2'}-${weddingId.slice(0, 10)}`;
  const isPublished = options.published ?? false;

  await db
    .from('weddings')
    .insert({
      id: weddingId,
      slug,
      locale: 'en',
      default_timezone: 'Asia/Jakarta',
      status: 'draft',
      is_paid: isPublished,
      partners: [{ name: 'Nadia' }, { name: 'Raka' }],
    })
    .throwOnError();

  const collaborators: Array<{
    wedding_id: string;
    user_id: string;
    role: 'owner' | 'editor';
  }> = [{ wedding_id: weddingId, user_id: ownerId, role: 'owner' }];
  if (options.editorId) {
    collaborators.push({
      wedding_id: weddingId,
      user_id: options.editorId,
      role: 'editor',
    });
  }
  await db.from('wedding_collaborators').insert(collaborators).throwOnError();

  await db
    .from('wedding_features')
    .insert([
      ...BASE_FREE_FEATURES.map((feature_key) => ({
        wedding_id: weddingId,
        feature_key,
        is_paid_feature: false,
        enabled: true,
        billing_status: 'free' as const,
      })),
      ...PAID_FEATURES.map((feature_key) => ({
        wedding_id: weddingId,
        feature_key,
        is_paid_feature: true,
        enabled: false,
        billing_status: 'unpaid' as const,
      })),
    ])
    .throwOnError();

  const { data: occasion } = await db
    .from('occasions')
    .insert({
      wedding_id: weddingId,
      title: 'Holy Matrimony',
      sort_order: 0,
      start_at: '2031-06-15T09:00:00Z',
      visibility: 'public',
      venue_name: 'Glass Pavilion',
    })
    .select('id')
    .single()
    .throwOnError();

  const starterCss = '.tw-invitation-root { --tw-accent: #6b4c3b; }';
  const { data: designId, error: starterError } = await db.rpc(
    'create_starter_design',
    {
      p_wedding_id: weddingId,
      p_actor_id: ownerId,
      p_tokens: {},
      p_fonts: [],
      p_raw_css: starterCss,
      p_sanitized_css: starterCss,
      p_sanitizer_version: 'v1',
    },
  );
  if (starterError || !designId) {
    throw starterError ?? new Error('Failed to create starter design');
  }
  const { data: designRow } = await db
    .from('designs')
    .select('current_version_id')
    .eq('id', designId)
    .single()
    .throwOnError();
  const versionId = designRow.current_version_id!;

  await db
    .from('weddings')
    .update({
      primary_countdown_occasion_id: occasion.id,
      published_design_version_id: versionId,
      ...(isPublished
        ? { status: 'published', published_at: new Date().toISOString() }
        : {}),
    })
    .eq('id', weddingId)
    .throwOnError();

  return {
    weddingId,
    slug,
    designId,
    versionId,
    cleanup: async () => {
      // Deleting the wedding first would leave detached orders in the Admin queue.
      await db
        .from('billing_orders')
        .delete()
        .eq('wedding_id', weddingId)
        .throwOnError();
      await db.from('weddings').delete().eq('id', weddingId);
    },
  };
}
