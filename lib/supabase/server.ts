import { createServerClient, type CookieMethodsServer } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import type { Database } from './database.types';
import { getSupabasePublicEnv } from './env';

export async function createSupabaseServerClient(
  cookieAdapter?: CookieMethodsServer,
): Promise<SupabaseClient<Database>> {
  const { url, key } = getSupabasePublicEnv();

  if (cookieAdapter) {
    return createServerClient<Database>(url, key, {
      cookies: cookieAdapter,
    });
  }

  const cookieStore = await cookies();

  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Ignored when called from a read-only Server Component; Proxy refreshes sessions.
        }
      },
    },
  });
}
