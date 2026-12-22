import { fileURLToPath } from 'node:url';
import { validateProductionEnv } from './verify-env';
import {
  createLiveProductionDbProbe,
  runDatabaseInvariantChecks,
} from './verify-production-db';
import {
  checkUpstashPing,
  runPublicHttpChecks,
  runWeddingHttpChecks,
} from './verify-production-http';

export type CheckStatus = 'pass' | 'fail' | 'skip';

export interface VerificationCheck {
  readonly id: string;
  readonly label: string;
  readonly status: CheckStatus;
  readonly detail: string;
}

export interface VerificationReport {
  readonly ok: boolean;
  readonly baseUrl: string;
  readonly checks: readonly VerificationCheck[];
}

export interface VerifyProductionOptions {
  readonly baseUrl: string;
  readonly weddingSlug?: string;
  readonly skipDb: boolean;
  readonly allowLocal: boolean;
}

export interface CronJobRecord {
  readonly jobname: string;
  readonly schedule: string;
  readonly active: boolean;
}

export interface ProductionDbProbe {
  listActivePricingCatalogCodes(): Promise<readonly string[]>;
  listStudioGalleryDesignNames(): Promise<readonly string[]>;
  listCronJobs(): Promise<readonly CronJobRecord[]>;
  hasBootstrappedSaasAdmin(): Promise<boolean>;
}

export type FetchLike = (
  input: string | URL,
  init?: RequestInit,
) => Promise<Response>;

export interface VerifyProductionDeps {
  readonly env?: Record<string, string | undefined>;
  readonly fetchFn?: FetchLike;
  readonly dbProbe?: ProductionDbProbe;
}

function isLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.endsWith('.localhost')
  );
}

function readFlagValue(
  argv: readonly string[],
  index: number,
  flag: string,
): { readonly value: string; readonly nextIndex: number } {
  const arg = argv[index] ?? '';
  const eqIndex = arg.indexOf('=');
  if (eqIndex !== -1) {
    const value = arg.slice(eqIndex + 1).trim();
    if (!value) throw new Error(`Option ${flag} requires a value.`);
    return { value, nextIndex: index };
  }
  const value = argv[index + 1]?.trim();
  if (!value || value.startsWith('--')) {
    throw new Error(`Option ${flag} requires a value.`);
  }
  return { value, nextIndex: index + 1 };
}

function normalizeBaseUrl(rawUrl: string, allowLocal: boolean): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid --base-url value: ${rawUrl}`);
  }
  const isHttp = parsed.protocol === 'http:' || parsed.protocol === 'https:';
  if (!isHttp) {
    throw new Error(`--base-url must use http:// or https://.`);
  }
  if (
    !allowLocal &&
    (parsed.protocol !== 'https:' || isLocalHost(parsed.hostname))
  ) {
    throw new Error(
      'Non-HTTPS or localhost --base-url requires --allow-local.',
    );
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, '');
}

function applyArgFlag(
  argv: readonly string[],
  index: number,
  state: {
    baseUrl: string | undefined;
    weddingSlug: string | undefined;
    skipDb: boolean;
    allowLocal: boolean;
  },
): number {
  const arg = argv[index] ?? '';
  if (arg === '--skip-db') {
    state.skipDb = true;
    return index;
  }
  if (arg === '--allow-local') {
    state.allowLocal = true;
    return index;
  }
  if (arg === '--base-url' || arg.startsWith('--base-url=')) {
    const read = readFlagValue(argv, index, '--base-url');
    state.baseUrl = read.value;
    return read.nextIndex;
  }
  if (arg === '--wedding-slug' || arg.startsWith('--wedding-slug=')) {
    const read = readFlagValue(argv, index, '--wedding-slug');
    state.weddingSlug = read.value;
    return read.nextIndex;
  }
  throw new Error(`Unknown option: ${arg}`);
}

