import { redactPrompt } from './privacy';
import { z } from 'zod';
import { referenceImages } from './references';
import type { createSupabaseServerClient } from '@/lib/supabase/server';
import { vibePresets } from './generation';
import { loadDesignStructure } from './structure';
import { resolveThemeConfig } from './theme-config';

const inputSchema = z.strictObject({
  runId: z.uuidv4().optional(),
  parentVersionId: z.uuid().optional(),
  vibes: z.array(z.enum(vibePresets)).max(vibePresets.length).default([]),
  palette: z
    .array(z.string().regex(/^#[\da-f]{6}$/i))
    .max(4)
    .default([]),
  prompt: z.string().max(500).default(''),
  referenceIds: z.array(z.uuid()).max(3).default([]),
});
type Access = {
  designId: string;
  weddingId: string | null;
  parent: string | null;
  client: Awaited<ReturnType<typeof createSupabaseServerClient>>;
};
const tokens = z.record(z.string(), z.string());
const fonts = z.array(z.string());
async function history({ client, designId }: Access, id: string | null) {
  if (!id) return { lineage: [] };
  const [{ data: version }, { data: versions }] = await Promise.all([
    client
      .from('design_versions')
      .select('tokens_json,google_fonts_json,theme_config_json,sanitized_css')
      .eq('design_id', designId)
      .eq('id', id)
      .maybeSingle()
      .throwOnError(),
    client
      .from('design_versions')
      .select('id,parent_version_id,prompt_summary')
      .eq('design_id', designId)
      .throwOnError(),
  ]);
  if (!version) return null;
  const parent = {
    tokens: tokens.safeParse(version.tokens_json).data ?? {},
    googleFonts: fonts.safeParse(version.google_fonts_json).data ?? [],
    themeConfig: resolveThemeConfig(version.theme_config_json),
    sanitizedCss: version.sanitized_css,
  };
  const lineage: string[] = [];
  const branch = new Map(versions.map((row) => [row.id, row]));
  let cursor = branch.get(id);
  while (cursor && lineage.length < 3) {
    if (cursor.prompt_summary) lineage.push(cursor.prompt_summary);
    branch.delete(cursor.id);
    cursor = branch.get(cursor.parent_version_id ?? '');
  }
  return { parent, lineage };
}
export async function prepareBrief(request: Request, access: Access) {
  const parsed = inputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return null;
  const { runId, parentVersionId, referenceIds, ...creative } = parsed.data;
  const parent = parentVersionId ?? access.parent;
  const [images, branch, structure, prompt] = await Promise.all([
    referenceImages(access, referenceIds),
    history(access, parent),
    loadDesignStructure(access.weddingId),
    redactPrompt(creative.prompt, access.weddingId, access.client),
  ]);
  if (!branch || !images) return null;
  return {
    parent,
    runId,
    brief: { creative: { ...creative, prompt }, structure, images, ...branch },
  };
}
