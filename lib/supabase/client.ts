import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { getSupabasePublicEnv } from './env';

export function createSupabaseBrowserClient(): SupabaseClient<Database> {
  const { url, key } = getSupabasePublicEnv();
  return createBrowserClient<Database>(url, key);
}
