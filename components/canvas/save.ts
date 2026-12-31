'use server';
import { refresh } from 'next/cache';
import { z } from 'zod';
import { redactPrompt } from '@/lib/designs/privacy';
import { authorizeDesign } from '@/lib/designs/access';
import { validateManualStyle } from '@/lib/designs/manual';
import {
  defaultThemeConfig,
  partialThemeConfigSchema,
} from '@/lib/designs/theme-config';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export async function preparePrompt(designId: string, raw: string) {
  if (typeof raw !== 'string' || raw.length > 500) return null;
  const access = await authorizeDesign(designId);
  if (access instanceof Response) return null;
  return redactPrompt(raw, access.weddingId, access.client);
}

const manual = z.strictObject({
  designId: z.uuid(),
  parentVersionId: z.uuid(),
  tokens: z.record(z.string(), z.string()),
  googleFonts: z.array(z.string()).max(3),
  cssOverrides: z.string(),
  themeConfig: partialThemeConfigSchema.optional(),
});

export async function saveManualVersion(input: z.infer<typeof manual>) {
  const parsed = manual.safeParse(input);
  if (!parsed.success) return 'Invalid Design Version.';
  const { designId, parentVersionId, cssOverrides } = parsed.data;
  const themeConfig = { ...defaultThemeConfig, ...parsed.data.themeConfig };
  const access = await authorizeDesign(designId);
  if (access instanceof Response) return 'Design unavailable.';
  const result = validateManualStyle(parsed.data);
  if (!result.ok) return result.message;
  const { tokens, googleFonts, sanitizedCss, sanitizerVersion } = result;
  const { error } = await createSupabaseAdminClient()
    .rpc('save_manual_version', {
      p_actor_id: access.actor,
      p_design_id: designId,
      p_parent_id: parentVersionId,
      p_style: {
        tokens,
        googleFonts,
        themeConfig,
        sanitizedCss,
        sanitizerVersion,
        rawCss: cssOverrides,
      },
    })
    .single();
  if (error?.code === '23514')
    return 'This Design has reached the 50-version limit.';
  if (error) return 'Could not save this Design Version.';
  refresh();
  return null;
}
