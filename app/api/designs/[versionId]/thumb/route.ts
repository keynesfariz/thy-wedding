import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { loadStructuralCss } from '@/lib/designs/structural-css';
import { resolveThemeConfig } from '@/lib/designs/theme-config';
import { renderThumbHtml } from '@/lib/designs/thumb-html';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const PRIVATE_HEADERS = {
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie',
  'X-Content-Type-Options': 'nosniff',
};

function parseFonts(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

export async function GET(
  request: NextRequest,
  context: RouteContext<'/api/designs/[versionId]/thumb'>,
): Promise<Response> {
  const client = await createSupabaseServerClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) {
    return new Response('Unauthorized', {
      status: 401,
      headers: PRIVATE_HEADERS,
    });
  }

  const { versionId } = await context.params;
  if (!z.uuid().safeParse(versionId).success) {
    return new Response('Not Found', {
      status: 404,
      headers: PRIVATE_HEADERS,
    });
  }

  // design_versions_select_authenticated enforces owning Wedding membership or SaaS admin.
  const { data: version, error } = await client
    .from('design_versions')
    .select(
      'id,sanitized_css,google_fonts_json,theme_config_json,designs!design_versions_design_id_fkey!inner(id,name)',
    )
    .eq('id', versionId)
    .maybeSingle();

  if (error || !version) {
    return new Response('Not Found', {
      status: 404,
      headers: PRIVATE_HEADERS,
    });
  }

  const baseCss = await loadStructuralCss();
  const html = renderThumbHtml(
    {
      name: version.designs.name,
      designVersionId: version.id,
      googleFonts: parseFonts(version.google_fonts_json),
      themeConfig: resolveThemeConfig(version.theme_config_json),
      inlineCss: version.sanitized_css,
    },
    request.headers.get('x-nonce') ?? '',
    baseCss,
  );

  return new Response(html, {
    status: 200,
    headers: {
      ...PRIVATE_HEADERS,
      'Content-Type': 'text/html; charset=utf-8',
    },
  });
}
