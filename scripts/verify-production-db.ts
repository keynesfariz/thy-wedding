import { spawnSync } from 'node:child_process';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../lib/supabase/database.types';
import { SEEDED_STUDIO_DESIGN_NAMES } from './verify-production-http';
import type {
  CronJobRecord,
  ProductionDbProbe,
  VerificationCheck,
} from './verify-production';

const BASELINE_PRICING_CATALOG_CODES = [
  'base_wedding',
  'feature_smart_rsvp',
  'feature_love_story',
  'feature_photo_gallery',
  'feature_video_embed',
  'feature_cash_fund_registry',
  'feature_wishes',
  'exclusive_design_upgrade',
  'credit_pack_10',
  'credit_pack_25',
] as const;

const REQUIRED_CRON_JOBS = [
  'thywedding_expire_stale_pending_media',
  'thywedding_reclaim_stale_generation_runs',
] as const;

const EXPECTED_CRON_SCHEDULE = '*/5 * * * *';

const CRON_JOBS_SQL = `
SELECT jobname, schedule, active
FROM cron.job
WHERE jobname IN (
  'thywedding_expire_stale_pending_media',
  'thywedding_reclaim_stale_generation_runs'
)
ORDER BY jobname;
`;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Database check failed.';
}

async function checkPricingCatalog(
  probe: ProductionDbProbe,
): Promise<VerificationCheck> {
  const label = 'DB pricing_catalog (10 active baseline items)';
  try {
    const codes = new Set(await probe.listActivePricingCatalogCodes());
    const missing = BASELINE_PRICING_CATALOG_CODES.filter(
      (code) => !codes.has(code),
    );
    return {
      id: 'db-pricing-catalog',
      label,
      status: missing.length === 0 ? 'pass' : 'fail',
      detail:
        missing.length === 0
          ? `All ${BASELINE_PRICING_CATALOG_CODES.length} active baseline pricing_catalog items present.`
          : `Missing active pricing_catalog items: ${missing.join(', ')}.`,
    };
  } catch (error) {
    return {
      id: 'db-pricing-catalog',
      label,
      status: 'fail',
      detail: errorMessage(error),
    };
  }
}

async function checkStudioGallery(
  probe: ProductionDbProbe,
): Promise<VerificationCheck> {
  const label = 'DB public_gallery_designs (4 Studio Designs)';
  try {
    const names = new Set(await probe.listStudioGalleryDesignNames());
    const missing = SEEDED_STUDIO_DESIGN_NAMES.filter(
      (name) => !names.has(name),
    );
    return {
      id: 'db-studio-gallery',
      label,
      status: missing.length === 0 ? 'pass' : 'fail',
      detail:
        missing.length === 0
          ? `All ${SEEDED_STUDIO_DESIGN_NAMES.length} Studio Designs present in public_gallery_designs.`
          : `Missing Studio Designs in public_gallery_designs: ${missing.join(', ')}.`,
    };
  } catch (error) {
    return {
      id: 'db-studio-gallery',
      label,
      status: 'fail',
      detail: errorMessage(error),
    };
  }
}

function validateCronJob(
  jobname: string,
  job: CronJobRecord | undefined,
): string | null {
  if (!job) return `${jobname} is missing`;
  if (!job.active) return `${jobname} is inactive`;
  if (job.schedule.trim() !== EXPECTED_CRON_SCHEDULE) {
    return `${jobname} has schedule "${job.schedule}" (expected "${EXPECTED_CRON_SCHEDULE}")`;
  }
  return null;
}

async function checkPgCronSweepers(
  probe: ProductionDbProbe,
): Promise<VerificationCheck> {
  const label = 'DB pg_cron 5-minute sweepers';
  try {
    const jobs = await probe.listCronJobs();
    const byName = new Map(jobs.map((job) => [job.jobname, job]));
    const issues = REQUIRED_CRON_JOBS.map((name) =>
      validateCronJob(name, byName.get(name)),
    ).filter((issue): issue is string => issue !== null);
    return {
      id: 'db-pg-cron',
      label,
      status: issues.length === 0 ? 'pass' : 'fail',
      detail:
        issues.length === 0
          ? 'Both 5-minute pg_cron sweepers are scheduled and active.'
          : issues.join('; '),
    };
  } catch (error) {
    return {
      id: 'db-pg-cron',
      label,
      status: 'fail',
      detail: errorMessage(error),
    };
  }
}

async function checkSaasAdminBootstrap(
  probe: ProductionDbProbe,
): Promise<VerificationCheck> {
  const label = 'DB auth.users SaaS Admin bootstrap';
  try {
    const ok = await probe.hasBootstrappedSaasAdmin();
    return {
      id: 'db-saas-admin',
      label,
      status: ok ? 'pass' : 'fail',
      detail: ok
        ? 'Verified at least one auth.users account with raw_app_meta_data.is_saas_admin = true.'
        : 'No auth.users account found with raw_app_meta_data.is_saas_admin = true.',
    };
  } catch (error) {
    return {
      id: 'db-saas-admin',
      label,
      status: 'fail',
      detail: errorMessage(error),
    };
  }
}

