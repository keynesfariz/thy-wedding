import type { createSupabaseServerClient } from '@/lib/supabase/server';
type Client = Awaited<ReturnType<typeof createSupabaseServerClient>>;
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { GenerationEvent } from './generation';
import { failure } from './access';
export async function reserve(
  {
    designId,
    actor,
    client,
  }: { designId: string; actor: string; client: Client },
  parent: string | null,
  runId?: string,
) {
  const admin = createSupabaseAdminClient();
  // Independent transaction so a rejected reservation cannot undo recovery.
  await admin
    .rpc('reclaim_stale_generation_runs', { p_design_id: designId })
    .throwOnError();
  const { data, error } = await admin
    .rpc('reserve_generation_credit', {
      p_design_id: designId,
      p_run_id: runId,
      p_actor_user_id: actor,
      p_parent_version_id: parent ?? undefined,
    })
    .single();
  if (!error) return data.run_id;
  if (runId && (await statusOf(client, designId, runId)))
    return failure(409, 'generation_in_progress', runId);
  if (error.code === '23505') {
    const { data: active } = await client
      .from('generation_runs')
      .select('id')
      .eq('design_id', designId)
      .eq('status', 'running')
      .maybeSingle();
    return failure(409, 'generation_in_progress', active?.id);
  }
  const status = new Map([
    ['version_limit_reached', 409],
    ['insufficient_credits', 402],
    ['invalid_parent', 400],
  ]).get(error.message);
  if (status) return failure(status, error.message);
  if (error.code === '42501') return failure(403, 'forbidden');
  return failure(500, 'reservation_failed');
}
export async function statusOf(
  client: Client,
  designId: string,
  runId: string,
) {
  const { data } = await client
    .from('generation_runs')
    .select('phase,result_version_id,error_code,credit_refunded_at')
    .eq('id', runId)
    .eq('design_id', designId)
    .maybeSingle()
    .throwOnError();
  if (!data) return null;
  const event: GenerationEvent = {
    runId,
    phase: data.phase as GenerationEvent['phase'],
  };
  if (data.result_version_id) event.versionId = data.result_version_id;
  if (data.error_code)
    Object.assign(event, {
      errorCode: data.error_code,
      refunded: !!data.credit_refunded_at,
    });
  return event;
}
