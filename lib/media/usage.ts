import { z } from 'zod';
import type { createSupabaseAdminClient } from '@/lib/supabase/admin';

// Call only after checking membership for this wedding.
export async function mediaUsage(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  weddingId: string,
) {
  const { data } = await admin
    .rpc('wedding_media_usage', { p_wedding_id: weddingId })
    .throwOnError();
  const references = z.record(z.string(), z.array(z.string())).parse(data);
  return (assetId: string) => references[assetId] ?? [];
}
