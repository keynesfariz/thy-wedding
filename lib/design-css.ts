import { cacheLife, cacheTag } from 'next/cache';
import { cacheTags } from '@/lib/cache/tags';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const cssColumns = 'sanitized_css,sanitizer_version';

export async function getPublicDesignVersionCss(versionId: string) {
  'use cache: remote';
  cacheTag(cacheTags.designVersion(versionId));
  const admin = createSupabaseAdminClient();
  // The gallery view includes every published Studio Design's current version.
  // Exclusive Weddings can be live without appearing in the gallery.
  const [gallery, live] = await Promise.all([
    admin
      .from('public_gallery_designs')
      .select('design_version_id')
      .eq('design_version_id', versionId)
      .limit(1)
      .throwOnError(),
    admin
      .from('weddings')
      .select('id')
      .eq('status', 'published')
      .eq('published_design_version_id', versionId)
      .limit(1)
      .throwOnError(),
  ]);
  if (!gallery.data.length && !live.data.length) {
    cacheLife('minutes');
    return null;
  }
  const { data } = await admin
    .from('design_versions')
    .select(cssColumns)
    .eq('id', versionId)
    .single()
    .throwOnError();
  cacheLife('days');
  return data;
}

export async function getPrivateDesignVersionCss(versionId: string) {
  const client = await createSupabaseServerClient();
  const { data: identity } = await client.auth.getClaims();
  if (!identity?.claims.sub) return null;
  // design_versions_select_authenticated enforces owning Wedding membership or SaaS admin.
  const { data } = await client
    .from('design_versions')
    .select(cssColumns)
    .eq('id', versionId)
    .maybeSingle()
    .throwOnError();
  return data;
}
