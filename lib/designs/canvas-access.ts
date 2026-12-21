import { notFound } from 'next/navigation';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function canvasClient(
  weddingId: string | null,
  resourceId?: string,
) {
  const user = await requireUser();
  if (weddingId === null) {
    if (user.app_metadata.is_saas_admin !== true || !resourceId) notFound();
  } else if (!z.uuid().safeParse(weddingId).success) notFound();
  if (!z.uuid().optional().safeParse(resourceId).success) notFound();
  return createSupabaseServerClient();
}
