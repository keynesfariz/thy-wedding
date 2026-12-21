import { z } from 'zod';
import { authorizeDesign, failure } from '@/lib/designs/access';
import { statusOf } from '@/lib/designs/runs';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export async function GET(
  _request: Request,
  ctx: RouteContext<'/api/designs/[versionId]/runs/[runId]'>,
) {
  const { versionId: designId, runId } = await ctx.params;
  const access = await authorizeDesign(designId);
  if (access instanceof Response) return access;
  if (!z.uuid().safeParse(runId).success) return failure(404, 'not_found');
  await createSupabaseAdminClient()
    .rpc('reclaim_stale_generation_runs', { p_design_id: designId })
    .throwOnError();
  const event = await statusOf(access.client, designId, runId);
  return event
    ? Response.json(event, { headers: { 'Cache-Control': 'no-store' } })
    : failure(404, 'not_found');
}
