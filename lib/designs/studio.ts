import { readFile } from 'node:fs/promises';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { getWedding, getProfile, requireUser } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { storage } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/storage';
import { loadDesignStructure } from './structure';
import { draftWedding } from '@/lib/invitation/draft';

async function structuralCss() {
  const [layer, base, rsvp, wishes] = await Promise.all([
    readFile('node_modules/@ui-sdk/core/dist/layer.css', 'utf8'),
    readFile('components/invitation/base.css', 'utf8'),
    readFile('components/invitation/rsvp.css', 'utf8'),
    readFile('components/invitation/wishes.css', 'utf8'),
  ]);
  return [
    layer,
    base.replace("@import '@ui-sdk/core/layer.css';", ''),
    rsvp,
    wishes,
  ].join('\n');
}

export const loadStudio = cache(async (weddingId: string, designId: string) => {
  await requireUser();
  if (!z.tuple([z.uuid(), z.uuid()]).safeParse([weddingId, designId]).success)
    notFound();
  const db = await createSupabaseServerClient();
  const { data: design } = await db
    .from('designs')
    .select(
      'name,current_version_id,weddings!designs_wedding_id_fkey(is_paid,starter_credits_remaining,published_design_version_id)',
    )
    .eq('wedding_id', weddingId)
    .eq('id', designId)
    .maybeSingle()
    .throwOnError();
  if (!design?.current_version_id || !design.weddings) notFound();
  const [
    profile,
    membership,
    wedding,
    baseCss,
    locked,
    history,
    selected,
    run,
    quota,
    structure,
  ] = await Promise.all([
    getProfile(),
    getWedding(weddingId),
    draftWedding(weddingId),
    structuralCss(),
    createSupabaseAdminClient()
      .rpc('studio_design_locked', { p_design_id: designId })
      .throwOnError(),
    db
      .from('design_versions')
      .select('id,version_number,parent_version_id,summary,source')
      .eq('design_id', designId)
      .order('version_number', { ascending: false })
      .throwOnError(),
    db
      .from('design_versions')
      .select('id,raw_css,sanitized_css,tokens_json,google_fonts_json')
      .eq('id', design.current_version_id)
      .eq('design_id', designId)
      .maybeSingle()
      .throwOnError(),
    db
      .from('generation_runs')
      .select('id')
      .eq('design_id', designId)
      .eq('status', 'running')
      .maybeSingle()
      .throwOnError(),
    storage(weddingId),
    loadDesignStructure(weddingId),
  ]);
  const version = history.data.find((v) => v.id === design.current_version_id);
  if (!version || !selected.data) notFound();
  const owner = membership.role === 'owner';
  const { is_paid, starter_credits_remaining, published_design_version_id } =
    design.weddings;
  return {
    weddingId,
    designId,
    wedding,
    baseCss,
    structure,
    activeRun: run.data,
    usage: quota.mb,
    name: design.name,
    starter: starter_credits_remaining,
    wallet: profile.wallet_credits_balance,
    published: published_design_version_id,
    publishGate: [
      { blocked: !owner, label: 'Owner only' },
      { blocked: !is_paid, label: 'Pay to Publish' },
      { blocked: locked.data, label: 'Unlock Studio Design' },
    ].find((rule) => rule.blocked)?.label,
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
    },
  };
});
export type StudioModel = Awaited<ReturnType<typeof loadStudio>>;
