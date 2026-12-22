import { io } from 'next/cache';
import { cache, Suspense } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getOptionalSupabasePublicEnv } from '@/lib/supabase/env';

export const isSignedIn = cache(async () => {
  if (!getOptionalSupabasePublicEnv()) return false;
  await io();
  const client = await createSupabaseServerClient();
  const { data } = await client.auth.getClaims();
  return Boolean(data?.claims.sub);
});

async function Destination({
  primary,
  signedOutAction,
}: {
  primary: boolean;
  signedOutAction: string;
}) {
  const { href, label, action } = (await isSignedIn())
    ? { href: '/dashboard', label: 'Dashboard', action: 'Open dashboard' }
    : { href: '/login', label: 'Sign in', action: signedOutAction };
  return primary ? (
    <Button size="lg" render={<Link href={href} />}>
      {action}
    </Button>
  ) : (
    <Link href={href} className="hover:text-foreground transition-colors">
      {label}
    </Link>
  );
}

export function AccountLink({
  primary = false,
  signedOutAction = 'Start your Wedding',
}: {
  primary?: boolean;
  signedOutAction?: string;
}) {
  return (
    <Suspense
      fallback={
        <span aria-hidden className={primary ? 'h-10 w-40' : 'w-14'} />
      }>
      <Destination primary={primary} signedOutAction={signedOutAction} />
    </Suspense>
  );
}
