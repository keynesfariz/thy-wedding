import { cache } from 'react';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { draftWedding } from '@/lib/invitation/draft';
import { demoWedding } from './demo';
export const loadPreview = cache(
  async (weddingId: string, versionId: string | undefined, demo: boolean) => {
    await requireUser();
    if (
      !z
        .tuple([z.uuid(), z.uuid().optional()])
        .safeParse([weddingId, versionId]).success
    )
      notFound();
    const db = await createSupabaseServerClient();
    const { data: designs } = await db
      .from('designs')
      .select('id,current_version_id')
      .eq('wedding_id', weddingId)
      .order('updated_at', { ascending: false })
      .order('id')
      .throwOnError();
    const selected =
      versionId ??
      designs.find((d) => d.current_version_id)?.current_version_id;
    if (!selected) notFound();
    const { data: version } = await db
      .from('design_versions')
      .select('id,design_id,google_fonts_json')
      .eq('id', selected)
      .maybeSingle()
      .throwOnError();
    if (!version || !designs.some((d) => d.id === version.design_id))
      notFound();
    const fonts = z
      .array(z.string())
      .catch([])
      .parse(version.google_fonts_json);
    const data = demo ? demoWedding : await draftWedding(weddingId);
    return {
      wedding: { ...data, id: weddingId, fonts },
      demo,
      versionId: selected,
    };
  },
);
