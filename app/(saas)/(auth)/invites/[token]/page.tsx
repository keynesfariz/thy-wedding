import Link from 'next/link';
import { redirect } from 'next/navigation';
import { io } from 'next/cache';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { digest } from '@/lib/wedding/token';

async function accept(token: string) {
  'use server';
  const db = await createSupabaseServerClient();
  const { data, error } = await db.rpc('accept_wedding_invite', {
    p_raw_token: token,
  });
  if (error) redirect('/invites/' + encodeURIComponent(token) + '?failed=1');
  redirect('/dashboard/weddings/' + data);
}
async function switchAccount(token: string) {
  'use server';
  const db = await createSupabaseServerClient();
  await db.auth.signOut({ scope: 'local' });
  redirect('/invites/' + encodeURIComponent(token));
}
export default async function Invitation({
  params,
  searchParams,
}: PageProps<'/invites/[token]'>) {
  await io();
  const { token } = await params;
  const { data } = await createSupabaseAdminClient()
    .from('wedding_invites')
    .select(
      'email,accepted_at,revoked_at,expires_at,weddings(slug),profiles(display_name)',
    )
    .eq('token_hash', digest(token))
    .maybeSingle()
    .throwOnError();
  if (!data) return <p>This invitation is invalid.</p>;
  const unavailable = invalidReason(data);
  if (unavailable) return <p>This invitation is {unavailable}.</p>;
  const {
    data: { user },
  } = await (await createSupabaseServerClient()).auth.getUser();
  const mismatch = user && user.email?.toLowerCase() !== data.email;
  return (
    <section className="mx-auto my-16 max-w-md space-y-5 rounded-xl border p-8">
      <h1 className="font-heading text-3xl">Join {data.weddings.slug}</h1>
      <p>
        {inviter(data.profiles)} invited {data.email[0]}•••@
        {data.email.split('@')[1]} as an Editor.
      </p>
      {(await searchParams).failed && (
        <p role="alert">Could not accept this invitation. Try again.</p>
      )}
      {!user ? (
        <Link href={'/login?next=' + encodeURIComponent('/invites/' + token)}>
          Sign in with a magic link
        </Link>
      ) : (
        <form action={(mismatch ? switchAccount : accept).bind(null, token)}>
          {mismatch && <p>Your account email doesn’t match this invitation.</p>}
          <button className="mt-3 rounded-lg border px-4 py-2">
            {mismatch ? 'Sign Out & Switch Account' : 'Accept Invite'}
          </button>
        </form>
      )}
    </section>
  );
}

function invalidReason(data: {
  accepted_at: string | null;
  revoked_at: string | null;
  expires_at: string;
}) {
  if (data.accepted_at) return 'accepted';
  if (data.revoked_at) return 'revoked';
  if (Date.parse(data.expires_at) <= Date.now()) return 'expired';
}

function inviter(profile: { display_name: string } | null) {
  return profile?.display_name || 'The Owner';
}
