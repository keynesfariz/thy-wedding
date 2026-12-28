import { execFileSync } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import {
  defaultThemeConfig,
  type ThemeConfig,
} from '@/lib/designs/theme-config';

const local = JSON.parse(
  execFileSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8' }),
);
Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: local.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: local.PUBLISHABLE_KEY,
  SUPABASE_SERVICE_ROLE_KEY: local.SERVICE_ROLE_KEY,
});

const admin = createSupabaseAdminClient();
const users: string[] = [];
const weddings: string[] = [];
const designs: string[] = [];

async function createUser(isAdmin = false) {
  const { data, error } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: `${crypto.randomUUID()}@example.com`,
  });
  if (error) throw error;
  const id = data.user.id;
  users.push(id);
  if (isAdmin) {
    const res = await admin.auth.admin.updateUserById(id, {
      app_metadata: { is_saas_admin: true },
    });
    if (res.error) throw res.error;
  }
  return id;
}

async function createWedding(ownerId: string, slug: string) {
  const id = crypto.randomUUID();
  weddings.push(id);
  await admin
    .from('weddings')
    .insert({
      id,
      slug,
      locale: 'en',
      default_timezone: 'Asia/Jakarta',
      status: 'draft',
      is_paid: true,
    })
    .throwOnError();
  await admin
    .from('wedding_collaborators')
    .insert({ wedding_id: id, user_id: ownerId, role: 'owner' })
    .throwOnError();
  return id;
}

