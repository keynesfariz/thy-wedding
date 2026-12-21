import type { User } from '@supabase/supabase-js';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { requireUser } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

function isSaasAdminUser(
  user: Pick<User, 'app_metadata'> | null | undefined,
): boolean {
  return user?.app_metadata?.is_saas_admin === true;
}

export const requireSaasAdminPage = cache(async () => {
  const user = await requireUser();
  if (!isSaasAdminUser(user)) notFound();
  return user;
});

export async function requireSaasAdmin() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    throw new Error('Authentication required');
  }
  if (!isSaasAdminUser(user)) {
    throw new Error('Forbidden: SaaS Admin access required');
  }
  return { user, supabase };
}
