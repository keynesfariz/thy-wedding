import { existsSync } from 'node:fs';
import { createSupabaseAdminClient } from '../lib/supabase/admin';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

export const JOURNEY5_SECRETS = {
  partnerA: 'Zara Alamsyah',
  partnerB: 'Bima Pratama',
  venue: 'Secret Grand Ballroom Bandung',
  guestName: 'Auntie Rahma SecretGuest',
  prompt: 'ULTRA_SECRET_PROMPT_XYZ_987',
  rawCssMarker: 'SECRET_RAW_CSS_MARKER_987',
  photoUrl: 'https://example.invalid/secret-couple-photo-987.jpg',
} as const;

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

type SeededCommunityDesign = {
  weddingId: string;
  slug: string;
  designId: string;
  versionId: string;
  designName: string;
};

export interface Journey5Fixture {
  openDesign: SeededCommunityDesign;
  exclusiveDesign: SeededCommunityDesign;
  paidStudioDesignId: string;
  paidStudioDesignName: string;
  extraStudioIds: string[];
  cleanup: () => Promise<void>;
}

async function insertWeddingFeatures(weddingId: string, withSecrets: boolean) {
  const db = createSupabaseAdminClient();
  await db
    .from('wedding_features')
    .insert([
      ...BASE_FREE_FEATURES.map((feature_key) => ({
        wedding_id: weddingId,
        feature_key,
        is_paid_feature: false,
        enabled: true,
        billing_status: 'free' as const,
        ...(withSecrets && feature_key === 'hero'
          ? {
              display_title: `${JOURNEY5_SECRETS.partnerA} & ${JOURNEY5_SECRETS.partnerB}`,
              subtitle: JOURNEY5_SECRETS.photoUrl,
            }
          : {}),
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
}

function buildCommunitySeedConfig(
  tier: 'open' | 'exclusive',
  withSecrets: boolean,
) {
  const sanitizedCss =
    tier === 'exclusive'
      ? '.tw-invitation-root { --tw-accent: #5d3a4b; }'
      : '.tw-invitation-root { --tw-accent: #8b5a2b; }';
  const base = {
    partners: [{ name: 'Nadia' }, { name: 'Raka' }],
    occasionTitle: 'Ceremony',
    venueName: 'Glass Pavilion',
    promptSummary: null as string | null,
    rawCss: sanitizedCss,
    sanitizedCss,
    exclusiveBillingStatus: tier === 'exclusive' ? 'paid' : 'none',
  };
  if (!withSecrets) return base;
  return {
    ...base,
    partners: [
      { name: JOURNEY5_SECRETS.partnerA },
      { name: JOURNEY5_SECRETS.partnerB },
    ],
    occasionTitle: 'Secret Akad Nikah',
    venueName: JOURNEY5_SECRETS.venue,
    promptSummary: JOURNEY5_SECRETS.prompt,
    rawCss: `/* ${JOURNEY5_SECRETS.rawCssMarker} */ ${sanitizedCss}`,
  };
}

async function seedPublishedCommunityWedding(params: {
  ownerId: string;
  editorId?: string;
  prefix: string;
  designName: string;
  tier: 'open' | 'exclusive';
  remixCount: number;
  withSecrets: boolean;
}): Promise<SeededCommunityDesign> {
  const db = createSupabaseAdminClient();
  const weddingId = crypto.randomUUID();
  const slug = `${params.prefix}-${weddingId.slice(0, 8)}`;
  const cfg = buildCommunitySeedConfig(params.tier, params.withSecrets);

  await db
    .from('weddings')
    .insert({
      id: weddingId,
      slug,
      locale: 'en',
      default_timezone: 'Asia/Jakarta',
      status: 'draft',
      is_paid: true,
      partners: cfg.partners,
    })
    .throwOnError();

  const members: Array<{
    wedding_id: string;
    user_id: string;
    role: 'owner' | 'editor';
  }> = [{ wedding_id: weddingId, user_id: params.ownerId, role: 'owner' }];
  if (params.editorId) {
    members.push({
      wedding_id: weddingId,
      user_id: params.editorId,
      role: 'editor',
    });
  }
  await db.from('wedding_collaborators').insert(members).throwOnError();
  await insertWeddingFeatures(weddingId, params.withSecrets);

  const { data: occasion } = await db
    .from('occasions')
    .insert({
      wedding_id: weddingId,
      title: cfg.occasionTitle,
      sort_order: 0,
      start_at: '2031-07-12T09:00:00Z',
      visibility: 'public',
      venue_name: cfg.venueName,
    })
    .select('id')
    .single()
    .throwOnError();

  if (params.withSecrets) {
    await db
      .from('guests')
      .insert({
        wedding_id: weddingId,
        display_name: JOURNEY5_SECRETS.guestName,
        rsvp_token: crypto.randomUUID().replaceAll('-', '').slice(0, 12),
      })
      .throwOnError();
  }

  const designId = crypto.randomUUID();
  const versionId = crypto.randomUUID();

  await db
    .from('designs')
    .insert({
      id: designId,
      wedding_id: weddingId,
      creator_id: params.ownerId,
      kind: 'community',
      name: params.designName,
      tier: params.tier,
      exclusive_billing_status: cfg.exclusiveBillingStatus,
      showcase_in_gallery: false,
      remix_count: params.remixCount,
    })
    .throwOnError();

  await db
    .from('design_versions')
    .insert({
      id: versionId,
      design_id: designId,
      version_number: 1,
      source: 'ai',
      summary: 'Published community version',
      prompt_summary: cfg.promptSummary,
      tokens_json: {},
      google_fonts_json: [],
      sanitized_css: cfg.sanitizedCss,
      raw_css: cfg.rawCss,
      sanitizer_version: 'v1',
      created_by: params.ownerId,
    })
    .throwOnError();

  await db
    .from('designs')
    .update({ current_version_id: versionId })
    .eq('id', designId)
    .throwOnError();

  await db
    .from('weddings')
    .update({
      primary_countdown_occasion_id: occasion.id,
      published_design_version_id: versionId,
      status: 'published',
      published_at: new Date().toISOString(),
    })
    .eq('id', weddingId)
    .throwOnError();

  return {
    weddingId,
    slug,
    designId,
    versionId,
    designName: params.designName,
  };
}

async function seedPublishedStudioDesign(params: {
  name: string;
  priceIdr: number;
  remixCount: number;
}): Promise<string> {
  const db = createSupabaseAdminClient();
  const designId = crypto.randomUUID();
  const versionId = crypto.randomUUID();

  await db
    .from('designs')
    .insert({
      id: designId,
      kind: 'studio',
      name: params.name,
      tier: 'open',
      studio_published: true,
      studio_price_idr: params.priceIdr,
      remix_count: params.remixCount,
    })
    .throwOnError();

  await db
    .from('design_versions')
    .insert({
      id: versionId,
      design_id: designId,
      version_number: 1,
      source: 'studio_seed',
      tokens_json: {},
      google_fonts_json: [],
      sanitized_css: '.tw-invitation-root { --tw-accent: #7a6248; }',
      sanitizer_version: 'v1',
    })
    .throwOnError();

  await db
    .from('designs')
    .update({
      current_version_id: versionId,
      studio_published_version_id: versionId,
    })
    .eq('id', designId)
    .throwOnError();

  return designId;
}

export async function seedJourney5Fixtures(options: {
  ownerId: string;
  editorId?: string;
  extraStudioCount?: number;
  openRemixCount?: number;
}): Promise<Journey5Fixture> {
  const tag = crypto.randomUUID().slice(0, 6);
  const openDesign = await seedPublishedCommunityWedding({
    ownerId: options.ownerId,
    editorId: options.editorId,
    prefix: 'j5-open',
    designName: `J5 Open Terracotta ${tag}`,
    tier: 'open',
    remixCount: options.openRemixCount ?? 3,
    withSecrets: true,
  });

  const exclusiveDesign = await seedPublishedCommunityWedding({
    ownerId: options.ownerId,
    editorId: options.editorId,
    prefix: 'j5-excl',
    designName: `J5 Exclusive Velvet ${tag}`,
    tier: 'exclusive',
    remixCount: 0,
    withSecrets: false,
  });

  const paidStudioDesignName = `J5 Paid Studio Gold ${tag}`;
  const paidStudioDesignId = await seedPublishedStudioDesign({
    name: paidStudioDesignName,
    priceIdr: 79000,
    remixCount: 1,
  });

  const extraStudioIds: string[] = [];
  const extraCount = options.extraStudioCount ?? 0;
  for (let i = 0; i < extraCount; i += 1) {
    const id = await seedPublishedStudioDesign({
      name: `J5 Extra Studio ${tag}-${i + 1}`,
      priceIdr: 0,
      remixCount: 0,
    });
    extraStudioIds.push(id);
  }

  return {
    openDesign,
    exclusiveDesign,
    paidStudioDesignId,
    paidStudioDesignName,
    extraStudioIds,
    cleanup: async () => {
      const db = createSupabaseAdminClient();
      await db.from('weddings').delete().eq('id', openDesign.weddingId);
      await db.from('weddings').delete().eq('id', exclusiveDesign.weddingId);
      const studioIds = [paidStudioDesignId, ...extraStudioIds];
      await db.from('designs').delete().in('id', studioIds);
    },
  };
}
