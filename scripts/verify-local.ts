import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { getSupabaseAdminEnv, getSupabasePublicEnv } from '../lib/supabase/env';
import { createSupabaseServerClient } from '../lib/supabase/server';
import { checkDatabase, checkFunctions, checkLocalKeys } from './local-db';

async function schema({ url, key }: { url: string; key: string }, token = key) {
  const result = await fetch(new URL('/rest/v1/', url), {
    headers: { apikey: key, Authorization: 'Bearer ' + token },
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  if (!result.ok)
    throw Error(
      'Cannot access local Supabase API. Check the keys in .env.local.',
    );
  return result.json();
}

async function verifySession(token: string, userId: string) {
  const jar = new Map<string, string>();
  const server = () =>
    createSupabaseServerClient({
      getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
      setAll: (items) => {
        for (const { name, value } of items) jar.set(name, value);
      },
    });
  const login = await server();
  const {
    data: { session },
  } = await login.auth.verifyOtp({ token_hash: token, type: 'email' });
  if (!session) throw Error('Local magic link authentication failed.');
  try {
    // Read through a fresh server client to exercise session cookie restoration.
    const client = await server();
    const { data: profile } = await client
      .from('profiles')
      .select('id')
      .eq('id', userId)
      .single();
    if (!profile)
      throw Error('The signed-in user could not read their profile.');
    checkFunctions(await schema(getSupabasePublicEnv(), session.access_token), [
      'create_wedding',
      'accept_wedding_invite',
      'transfer_wedding_ownership',
      'reorder_home',
      'reorder_events',
      'save_faqs',
      'wedding_media_usage',
    ]);
  } finally {
    await login.auth.signOut();
  }
}

async function smokeTest() {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: 'verify-' + crypto.randomUUID() + '@example.com',
  });
  if (error)
    throw Error(
      'Could not create local test user. Check Supabase Auth and the service key.',
    );
  try {
    await verifySession(data.properties.hashed_token, data.user.id);
  } finally {
    const cleanup = await admin.auth.admin.deleteUser(data.user.id);
    if (cleanup.error)
      throw Error('Could not remove the temporary local verification user.');
  }
}

try {
  const stack = checkDatabase();
  const admin = getSupabaseAdminEnv();
  checkLocalKeys(stack, getSupabasePublicEnv().key, admin.key);
  checkFunctions(await schema(admin), [
    'reserve_media_upload',
    'confirm_media_upload',
    'delete_media_asset',
    'wedding_media_usage',
    'expire_stale_pending_media',
    'media_cleanup_candidates',
    'prune_expired_media',
  ]);
  await smokeTest();
  console.log(
    'Local API functions, authentication and profile access verified.',
  );
} catch (error) {
  console.error(
    error instanceof Error ? error.message : 'Local verification failed.',
  );
  process.exitCode = 1;
}
