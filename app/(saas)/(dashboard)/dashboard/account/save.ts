'use server';
import { requireUser } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
function displayName(value: FormDataEntryValue | null) {
  return typeof value === 'string' ? value.trim() : '';
}

export async function saveName(_: string, form: FormData) {
  const user = await requireUser();
  const name = displayName(form.get('name'));
  if (!name || Array.from(name).length > 80) return 'Enter 1–80 characters.';
  const client = await createSupabaseServerClient();
  const { error } = await client
    .from('profiles')
    .update({ display_name: name })
    .eq('id', user.id)
    .select('id')
    .single();
  if (error) return 'Unable to save your name. Try again.';
  revalidatePath('/dashboard/account');
  return 'Name saved';
}
