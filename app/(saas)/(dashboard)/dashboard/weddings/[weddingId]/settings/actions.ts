'use server';
import { randomBytes } from 'node:crypto';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireUser, getWedding } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { digest } from '@/lib/wedding/token';

type State = { message?: string; link?: string };

export async function changeTeam(
  id: string,
  _previous: State,
  form: FormData,
): Promise<State> {
  const { role } = await getWedding(id);
  const user = await requireUser();
  const db = await createSupabaseServerClient();
  if (role === 'owner') return manageMember(db, id, user.id, form);
  if (role === 'editor' && form.get('action') === 'leave')
    return removeEditor(db, id, user.id, true);
  return { message: 'Owner only' };
}

type Client = Awaited<ReturnType<typeof createSupabaseServerClient>>;
async function removeEditor(
  db: Client,
  id: string,
  target: string,
  leaving = false,
) {
  const { error } = await db
    .from('wedding_collaborators')
    .delete()
    .eq('wedding_id', id)
    .eq('user_id', target)
    .eq('role', 'editor')
    .select('id')
    .single();
  return finishUpdate(id, error, { leaving });
}
function finishUpdate(
  id: string,
  error: unknown,
  { leaving, link }: { leaving?: boolean; link?: string } = {},
) {
  if (error) return failure;
  if (leaving) {
    revalidatePath('/dashboard', 'layout');
    redirect('/dashboard');
  }
  if (link) {
    revalidatePath('/dashboard/weddings/' + id + '/settings');
    return { link };
  }
  revalidatePath('/dashboard/weddings/' + id, 'layout');
  return {};
}
async function manageMember(
  db: Client,
  id: string,
  userId: string,
  form: FormData,
) {
  const target = String(form.get('target'));
  const action = form.get('action');
  switch (action) {
    case 'remove':
      return removeEditor(db, id, target);
    case 'transfer': {
      const { error } = await db.rpc('transfer_wedding_ownership', {
        p_wedding_id: id,
        p_new_owner_id: target,
      });
      return finishUpdate(id, error);
    }
    default:
      return manageInvite(db, id, userId, form);
  }
}
async function manageInvite(
  db: Client,
  id: string,
  userId: string,
  form: FormData,
) {
  const action = form.get('action');
  if (action === 'revoke') {
    const target = String(form.get('target'));
    const { error } = await db
      .from('wedding_invites')
      .update({ revoked_at: new Date().toISOString() })
      .eq('wedding_id', id)
      .eq('id', target)
      .is('accepted_at', null)
      .is('revoked_at', null)
      .select('id')
      .single();
    return finishUpdate(id, error);
  }
  if (action !== 'invite') return failure;
  const email = z
    .email()
    .safeParse(String(form.get('email')).trim().toLowerCase());
  if (!email.success) return { message: 'Enter a valid email address.' };
  const token = randomBytes(32).toString('base64url');
  const { error } = await db.from('wedding_invites').insert({
    email: email.data,
    wedding_id: id,
    invited_by: userId,
    token_hash: digest(token),
  });
  return finishUpdate(id, error, { link: '/invites/' + token });
}

const failure = {
  message: 'Unable to update the team. Refresh and try again.',
};
