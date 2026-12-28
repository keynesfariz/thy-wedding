import { demoWedding } from './demo';
import { readFile } from 'node:fs/promises';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { getWedding, getProfile } from '@/lib/auth/session';
import { canvasClient } from './canvas-access';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { storage } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/storage';
import { loadDesignStructure } from './structure';
import { resolveThemeConfig } from './theme-config';
import { draftWedding } from '@/lib/invitation/draft';

async function structuralCss() {
  const [layer, base, rsvp, wishes, variants] = await Promise.all([
    readFile('node_modules/@ui-sdk/core/dist/layer.css', 'utf8'),
    readFile('components/invitation/base.css', 'utf8'),
    readFile('components/invitation/rsvp.css', 'utf8'),
    readFile('components/invitation/wishes.css', 'utf8'),
    readFile('components/invitation/variants.css', 'utf8'),
  ]);
  return [
    layer,
    base.replace("@import '@ui-sdk/core/layer.css';", ''),
    rsvp,
    wishes,
    variants,
  ].join('\n');
}

type WeddingState = {
  is_paid: boolean;
  starter_credits_remaining: number;
  published_design_version_id: string | null;
};
type DesignGateState = {
  tier: string;
  exclusive_billing_status: string;
};
function resolvePublishGate(
  role: string,
  isPaid: boolean,
  designGate: DesignGateState,
  studioLocked: boolean,
) {
  if (role !== 'owner') return 'owner' as const;
  if (!isPaid) return 'payment' as const;
  if (
    designGate.tier === 'exclusive' &&
    designGate.exclusive_billing_status !== 'paid'
  ) {
    return 'exclusive' as const;
  }
  if (studioLocked) return 'entitlement' as const;
  return undefined;
}
async function weddingContext(
  weddingId: string,
  designId: string,
  state: WeddingState | null,
  designGate: DesignGateState,
) {
  if (!state) notFound();
  const [profile, membership, wedding, quota, locked] = await Promise.all([
    getProfile(),
    getWedding(weddingId),
    draftWedding(weddingId),
    storage(weddingId),
    createSupabaseAdminClient()
      .rpc('studio_design_locked', { p_design_id: designId })
      .throwOnError(),
  ]);
  const publishGate = resolvePublishGate(
    membership.role,
    state.is_paid,
    designGate,
    Boolean(locked.data),
  );
  return {
    wedding,
    usage: quota.mb,
    starter: state.starter_credits_remaining,
    wallet: profile.wallet_credits_balance,
    credits: state.starter_credits_remaining + profile.wallet_credits_balance,
    published: state.published_design_version_id,
    publishGate,
  };
}
export const loadStudio = cache(
  async (weddingId: string | null, designId: string) => {
    const db = await canvasClient(weddingId, designId);
    // Observe the working pointer and its active run in one PostgreSQL snapshot.
    const { data: design } = await db
      .from('designs')
      .select(
        'name,wedding_id,tier,exclusive_billing_status,studio_published,studio_published_version_id,current_version_id,generation_runs(id),weddings!designs_wedding_id_fkey(is_paid,starter_credits_remaining,published_design_version_id)',
      )
      .eq('generation_runs.status', 'running')
      .eq('id', designId)
      .maybeSingle()
      .throwOnError();
    if (!design?.current_version_id || design.wedding_id !== weddingId)
      notFound();
    const [context, baseCss, history, selected, structure] = await Promise.all([
      weddingId
        ? weddingContext(weddingId, designId, design.weddings, {
            tier: design.tier,
            exclusive_billing_status: design.exclusive_billing_status,
          })
        : {
            wedding: demoWedding,
            usage: 0,
            credits: null,
            starter: null,
            wallet: null,
            publishGate: undefined,
            published: design.studio_published
              ? design.studio_published_version_id
              : null,
          },
      structuralCss(),
      db
        .from('design_versions')
        .select('id,version_number,parent_version_id,summary,source,created_at')
        .eq('design_id', designId)
        .order('version_number', { ascending: false })
        .throwOnError(),
      db
        .from('design_versions')
        .select(
          'id,raw_css,sanitized_css,tokens_json,google_fonts_json,theme_config_json',
        )
        .eq('id', design.current_version_id)
        .eq('design_id', designId)
        .maybeSingle()
        .throwOnError(),
      loadDesignStructure(weddingId),
    ]);
    const version = history.data.find(
      (v) => v.id === design.current_version_id,
    );
    if (!version || !selected.data) notFound();
    return {
      ...context,
      weddingId,
      designId,
      baseCss,
      structure,
      activeRun: design.generation_runs.at(0) ?? null,
      name: design.name,
      versions: history.data,
      working: {
        ...version,
        rawCss: selected.data.raw_css ?? '',
        sanitizedCss: selected.data.sanitized_css,
        tokens: z
          .record(z.string(), z.string())
          .catch({})
          .parse(selected.data.tokens_json),
        googleFonts: z
          .array(z.string())
          .catch([])
          .parse(selected.data.google_fonts_json),
        themeConfig: resolveThemeConfig(selected.data.theme_config_json),
      },
    };
  },
);
export type StudioModel = Awaited<ReturnType<typeof loadStudio>>;