export async function runDatabaseInvariantChecks(
  probe: ProductionDbProbe,
): Promise<VerificationCheck[]> {
  return Promise.all([
    checkPricingCatalog(probe),
    checkStudioGallery(probe),
    checkPgCronSweepers(probe),
    checkSaasAdminBootstrap(probe),
  ]);
}

function parseCronJobsTsv(stdout: string): CronJobRecord[] {
  return stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [jobname = '', schedule = '', rawActive = ''] = line.split('\t');
      return {
        jobname: jobname.trim(),
        schedule: schedule.trim(),
        active:
          rawActive.trim().toLowerCase() === 't' ||
          rawActive.trim().toLowerCase() === 'true',
      };
    });
}

function resolveLocalSupabaseDbUrl(): string | undefined {
  const status = spawnSync('supabase', ['status', '-o', 'json'], {
    encoding: 'utf8',
    timeout: 15_000,
  });
  if (status.status !== 0 || !status.stdout) return undefined;
  try {
    const parsed = JSON.parse(status.stdout) as { DB_URL?: unknown };
    return typeof parsed.DB_URL === 'string' && parsed.DB_URL.trim()
      ? parsed.DB_URL.trim()
      : undefined;
  } catch {
    return undefined;
  }
}

function queryCronJobsViaPsql(
  env: Record<string, string | undefined>,
  allowLocal: boolean,
): CronJobRecord[] {
  const dbUrl =
    env.DATABASE_URL?.trim() ||
    env.SUPABASE_DB_URL?.trim() ||
    (allowLocal ? resolveLocalSupabaseDbUrl() : undefined);
  if (!dbUrl) {
    throw new Error(
      'DATABASE_URL (or SUPABASE_DB_URL) is required to query cron.job for pg_cron sweeper verification.',
    );
  }
  const result = spawnSync(
    'psql',
    [dbUrl, '-v', 'ON_ERROR_STOP=1', '-AtF', '\t', '-c', CRON_JOBS_SQL],
    { encoding: 'utf8', timeout: 15_000 },
  );
  if (result.error) {
    throw new Error(
      `Unable to execute psql to verify cron.job (${result.error.message}).`,
    );
  }
  if (result.status !== 0) {
    throw new Error(
      'psql query against cron.job failed. Confirm pg_cron is enabled and DATABASE_URL has access to cron.job.',
    );
  }
  return parseCronJobsTsv(result.stdout);
}

function createAdminClientFromEnv(
  env: Record<string, string | undefined>,
): SupabaseClient<Database> {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim() || env.SUPABASE_URL?.trim();
  const key =
    env.SUPABASE_SERVICE_ROLE_KEY?.trim() || env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key) {
    throw new Error(
      'NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for database verification.',
    );
  }
  return createClient<Database>(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

async function hasAnySaasAdminUser(
  client: SupabaseClient<Database>,
): Promise<boolean> {
  const perPage = 200;
  for (let page = 1; page <= 50; page += 1) {
    const { data, error } = await client.auth.admin.listUsers({
      page,
      perPage,
    });
    if (error) {
      throw new Error(`Failed to query auth.users: ${error.message}`);
    }
    const users = data.users ?? [];
    if (users.some((user) => user.app_metadata?.is_saas_admin === true)) {
      return true;
    }
    if (users.length < perPage) {
      return false;
    }
  }
  return false;
}

export function createLiveProductionDbProbe(
  env: Record<string, string | undefined>,
  allowLocal: boolean,
): ProductionDbProbe {
  let cachedClient: SupabaseClient<Database> | null = null;
  const getClient = () => {
    cachedClient ??= createAdminClientFromEnv(env);
    return cachedClient;
  };

  return {
    async listActivePricingCatalogCodes() {
      const { data, error } = await getClient()
        .from('pricing_catalog')
        .select('code')
        .eq('is_active', true);
      if (error) {
        throw new Error(`Failed to query pricing_catalog: ${error.message}`);
      }
      return (data ?? []).map((row) => row.code);
    },
    async listStudioGalleryDesignNames() {
      const { data, error } = await getClient()
        .from('public_gallery_designs')
        .select('name')
        .eq('kind', 'studio');
      if (error) {
        throw new Error(
          `Failed to query public_gallery_designs: ${error.message}`,
        );
      }
      return (data ?? [])
        .map((row) => row.name)
        .filter((name): name is string => typeof name === 'string');
    },
    async listCronJobs() {
      return queryCronJobsViaPsql(env, allowLocal);
    },
    async hasBootstrappedSaasAdmin() {
      return hasAnySaasAdminUser(getClient());
    },
  };
}
