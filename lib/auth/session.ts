import { io } from 'next/cache';
import { cache } from 'react';
import { redirect, notFound } from 'next/navigation';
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
  const pageSize = 1000;
  const memberships = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data } = await supabase
      .from('wedding_collaborators')
      .select('*, weddings(slug)')
      .eq('user_id', user.id)
      .order('id')
      .range(offset, offset + pageSize - 1)
      .throwOnError();
    memberships.push(...data);
    if (data.length < pageSize) return memberships;
  }
});

export const getWedding = cache(async (weddingId: string) => {
  const membership = (await getMemberships()).find(
    (m) => m.wedding_id === weddingId,
  );
  if (!membership) notFound();
  const { data: wedding } = await (
    await client()
  )
    .from('weddings')
    .select(
      'id,slug,locale,default_timezone,published_at,published_design_version_id,status,is_paid,partners,wishes_require_approval,primary_countdown_occasion_id,starter_credits_remaining',
    )
    .eq('id', weddingId)
    .maybeSingle()
    .throwOnError();
  if (!wedding) notFound();
  return { wedding, role: membership.role };
});
