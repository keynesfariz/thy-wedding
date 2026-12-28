'use server';

import { refresh } from 'next/cache';
import { requireSaasAdmin } from '@/lib/admin/auth';
import { formatAdminActionError } from '@/lib/admin/format';
import {
  collectStudioInvalidationTags,
  createStudioDesignSchema,
  publishStudioVersionSchema,
  toggleStudioDesignPublishSchema,
  updateStudioDesignSchema,
} from '@/lib/admin/studio-designs';
import { invalidateImmediate } from '@/lib/cache/tags';
import { sanitizeDesign } from '@/lib/designs/sanitize';
import { starterCss } from '@/lib/designs/starter';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

import type { createSupabaseServerClient } from '@/lib/supabase/server';

type AdminDb = Awaited<ReturnType<typeof createSupabaseServerClient>>;
type StudioDesignActionResult = { ok: true } | { ok: false; error: string };
type CreateStudioDesignResult =
  { ok: true; designId: string } | { ok: false; error: string };

async function seedStudioStarterVersion(
  supabase: AdminDb,
  designId: string,
  userId: string,
): Promise<{ versionId: string } | { error: string }> {
  const sanitized = sanitizeDesign({ cssOverrides: starterCss });
  if (!sanitized.ok) return { error: sanitized.message };

  // design_versions is append-only and service_role-only for inserts (ADR 0001).
  const adminDb = createSupabaseAdminClient();
  const { data: version, error: versionError } = await adminDb
    .from('design_versions')
    .insert({
      design_id: designId,
      version_number: 1,
      source: 'studio_seed',
      summary: 'Initial Studio Design',
      tokens_json: sanitized.tokens,
      google_fonts_json: sanitized.googleFonts,
      sanitized_css: sanitized.sanitizedCss,
      raw_css: starterCss,
      sanitizer_version: sanitized.sanitizerVersion,
      created_by: userId,
    })
    .select('id')
    .single();

  if (versionError || !version) {
    return {
      error: versionError?.message ?? 'Could not initialize starter version.',
    };
  }

  // Update designs.current_version_id via the authenticated SaaS Admin JWT (ADR 0002).
  const { error: pointerError } = await supabase
    .from('designs')
    .update({ current_version_id: version.id })
    .eq('id', designId)
    .eq('kind', 'studio')
    .is('wedding_id', null);

  if (pointerError) return { error: pointerError.message };
  return { versionId: version.id };
}

export async function createStudioDesignAction(input: {
  name: string;
  studioPriceIdr: number;
}): Promise<CreateStudioDesignResult> {
  try {
    const { user, supabase } = await requireSaasAdmin();
    const parsed = createStudioDesignSchema.parse(input);

    const { data: design, error: designError } = await supabase
      .from('designs')
      .insert({
        kind: 'studio',
        wedding_id: null,
        creator_id: user.id,
        name: parsed.name,
        tier: 'open',
        exclusive_billing_status: 'none',
        studio_price_idr: parsed.studioPriceIdr,
        studio_published: false,
      })
      .select('id')
      .single();

    if (designError || !design) {
      return {
        ok: false,
        error: designError?.message ?? 'Could not create Studio Design.',
      };
    }

    const seeded = await seedStudioStarterVersion(supabase, design.id, user.id);
    if ('error' in seeded) {
      await supabase.from('designs').delete().eq('id', design.id);
      return { ok: false, error: seeded.error };
    }

    invalidateImmediate(
      collectStudioInvalidationTags(design.id, [seeded.versionId]),
    );
    refresh();
    return { ok: true, designId: design.id };
  } catch (error) {
    return { ok: false, error: formatAdminActionError(error) };
  }
}

export async function updateStudioDesignAction(input: {
  designId: string;
  name: string;
  studioPriceIdr: number;
}): Promise<StudioDesignActionResult> {
  try {
    const { supabase } = await requireSaasAdmin();
    const parsed = updateStudioDesignSchema.parse(input);

    const { data, error } = await supabase
      .from('designs')
      .update({
        name: parsed.name,
        studio_price_idr: parsed.studioPriceIdr,
        updated_at: new Date().toISOString(),
      })
      .eq('id', parsed.designId)
      .eq('kind', 'studio')
      .is('wedding_id', null)
      .select('id, studio_published_version_id')
      .maybeSingle();

    if (error) return { ok: false, error: error.message };
    if (!data) return { ok: false, error: 'Studio Design not found.' };

    invalidateImmediate(
      collectStudioInvalidationTags(parsed.designId, [
        data.studio_published_version_id,
      ]),
    );
    refresh();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatAdminActionError(error) };
  }
}

export async function toggleStudioDesignPublishAction(input: {
  designId: string;
  studioPublished: boolean;
}): Promise<StudioDesignActionResult> {
  try {
    const { supabase } = await requireSaasAdmin();
    const parsed = toggleStudioDesignPublishSchema.parse(input);

    const { data: design, error: fetchError } = await supabase
      .from('designs')
      .select(
        'id, current_version_id, studio_published, studio_published_version_id',
      )
      .eq('id', parsed.designId)
      .eq('kind', 'studio')
      .is('wedding_id', null)
      .maybeSingle();

    if (fetchError) return { ok: false, error: fetchError.message };
    if (!design) return { ok: false, error: 'Studio Design not found.' };
    if (parsed.studioPublished && !design.current_version_id) {
      return {
        ok: false,
        error: 'Cannot publish a Studio Design without an active version.',
      };
    }

    const nextPublishedVersionId = parsed.studioPublished
      ? design.current_version_id
      : null;

    const { error } = await supabase
      .from('designs')
      .update({
        studio_published: parsed.studioPublished,
        studio_published_version_id: nextPublishedVersionId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', parsed.designId)
      .eq('kind', 'studio')
      .is('wedding_id', null);

    if (error) return { ok: false, error: error.message };

    invalidateImmediate(
      collectStudioInvalidationTags(parsed.designId, [
        design.studio_published_version_id,
        nextPublishedVersionId,
      ]),
    );
    refresh();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatAdminActionError(error) };
  }
}

export async function publishStudioVersionAction(input: {
  designId: string;
  versionId: string;
  studioPublished: boolean;
}): Promise<StudioDesignActionResult> {
  try {
    const { supabase } = await requireSaasAdmin();
    const parsed = publishStudioVersionSchema.parse(input);

    const [
      { data: design, error: designError },
      { data: version, error: versionError },
    ] = await Promise.all([
      supabase
        .from('designs')
        .select(
          'id, current_version_id, studio_published, studio_published_version_id',
        )
        .eq('id', parsed.designId)
        .eq('kind', 'studio')
        .is('wedding_id', null)
        .maybeSingle(),
      supabase
        .from('design_versions')
        .select('id')
        .eq('id', parsed.versionId)
        .eq('design_id', parsed.designId)
        .maybeSingle(),
    ]);

    if (designError) return { ok: false, error: designError.message };
    if (versionError) return { ok: false, error: versionError.message };
    if (!design) return { ok: false, error: 'Studio Design not found.' };
    if (!version) return { ok: false, error: 'Design Version not found.' };

    const { error } = await supabase
      .from('designs')
      .update({
        studio_published: parsed.studioPublished,
        studio_published_version_id: parsed.studioPublished
          ? parsed.versionId
          : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', parsed.designId)
      .eq('kind', 'studio')
      .is('wedding_id', null);

    if (error) return { ok: false, error: error.message };

    invalidateImmediate(
      collectStudioInvalidationTags(parsed.designId, [
        design.studio_published_version_id,
        parsed.versionId,
      ]),
    );
    refresh();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatAdminActionError(error) };
  }
}
