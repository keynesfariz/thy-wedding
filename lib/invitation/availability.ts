import { recentlyMissing, rememberMissing } from '@/lib/cache/missing-slugs';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { validSlug } from '@/lib/wedding/slug';
import { pageFeature } from './pages';
import type { Page } from './model';

// Cache Components can stream a 200 on a cold URL before notFound() runs.
// Only probe publication and the requested feature here, never guest data.
export async function publishedPage(pathname: string) {
  const [, , slug, page = 'home'] = pathname.split('/');
  if (!validSlug(slug) || !Object.hasOwn(pageFeature, page)) return false;

  if (recentlyMissing(slug)) return false;
  const { data } = await createSupabaseAdminClient()
    .rpc('invitation_availability', { p_slug: slug })
    .maybeSingle()
    .throwOnError();
  if (!data) {
    rememberMissing(slug);
    return false;
  }
  return page === 'home' || data.features.includes(pageFeature[page as Page]);
}
