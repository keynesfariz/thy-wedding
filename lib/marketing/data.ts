import { cacheLife, cacheTag } from 'next/cache';
import { cacheTags } from '@/lib/cache/tags';
import { getSharedGalleryPage, type GalleryCardItem } from '@/lib/gallery/data';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { mapPricingCatalogRows, type MarketingPricingCatalog } from './pricing';

function hasSupabaseAdminEnv(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  return Boolean(url && key);
}

async function loadMarketingPricingCatalog(): Promise<MarketingPricingCatalog> {
  'use cache';
  cacheLife('days');
  cacheTag(cacheTags.pricingCatalog());

  const { data } = await createSupabaseAdminClient()
    .from('pricing_catalog')
    .select('code,item_type,label,description,price_idr')
    .eq('is_active', true)
    .in('item_type', ['base_wedding', 'feature'])
    .order('code')
    .throwOnError();

  return mapPricingCatalogRows(data ?? []);
}

export async function getMarketingPricingCatalog(): Promise<MarketingPricingCatalog> {
  if (!hasSupabaseAdminEnv()) {
    return { baseWedding: null, features: [] };
  }
  return loadMarketingPricingCatalog();
}

export async function getFeaturedGalleryDesigns(): Promise<GalleryCardItem[]> {
  if (!hasSupabaseAdminEnv()) return [];
  const page = await getSharedGalleryPage({
    kind: 'all',
    price: 'all',
    sort: 'most_remixed',
    page: 1,
    pageSize: 6,
  });
  return page.items.filter((item) => item.canRemix).slice(0, 6);
}
