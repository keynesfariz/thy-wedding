import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';

export function failure(status: number, error: string, runId?: string) {
  return Response.json(
    { error, runId },
    { status, headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function authorizeDesign(designId: string) {
  const client = await createSupabaseServerClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return failure(401, 'unauthenticated');
  if (!z.uuid().safeParse(designId).success) return failure(404, 'not_found');
  const { data } = await client
    .from('designs')
    .select('wedding_id,current_version_id')
    .eq('id', designId)
    .maybeSingle()
    .throwOnError();
  if (!data) return failure(404, 'not_found');
  if (data.wedding_id) {
    const { data: member } = await client
      .from('wedding_collaborators')
      .select('id')
      .eq('wedding_id', data.wedding_id)
      .eq('user_id', user.id)
      .maybeSingle()
      .throwOnError();
    if (!member) return failure(404, 'not_found');
  } else if (user.app_metadata.is_saas_admin !== true)
    return failure(404, 'not_found');
  return {
    actor: user.id,
    designId,
    weddingId: data.wedding_id,
    parent: data.current_version_id,
    client,
  };
}
export async function admit(designId: string) {
  const access = await authorizeDesign(designId);
  if (access instanceof Response) return access;
  const limit = await checkRateLimit('aiGeneratePerUser', access.actor);
  if (!limit.success) return createRateLimitResponse(limit);
  return access;
}