describe('structured theme_config_json persistence across Design Versions and Remixes (#100)', () => {
  let ownerId = '';
  let adminUserId = '';
  let sourceWeddingId = '';
  let targetWeddingId = '';
  let communityDesignId = '';
  let starterVersionId = '';
  const slug = `theme-${crypto.randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    ownerId = await createUser(false);
    adminUserId = await createUser(true);
    sourceWeddingId = await createWedding(ownerId, slug);
    targetWeddingId = await createWedding(
      ownerId,
      `target-${crypto.randomUUID().slice(0, 8)}`,
    );

    communityDesignId = crypto.randomUUID();
    designs.push(communityDesignId);
    await admin
      .from('designs')
      .insert({
        id: communityDesignId,
        wedding_id: sourceWeddingId,
        creator_id: ownerId,
        kind: 'community',
        name: 'Community Theme Test',
        tier: 'open',
      })
      .throwOnError();

    const { data: starter } = await admin
      .from('design_versions')
      .insert({
        design_id: communityDesignId,
        version_number: 1,
        source: 'starter',
        tokens_json: {},
        google_fonts_json: [],
        sanitized_css: '#tw-hero{}',
        sanitizer_version: 'v1',
        created_by: ownerId,
      })
      .select('id,theme_config_json')
      .single()
      .throwOnError();

    starterVersionId = starter.id;
    expect(starter.theme_config_json).toEqual({});

    await admin
      .from('designs')
      .update({ current_version_id: starterVersionId })
      .eq('id', communityDesignId)
      .throwOnError();
  });

  afterAll(async () => {
    for (const id of weddings) {
      await admin.from('weddings').delete().eq('id', id);
    }
    for (const id of designs) {
      await admin.from('designs').delete().eq('id', id);
    }
    for (const id of users) {
      await admin.auth.admin.deleteUser(id);
    }
  });

  it('rejects non-object theme_config_json via CHECK constraint', async () => {
    const { error } = await admin.from('design_versions').insert({
      design_id: communityDesignId,
      version_number: 49,
      source: 'manual',
      tokens_json: {},
      google_fonts_json: [],
      theme_config_json: ['not-an-object'],
      sanitized_css: '#tw-hero{}',
      sanitizer_version: 'v1',
      created_by: ownerId,
    });
    expect(error?.code).toBe('23514');
  });

  it('persists theme_config_json in save_manual_version, complete_generation, invitation_public, and community remix', async () => {
    const manualTheme: ThemeConfig = {
      hero: 'editorial-arch',
      header: 'editorial-left',
      cards: 'framed',
      nav: 'floating-pill',
      motif: 'batik-border',
      motion: 'editorial',
    };

    const { data: savedManual } = await admin
      .rpc('save_manual_version', {
        p_design_id: communityDesignId,
        p_actor_id: ownerId,
        p_parent_id: starterVersionId,
        p_style: {
          tokens: { '--tw-bg': '#faf7f1' },
          googleFonts: ['Lora'],
          themeConfig: manualTheme,
          rawCss: '#tw-hero{}',
          sanitizedCss: '#tw-hero{}',
          sanitizerVersion: 'v1',
        },
      })
      .single()
      .throwOnError();

    expect(savedManual.listed).toBe(false);

    const { data: manualRow } = await admin
      .from('design_versions')
      .select('theme_config_json')
      .eq('id', savedManual.saved)
      .single()
      .throwOnError();
    expect(manualRow.theme_config_json).toEqual(manualTheme);

    const { data: reserved } = await admin
      .rpc('reserve_generation_credit', {
        p_design_id: communityDesignId,
        p_actor_user_id: ownerId,
        p_parent_version_id: savedManual.saved,
      })
      .single()
      .throwOnError();

    const aiTheme: ThemeConfig = {
      ...defaultThemeConfig,
      hero: 'full-bleed',
      motif: 'botanical-line',
      motion: 'subtle',
    };

    const { data: completed } = await admin
      .rpc('complete_generation', {
        p_run_id: reserved.run_id,
        p_result: {
          summary: 'AI themed',
          prompt_summary: 'botanical',
          tokens_json: { '--tw-bg': '#ffffff' },
          google_fonts_json: ['Lora'],
          theme_config_json: aiTheme,
          raw_css: '#tw-hero{}',
          sanitized_css: '#tw-hero{}',
          sanitizer_version: 'v1',
        },
      })
      .single()
      .throwOnError();

    expect(completed.listed).toBe(false);

    const { data: aiRow } = await admin
      .from('design_versions')
      .select('theme_config_json')
      .eq('id', completed.saved)
      .single()
      .throwOnError();
    expect(aiRow.theme_config_json).toEqual(aiTheme);

    await admin
      .from('weddings')
      .update({
        status: 'published',
        published_design_version_id: completed.saved,
        published_at: new Date().toISOString(),
      })
      .eq('id', sourceWeddingId)
      .throwOnError();

    const { data: publicProjection } = await admin
      .rpc('invitation_public', { p_slug: slug })
      .throwOnError();
    expect(
      (publicProjection as { theme_config_json: unknown }).theme_config_json,
    ).toEqual(aiTheme);

    const { data: remix } = await admin
      .rpc('create_remix_design', {
        p_source_design_id: communityDesignId,
        p_target_wedding_id: targetWeddingId,
        p_name: 'Community Remix',
        p_actor_user_id: ownerId,
      })
      .single()
      .throwOnError();
    designs.push(remix.design_id);

    const { data: remixVersion } = await admin
      .from('design_versions')
      .select('theme_config_json')
      .eq('id', remix.design_version_id)
      .single()
      .throwOnError();
    expect(remixVersion.theme_config_json).toEqual(aiTheme);
  });

  it('copies theme_config_json from studio_published_version_id (not working current_version_id) on Studio Remix', async () => {
    const studioDesignId = crypto.randomUUID();
    designs.push(studioDesignId);
    await admin
      .from('designs')
      .insert({
        id: studioDesignId,
        wedding_id: null,
        creator_id: adminUserId,
        kind: 'studio',
        name: 'Studio Structured Theme',
        tier: 'open',
        studio_published: false,
      })
      .throwOnError();

    const publishedTheme: ThemeConfig = {
      hero: 'centered-frame',
      header: 'minimal-rule',
      cards: 'tinted',
      nav: 'minimal-transparent',
      motif: 'corner-ornament',
      motion: 'subtle',
    };
    const draftTheme: ThemeConfig = {
      ...defaultThemeConfig,
      hero: 'full-bleed',
      motif: 'batik-border',
    };

    const { data: v1 } = await admin
      .from('design_versions')
      .insert({
        design_id: studioDesignId,
        version_number: 1,
        source: 'studio_seed',
        tokens_json: {},
        google_fonts_json: [],
        theme_config_json: publishedTheme,
        sanitized_css: '#tw-hero{}',
        sanitizer_version: 'v1',
        created_by: adminUserId,
      })
      .select('id')
      .single()
      .throwOnError();

    await admin
      .from('designs')
      .update({
        current_version_id: v1.id,
        studio_published: true,
        studio_published_version_id: v1.id,
      })
      .eq('id', studioDesignId)
      .throwOnError();

    // Save a newer working version with a different theme; must NOT affect studio_published_version_id
    const { data: v2 } = await admin
      .rpc('save_manual_version', {
        p_design_id: studioDesignId,
        p_actor_id: adminUserId,
        p_parent_id: v1.id,
        p_style: {
          tokens: {},
          googleFonts: [],
          themeConfig: draftTheme,
          rawCss: '#tw-hero{}',
          sanitizedCss: '#tw-hero{}',
          sanitizerVersion: 'v1',
        },
      })
      .single()
      .throwOnError();
    expect(v2.listed).toBe(false);

    const { data: studioRemix } = await admin
      .rpc('create_remix_design', {
        p_source_design_id: studioDesignId,
        p_target_wedding_id: targetWeddingId,
        p_name: 'Studio Remix',
        p_actor_user_id: ownerId,
      })
      .single()
      .throwOnError();
    designs.push(studioRemix.design_id);

    const { data: studioRemixVersion } = await admin
      .from('design_versions')
      .select('theme_config_json')
      .eq('id', studioRemix.design_version_id)
      .single()
      .throwOnError();

    expect(studioRemixVersion.theme_config_json).toEqual(publishedTheme);
  });
});
