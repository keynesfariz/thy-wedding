import {
  Card,
  CardHeader,
  CardContent,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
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
  if (!data)
    return (
      <Alert>
        <AlertDescription>
          This invitation link is invalid. Ask the Owner for a new link.
        </AlertDescription>
      </Alert>
    );
  const unavailable = invalidReason(data);
  if (unavailable)
    return (
      <Alert>
        <AlertDescription>
          This invitation is {unavailable}. Ask the Owner for a new link.
        </AlertDescription>
      </Alert>
    );
  return (
    <Card className="wrap-anywhere">
      <CardHeader>
        <CardTitle>
          <h1>Join {data.weddings.slug}</h1>
        </CardTitle>
        <CardDescription>
          {inviter(data.profiles)} invited {data.email[0]}•••@
          {data.email.split('@')[1]} as a Collaborator.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {(await searchParams).failed && (
          <Alert variant="destructive">
            <AlertDescription>
              Could not accept this invitation. Try again.
            </AlertDescription>
          </Alert>
        )}
        <InviteAction token={token} email={data.email} />
      </CardContent>
    </Card>
  );
}

async function InviteAction({
  token,
  email,
}: {
  token: string;
  email: string;
}) {
  const {
    data: { user },
  } = await (await createSupabaseServerClient()).auth.getUser();
  return !user ? (
    <Link
      className={buttonVariants()}
      href={'/login?next=' + encodeURIComponent('/invites/' + token)}>
      Sign in with a magic link
    </Link>
  ) : user.email?.toLowerCase() !== email ? (
    <InviteForm
      action={switchAccount.bind(null, token)}
      label="Sign Out & Switch Account">
      <p>Your account email doesn’t match this invitation.</p>
    </InviteForm>
  ) : (
    <InviteForm action={accept.bind(null, token)} label="Accept Invite" />
  );
}
function InviteForm({
  action,
  label,
  children,
}: {
  action: () => Promise<void>;
  label: string;
  children?: React.ReactNode;
}) {
  return (
    <form className="flex flex-col gap-4" action={action}>
      {children}
      <Button type="submit">{label}</Button>
    </form>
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
