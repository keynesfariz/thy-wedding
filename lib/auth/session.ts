import { io } from 'next/cache';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const client = cache(async () => {
  // Supabase checks session expiry using Date.now() during initialization.
  await io();
  return createSupabaseServerClient();
});

export const requireUser = cache(async () => {
  const {
    data: { user },
  } = await (await client()).auth.getUser();
  if (!user) redirect('/login');
  return user;
});

export const getProfile = cache(async () => {
  const user = await requireUser();
  const supabase = await client();
  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()
    .throwOnError();
  return data;
});

export const getMemberships = cache(async () => {
  const user = await requireUser();
  const supabase = await client();
  const { data } = await supabase
    .from('wedding_collaborators')
    .select('*')
    .eq('user_id', user.id)
    .throwOnError();
  return data;
});
