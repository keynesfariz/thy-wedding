import { getWedding, requireUser } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { Team } from './team';

export default async function Settings({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/settings'>) {
  const { weddingId } = await params;
  const { wedding, role } = await getWedding(weddingId);
  const user = await requireUser();
  const db = await createSupabaseServerClient();
  const { data: members } = await db
    .from('wedding_collaborators')
    .select('user_id,role,profiles(display_name)')
    .eq('wedding_id', weddingId)
    .order('created_at')
    .throwOnError();
  const { data: invites } = await db
    .from('wedding_invites')
    .select('id,email,created_at,expires_at')
    .eq('wedding_id', weddingId)
    .is('accepted_at', null)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('expires_at')
    .throwOnError();
  return (
    <section className="flex flex-col gap-6">
      <h1 className="font-heading text-3xl">Settings &amp; Team</h1>
      <p>
        /{wedding.slug} ·{' '}
        {wedding.published_at ? 'Slug locked' : 'Slug locks after publishing'} ·{' '}
        {wedding.locale} · {wedding.default_timezone}
      </p>
      <Team
        key={role}
        id={weddingId}
        owner={role === 'owner'}
        invites={invites}
        members={members.map((m) => ({
          id: m.user_id,
          name:
            (m.profiles.display_name || 'Member') +
            ' · ' +
            m.user_id.slice(-8) +
            (m.user_id === user.id ? ' (you)' : ''),
          editor: m.role === 'editor',
        }))}
      />
    </section>
  );
}
