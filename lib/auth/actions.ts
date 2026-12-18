'use server';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function signOut() {
  const { error } = await (
    await createSupabaseServerClient()
  ).auth.signOut({ scope: 'local' });
  if (error) throw error;
  redirect('/login');
}