export function parseVerifyProductionArgs(
  argv: readonly string[],
  env: Record<string, string | undefined>,
): VerifyProductionOptions {
  const state = {
    baseUrl: env.NEXT_PUBLIC_APP_URL?.trim(),
    weddingSlug: undefined as string | undefined,
    skipDb: false,
    allowLocal: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    i = applyArgFlag(argv, i, state);
  }

  if (!state.baseUrl) {
    throw new Error(
      'Missing target URL. Pass --base-url <url> or set NEXT_PUBLIC_APP_URL.',
    );
  }

  return {
    baseUrl: normalizeBaseUrl(state.baseUrl, state.allowLocal),
    weddingSlug: state.weddingSlug,
    skipDb: state.skipDb,
    allowLocal: state.allowLocal,
  };
}

function runEnvPreflightCheck(
  options: VerifyProductionOptions,
  env: Record<string, string | undefined>,
): VerificationCheck {
  if (options.allowLocal || options.skipDb) {
    const mode = options.allowLocal ? '--allow-local' : '--skip-db';
    return {
      id: 'env-preflight',
      label: 'Production environment preflight',
      status: 'skip',
      detail: `Skipped in ${mode} mode.`,
    };
  }
  const result = validateProductionEnv(env);
  if (result.ok) {
    return {
      id: 'env-preflight',
      label: 'Production environment preflight',
      status: 'pass',
      detail:
        result.warnings.length > 0
          ? `Passed with ${result.warnings.length} warning(s).`
          : 'All required production environment variables valid.',
    };
  }
  const summary = result.errors
    .map((e) => `${e.variable} (${e.message})`)
    .join('; ');
  return {
    id: 'env-preflight',
    label: 'Production environment preflight',
    status: 'fail',
    detail: summary,
  };
}

export async function runProductionVerification(
  options: VerifyProductionOptions,
  deps: VerifyProductionDeps = {},
): Promise<VerificationReport> {
  const env = deps.env ?? process.env;
  const fetchFn = deps.fetchFn ?? fetch;
  const checks: VerificationCheck[] = [runEnvPreflightCheck(options, env)];

  const httpChecks = await runPublicHttpChecks(options.baseUrl, fetchFn);
  checks.push(...httpChecks);

  if (options.weddingSlug) {
    const weddingChecks = await runWeddingHttpChecks(
      options.baseUrl,
      options.weddingSlug,
      fetchFn,
    );
    checks.push(...weddingChecks);
  }

  checks.push(
    await checkUpstashPing(env, fetchFn, options.allowLocal || options.skipDb),
  );

  if (options.skipDb) {
    checks.push({
      id: 'db-invariants',
      label: 'Supabase database launch invariants',
      status: 'skip',
      detail: 'Skipped via --skip-db.',
    });
  } else {
    const dbProbe =
      deps.dbProbe ?? createLiveProductionDbProbe(env, options.allowLocal);
    const dbChecks = await runDatabaseInvariantChecks(dbProbe);
    checks.push(...dbChecks);
  }

  return {
    ok: checks.every((check) => check.status !== 'fail'),
    baseUrl: options.baseUrl,
    checks,
  };
}

export function formatVerificationReport(report: VerificationReport): string {
  const lines = [
    `Production smoke verification for ${report.baseUrl}: ${report.ok ? 'PASSED' : 'FAILED'}`,
  ];
  for (const check of report.checks) {
    const tag = check.status.toUpperCase().padEnd(4, ' ');
    lines.push(`  [${tag}] ${check.label}: ${check.detail}`);
  }
  return lines.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const options = parseVerifyProductionArgs(
      process.argv.slice(2),
      process.env,
    );
    const report = await runProductionVerification(options);
    const output = formatVerificationReport(report);
    if (report.ok) {
      console.log(output);
    } else {
      console.error(output);
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(
      error instanceof Error
        ? error.message
        : 'Production verification failed.',
    );
    process.exitCode = 1;
  }
}
