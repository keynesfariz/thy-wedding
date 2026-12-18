import { z } from 'zod';
import { limitMagicLink } from '@/lib/auth/limit';
import { destination } from '@/lib/auth/redirect';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== request.headers.get('host')
  )
    return new Response(null, { status: 403 });
  const body = await request.json().catch(() => null);
  const email = z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email())
    .safeParse(body?.email);
  if (!email.success) return new Response(null, { status: 400 });
  const blocked = await limitMagicLink(email.data, request.headers);
  if (blocked) return blocked;
  const callback = new URL('/auth/callback', origin);
  callback.searchParams.set(
    'next',
    destination(new URL(request.url).searchParams, false),
  );
  const client = await createSupabaseServerClient();
  const { error } = await client.auth.signInWithOtp({
    email: email.data,
    options: { emailRedirectTo: callback.href },
  });
  if (error && error.status && error.status >= 500)
    return new Response(null, { status: 503 });
  return new Response(null, { status: 202 });
}
