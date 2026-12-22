'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const remixInputSchema = z.strictObject({
  sourceDesignId: z.uuid(),
  targetWeddingId: z.uuid(),
});

function formatRemixError(error: { code?: string; message?: string }): string {
  if (error.code === '23514') {
    return 'This Wedding already has 10 Designs. Delete a draft to make room.';
  }
  if (error.code === '42501') {
    return (
      error.message || 'You cannot remix this Design into the selected Wedding.'
    );
  }
  if (error.code === 'P0002') {
    return 'Design or Wedding not found.';
  }
  return 'Could not remix this Design. Please try again.';
}

export async function remixDesignAction(input: {
  sourceDesignId: string;
  targetWeddingId: string;
}): Promise<{ error: string }> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: 'Please sign in to remix this Design.' };
  }

  const parsed = remixInputSchema.safeParse(input);
  if (!parsed.success) {
    return { error: 'Invalid Design or Wedding selection.' };
  }

  const { data, error } = await supabase.rpc('create_remix_design', {
    p_source_design_id: parsed.data.sourceDesignId,
    p_target_wedding_id: parsed.data.targetWeddingId,
  });
  if (error) {
    return { error: formatRemixError(error) };
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.design_id || !row?.wedding_id) {
    return { error: 'Could not remix this Design. Please try again.' };
  }

  redirect(`/dashboard/weddings/${row.wedding_id}/designs/${row.design_id}`);
}
