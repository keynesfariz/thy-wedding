import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { validSlug } from '@/lib/wedding/slug';
import { pageFeature } from './pages';
import type { Page } from './model';

export function accessible(feature: {
  is_paid_feature: boolean;
  billing_status: string;
}) {
  return !feature.is_paid_feature || feature.billing_status === 'paid';
}

// Cache Components can stream a 200 on a cold URL before notFound() runs.
// Only probe publication and the requested feature here, never guest data.
export async function publishedPage(pathname: string) {
  const [, , slug, page = 'home'] = pathname.split('/');
  if (!validSlug(slug) || !Object.hasOwn(pageFeature, page)) return false;
  const query = createSupabaseAdminClient().from('weddings');
  const published = query
    .select('id,wedding_features(is_paid_feature,billing_status)')
    .eq('slug', slug)
    .eq('status', 'published')
    .not('published_design_version_id', 'is', null)
    .eq('wedding_features.enabled', true)
    .eq('wedding_features.feature_key', pageFeature[page as Page]);
  const { data } = await published.maybeSingle().throwOnError();
  return !!data && (page === 'home' || data.wedding_features.some(accessible));
}
