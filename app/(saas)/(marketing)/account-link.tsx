import { io } from 'next/cache';
import { cache, Suspense } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getOptionalSupabasePublicEnv } from '@/lib/supabase/env';

const signedIn = cache(async () => {
  if (!getOptionalSupabasePublicEnv()) return false;
  await io();
  const client = await createSupabaseServerClient();
  const { data } = await client.auth.getClaims();
  return Boolean(data?.claims.sub);
});

async function Destination({ primary }: { primary: boolean }) {
  const active = await signedIn();
  const href = active ? '/dashboard' : '/login';
  return primary ? (
    <Button render={<Link href={href} />}>
      {active ? 'Open dashboard' : 'Start your Wedding'}
    </Button>
  ) : (
    <Link href={href}>{active ? 'Dashboard' : 'Sign in'}</Link>
  );
}

export function AccountLink({ primary = false }) {
  return (
    <Suspense
      fallback={<span aria-hidden className={primary ? 'h-9 w-36' : 'w-16'} />}>
      <Destination primary={primary} />
    </Suspense>
  );
}
