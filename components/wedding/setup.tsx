import { z } from 'zod';
import { cacheTags } from '@/lib/cache/tags';
import { cacheLife, cacheTag } from 'next/cache';
import { getProfile } from '@/lib/auth/session';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { StartingDesignOption } from './starting-design-grid';
import { Wizard } from './wizard';

// ICU aliases and UTC support vary between Node and browsers.
const timeZones = [...new Set(['UTC', ...Intl.supportedValuesOf('timeZone')])];

async function prices() {
  'use cache';
  cacheLife('minutes');
  cacheTag(cacheTags.pricingCatalog());
  const { data } = await createSupabaseAdminClient()
    .from('pricing_catalog')
    .select('code,label,price_idr')
    .eq('is_active', true)
    .in('item_type', ['feature', 'base_wedding'])
    .order('code')
    .throwOnError();
  return data;
}

async function gallery(id?: string) {
  'use cache';
  cacheLife('minutes');
  cacheTag(cacheTags.gallery());
  const query = createSupabaseAdminClient()
    .from('public_gallery_designs')
    .select('design_id,name,kind,tier,studio_price_idr,creator_display_name')
    .or('kind.eq.studio,tier.eq.open');
  const { data } = await (
    id
      ? query.eq('design_id', id)
      : query.order('remix_count', { ascending: false }).order('design_id')
  ).throwOnError();
  return data;
}

export default async function Setup({
  searchParams,
}: PageProps<'/onboarding'>) {
  const profile = await getProfile();
  const [catalog, popular, params] = await Promise.all([
    prices(),
    gallery(),
    searchParams,
  ]);
  const remix = z.guid().safeParse(params.remix).data?.toLowerCase();
  const extra =
    remix && !popular.some((d) => d.design_id === remix)
      ? await gallery(remix)
      : [];
  const designs: StartingDesignOption[] = [...extra, ...popular]
    .filter((d): d is typeof d & { design_id: string; name: string } =>
      Boolean(d.design_id && d.name),
    )
    .map((d) => ({
      id: d.design_id,
      name: d.name,
      kind: d.kind === 'studio' ? 'studio' : 'community',
      creatorDisplayName: d.creator_display_name,
      studioPriceIdr: Number(d.studio_price_idr ?? 0),
    }));
  return (
    <Wizard
      timeZones={timeZones}
      askName={!profile.display_name.trim()}
      catalog={catalog}
      designs={designs}
    />
  );
}
