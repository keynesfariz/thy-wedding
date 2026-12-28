import { cache } from 'react';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { canvasClient } from './canvas-access';
import { draftWedding } from '@/lib/invitation/draft';
import { demoWedding } from './demo';
import { resolveThemeConfig } from './theme-config';
export const loadPreview = cache(
  async (
    weddingId: string | null,
    versionId: string | undefined,
    demo: boolean,
  ) => {
    const db = await canvasClient(weddingId, versionId);
    const selected =
      versionId ??
      (weddingId &&
        (
          await db
            .from('designs')
            .select('current_version_id')
            .eq('wedding_id', weddingId)
            .not('current_version_id', 'is', null)
            .order('updated_at', { ascending: false })
            .order('id')
            .limit(1)
            .maybeSingle()
            .throwOnError()
        ).data?.current_version_id);
    if (!selected) notFound();
    const { data: version } = await db
      .from('design_versions')
      .select(
        'id,google_fonts_json,theme_config_json,designs!design_versions_design_id_fkey!inner(wedding_id)',
      )
      .eq('id', selected)
      .maybeSingle()
      .throwOnError();
    if (version?.designs.wedding_id !== weddingId) notFound();
    const fonts = z
      .array(z.string())
      .catch([])
      .parse(version.google_fonts_json);
    const theme = resolveThemeConfig(version.theme_config_json);
    const data =
      !demo && weddingId ? await draftWedding(weddingId) : demoWedding;
    return {
      wedding: { ...data, id: weddingId ?? demoWedding.id, fonts, theme },
      demo: data === demoWedding,
      weddingId,
      versionId: selected,
    };
  },
);
