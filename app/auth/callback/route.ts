import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { destination } from '@/lib/auth/redirect';
import { getProfile, getMemberships } from '@/lib/auth/session';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const code = params.get('code');
  const token_hash = params.get('token_hash');
  const type = params.get('type');
  const invalid = '/login?error=expired';
  if (code) {
    const { auth } = await createSupabaseServerClient();
    const { error } = await auth.exchangeCodeForSession(code);
    if (error) redirect(invalid);
  } else if (
    token_hash &&
    (type === 'email' ||
      type === 'magiclink' ||
      type === 'signup' ||
      type === 'invite')
  ) {
    const { auth } = await createSupabaseServerClient();
    const { error } = await auth.verifyOtp({ token_hash, type });
    if (error) redirect(invalid);
  } else redirect(invalid);
  const [profile, memberships] = await Promise.all([
    getProfile(),
    getMemberships(),
  ]);
  redirect(
    destination(
      params,
      profile.onboarding_completed_at === null && memberships.length === 0,
    ),
  );
}
