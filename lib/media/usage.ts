import { z } from 'zod';
import type { createSupabaseServerClient } from '@/lib/supabase/server';

// Call only after checking membership for this wedding.
export async function mediaUsage(
  client: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  weddingId: string,
) {
  const { data } = await client
    .rpc('wedding_media_usage', { p_wedding_id: weddingId })
    .throwOnError();
  const references = z
    .record(
      z.string(),
      z.array(z.object({ id: z.string(), label: z.string() })),
    )
    .parse(data);
  return (assetId: string) => references[assetId] ?? [];
}
