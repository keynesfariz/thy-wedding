'use server';
import { invalidateImmediate } from '@/lib/cache/tags';
import { invalidateStudio } from '@/lib/designs/studio-tags';
import { refresh } from 'next/cache';
import { z } from 'zod';
import { authorizeDesign } from '@/lib/designs/access';
import { sanitizeDesign } from '@/lib/designs/sanitize';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

const manual = z.strictObject({
  designId: z.uuid(),
  parentVersionId: z.uuid(),
  tokens: z.record(z.string(), z.string()),
  googleFonts: z.array(z.string()).max(3),
  cssOverrides: z.string(),
});

export async function saveManualVersion(input: z.infer<typeof manual>) {
  const parsed = manual.safeParse(input);
  if (!parsed.success) return 'Invalid Design Version.';
  const { designId, parentVersionId, cssOverrides } = parsed.data;
  const access = await authorizeDesign(designId);
  if (access instanceof Response) return 'Design unavailable.';
  const result = sanitizeDesign(parsed.data);
  if (!result.ok) return result.message;
  const { tokens, googleFonts, sanitizedCss, sanitizerVersion } = result;
  const { data, error } = await createSupabaseAdminClient()
    .rpc('save_manual_version', {
      p_actor_id: access.actor,
      p_design_id: designId,
      p_parent_id: parentVersionId,
      p_style: {
        tokens,
        googleFonts,
        sanitizedCss,
        sanitizerVersion,
        rawCss: cssOverrides,
      },
    })
    .single();
  if (error?.code === '23514')
    return 'This Design has reached the 50-version limit.';
  if (error) return 'Could not save this Design Version.';
  if (data.listed)
    invalidateStudio(
      designId,
      [data.saved, data.replaced],
      invalidateImmediate,
    );
  refresh();
  return null;
}
