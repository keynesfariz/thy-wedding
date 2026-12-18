import { cacheLife, cacheTag } from 'next/cache';
import { cacheTags } from '@/lib/cache/tags';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const cssColumns = 'sanitized_css,sanitizer_version';

export async function getPublicDesignVersionCss(versionId: string) {
  'use cache: remote';
  cacheTag(cacheTags.designVersion(versionId));
  const { data } = await createSupabaseAdminClient()
    .rpc('invitation_css', { p_version: versionId })
    .maybeSingle()
    .throwOnError();
  if (data) cacheLife('days');
  else cacheLife('minutes');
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
