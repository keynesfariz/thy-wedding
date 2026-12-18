import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { z } from 'zod';
import { getSupabasePublicEnv } from '../lib/supabase/env';

const history = z.object({
  migrations: z
    .array(z.object({ local: z.string(), remote: z.string() }))
    .min(1),
});

export function pendingMigrations(input: unknown) {
  const { migrations } = history.parse(input);
  if (
    migrations.some(
      ({ local, remote }) => !local || (remote && remote !== local),
    )
  ) {
    throw Error(
      'Local migration history diverged. Review supabase migration list before applying changes.',
    );
  }
  return migrations.filter(({ remote }) => !remote).map(({ local }) => local);
}

function localPort(url: string) {
  const match = /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\]):(\d+)\/?$/.exec(
    url,
  );
  if (!match)
    throw Error(
      'Expected a local Supabase URL. Check NEXT_PUBLIC_SUPABASE_URL.',
    );
  return match[1];
}

export function checkLocalTarget(api: string, configured: string) {
  if (localPort(api) !== localPort(configured)) {
    throw Error(
      'App and local Supabase ports differ. Check .env.local against supabase status.',
    );
  }
}

function supabase(...args: string[]) {
  const result = spawnSync('supabase', args, {
    encoding: 'utf8',
    timeout: 120000,
  });
  if (result.status !== 0) {
    throw Error(
      `supabase ${args.join(' ')} failed. Check the CLI and run supabase start.`,
    );
  }
  return result.stdout;
}

function pending() {
  return pendingMigrations(
    JSON.parse(supabase('migration', 'list', '--output-format', 'json')),
  );
}

export function checkDatabase(migrate = false) {
  const status = z
    .record(z.string(), z.unknown())
    .parse(JSON.parse(supabase('status', '-o', 'json')));
  checkLocalTarget(
    z.string().parse(status.API_URL),
    getSupabasePublicEnv().url,
  );
  let versions = pending();
  if (versions.length && migrate) {
    console.log('Applying local migrations:', versions.join(', '));
    supabase('migration', 'up');
    versions = pending();
  }
  if (versions.length) {
    throw Error(
      `Pending local migrations (${versions.length}): ${versions.join(', ')}. Run bun run db:migrate.`,
    );
  }
  console.log('Local Supabase migration history is current.');
  return status;
}

export function checkLocalKeys(
  stack: Record<string, unknown>,
  publicKey: string,
  adminKey: string,
) {
  if (![stack.PUBLISHABLE_KEY, stack.ANON_KEY].includes(publicKey))
    throw Error('Public key does not match local Supabase.');
  if (![stack.SECRET_KEY, stack.SERVICE_ROLE_KEY].includes(adminKey))
    throw Error('Server key does not match local Supabase.');
}

type Rpc =
  keyof import('../lib/supabase/database.types').Database['public']['Functions'];

export function checkFunctions(api: unknown, required: Rpc[]) {
  const { paths } = z
    .object({
      paths: z.record(z.string(), z.object({ post: z.unknown().optional() })),
    })
    .parse(api);
  const missing = required.filter((name) => !paths['/rpc/' + name]?.post);
  if (missing.length)
    throw Error(
      'Missing local RPCs: ' +
        missing.join(', ') +
        '. Check migrations and API grants.',
    );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    checkDatabase(process.argv[2] === 'migrate');
  } catch (error) {
    console.error(
      error instanceof Error ? error.message : 'Database check failed.',
    );
    process.exitCode = 1;
  }
}
