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
  const action = form.get('action');
  const target = String(form.get('target'));
  const path = '/dashboard/weddings/' + id;
  if (action === 'leave' && role === 'editor') {
    const { error } = await removeEditor(db, id, user.id);
    if (error) return failure;
    revalidatePath('/dashboard', 'layout');
    redirect('/dashboard');
  }
  if (role !== 'owner') return { message: 'Owner only' };
  if (action === 'invite') {
    return invite(db, id, user.id, form);
  }
  const result = await manageMember(db, id, action, target);
  if (result.error) return failure;
  revalidatePath(path, 'layout');
  return {};
}

type Client = Awaited<ReturnType<typeof createSupabaseServerClient>>;
function removeEditor(db: Client, id: string, target: string) {
  return db
    .from('wedding_collaborators')
    .delete()
    .eq('wedding_id', id)
    .eq('user_id', target)
    .eq('role', 'editor')
    .select('id')
    .single();
}
function manageMember(
  db: Client,
  id: string,
  action: FormDataEntryValue | null,
  target: string,
) {
  switch (action) {
    case 'remove':
      return removeEditor(db, id, target);
    case 'transfer':
      return db.rpc('transfer_wedding_ownership', {
        p_wedding_id: id,
        p_new_owner_id: target,
      });
    case 'revoke':
      return db
        .from('wedding_invites')
        .update({ revoked_at: new Date().toISOString() })
        .eq('wedding_id', id)
        .eq('id', target)
        .is('accepted_at', null)
        .is('revoked_at', null)
        .select('id')
        .single();
    default:
      return { error: true };
  }
}
const failure = {
  message: 'Unable to update the team. Refresh and try again.',
};
async function invite(db: Client, id: string, userId: string, form: FormData) {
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
  if (error) return failure;
  revalidatePath('/dashboard/weddings/' + id + '/settings');
  return { link: '/invites/' + token };
}
