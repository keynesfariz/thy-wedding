import { redirect } from 'next/navigation';
import { getMemberships, getProfile } from '@/lib/auth/session';

// This page only decides where to redirect the user. It has no UI to prefetch.
export const instant = false;

export default async function DashboardPage({
  searchParams,
}: PageProps<'/dashboard'>) {
  const [members, profile, params] = await Promise.all([
    getMemberships(),
    getProfile(),
    searchParams,
  ]);
  const first = members.sort(
    (a, b) =>
      a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id),
  )[0];
  if (first) redirect('/dashboard/weddings/' + first.wedding_id);
  const target = profile.onboarding_completed_at
    ? '/dashboard/new'
    : '/onboarding';
  redirect(target + choices(params));
}
function choices(params: Awaited<PageProps<'/dashboard'>['searchParams']>) {
  const query = new URLSearchParams();
  for (const key of ['features', 'remix'])
    if (typeof params[key] === 'string') query.set(key, params[key]);
  return query.size ? '?' + query : '';
}
