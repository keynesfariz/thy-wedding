import { fileURLToPath } from 'node:url';

interface EnvFinding {
  readonly variable: string;
  readonly message: string;
}

interface EnvValidationResult {
  readonly ok: boolean;
  readonly errors: readonly EnvFinding[];
  readonly warnings: readonly EnvFinding[];
}

const MIN_SECRET_LENGTH = 32;
const MIN_SECRET_DISTINCT_CHARS = 8;

const PLACEHOLDER_PATTERNS = [
  /^<.+>$/,
  /^(?:your[-_]|changeme|placeholder|replace[-_]?me|todo|xxx+)/i,
  /your[-_](?:project|secret|key|token|url|domain|api)/i,
];

const MOCK_ENDPOINT_PATTERN =
  /(?:^|[./-])(?:mock|wiremock|prism|stub|fake)(?:[./-]|$)/i;

const FORBIDDEN_PUBLIC_SUPABASE_KEYS = [
  'NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY',
  'NEXT_PUBLIC_SUPABASE_SECRET_KEY',
] as const;

function trimmed(
  env: Record<string, string | undefined>,
  name: string,
): string | undefined {
  const value = env[name]?.trim();
  return value ? value : undefined;
}

function isPlaceholder(value: string): boolean {
  return PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(value));
}

export function isLocalHost(hostname: string): boolean {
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

function parseProductionHttpsUrl(
  raw: string,
): { readonly url: URL } | { readonly reason: string } {
  if (isPlaceholder(raw)) {
    return { reason: 'contains a placeholder value.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { reason: 'is not a valid URL.' };
  }
  if (parsed.protocol !== 'https:') {
    return { reason: 'must use https:// in production.' };
  }
  if (isLocalHost(parsed.hostname)) {
    return { reason: 'must not point to a localhost or loopback origin.' };
  }
  return { url: parsed };
}

function requireEnvValue(
  env: Record<string, string | undefined>,
  variable: string,
  errors: EnvFinding[],
  minLength = 1,
): string | undefined {
  const value = trimmed(env, variable);
  if (!value) {
    errors.push({ variable, message: 'is required in production.' });
    return undefined;
  }
  if (isPlaceholder(value)) {
    errors.push({ variable, message: 'contains a placeholder value.' });
    return undefined;
  }
  if (value.length < minLength) {
    errors.push({
      variable,
      message: `must be at least ${minLength} characters (received ${value.length}).`,
    });
    return undefined;
  }
  if (
    minLength >= MIN_SECRET_LENGTH &&
    new Set(value).size < MIN_SECRET_DISTINCT_CHARS
  ) {
    errors.push({
      variable,
      message: `has low entropy (must contain at least ${MIN_SECRET_DISTINCT_CHARS} distinct characters).`,
    });
    return undefined;
  }
  return value;
}

function requireAliasPair(
  env: Record<string, string | undefined>,
  primary: string,
  alias: string,
  errors: EnvFinding[],
): string | undefined {
  const primaryVal = trimmed(env, primary);
  const aliasVal = trimmed(env, alias);
  const selectedName = primaryVal ? primary : aliasVal ? alias : primary;
  const selectedVal = primaryVal ?? aliasVal;

  if (!selectedVal) {
    errors.push({
      variable: primary,
      message: `is required (set ${primary} or ${alias}).`,
    });
    return undefined;
  }
  if (isPlaceholder(selectedVal)) {
    errors.push({
      variable: selectedName,
      message: 'contains a placeholder value.',
    });
    return undefined;
  }
  return selectedVal;
}

function checkLeakedServerKey(
  env: Record<string, string | undefined>,
  serverKey: string | undefined,
  errors: EnvFinding[],
): void {
  for (const forbidden of FORBIDDEN_PUBLIC_SUPABASE_KEYS) {
    if (trimmed(env, forbidden)) {
      errors.push({
        variable: forbidden,
        message: 'must never be exposed with a NEXT_PUBLIC_ prefix.',
      });
    }
  }
  if (!serverKey) return;
  for (const [key, rawValue] of Object.entries(env)) {
    if (
      key.startsWith('NEXT_PUBLIC_') &&
      !FORBIDDEN_PUBLIC_SUPABASE_KEYS.includes(
        key as (typeof FORBIDDEN_PUBLIC_SUPABASE_KEYS)[number],
      ) &&
      rawValue?.trim() === serverKey
    ) {
      errors.push({
        variable: key,
        message:
          'matches a server-only Supabase key and must never be exposed under NEXT_PUBLIC_.',
      });
    }
  }
}

function checkSupabaseEnv(
  env: Record<string, string | undefined>,
  errors: EnvFinding[],
): void {
  const rawUrl = trimmed(env, 'NEXT_PUBLIC_SUPABASE_URL');
  if (!rawUrl) {
    errors.push({
      variable: 'NEXT_PUBLIC_SUPABASE_URL',
      message: 'is required in production.',
    });
  } else {
    const parsed = parseProductionHttpsUrl(rawUrl);
    if ('reason' in parsed) {
      errors.push({
        variable: 'NEXT_PUBLIC_SUPABASE_URL',
        message: parsed.reason,
      });
    }
  }

  requireAliasPair(
    env,
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    errors,
  );
  const serverKey = requireAliasPair(
    env,
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_SECRET_KEY',
    errors,
  );
  checkLeakedServerKey(env, serverKey, errors);
}

function checkUpstashEnv(
  env: Record<string, string | undefined>,
  errors: EnvFinding[],
): void {
  const rawUrl = trimmed(env, 'UPSTASH_REDIS_REST_URL');
  if (!rawUrl) {
    errors.push({
      variable: 'UPSTASH_REDIS_REST_URL',
      message:
        'is required with UPSTASH_REDIS_REST_TOKEN so rate limiting does not fall back to memory.',
    });
  } else {
    const parsed = parseProductionHttpsUrl(rawUrl);
    if ('reason' in parsed) {
      errors.push({
        variable: 'UPSTASH_REDIS_REST_URL',
        message: parsed.reason,
      });
    }
  }
  requireEnvValue(env, 'UPSTASH_REDIS_REST_TOKEN', errors);
}

function checkRateLimitHmacEnv(
  env: Record<string, string | undefined>,
  errors: EnvFinding[],
  warnings: EnvFinding[],
): void {
  const canonical = trimmed(env, 'RATE_LIMIT_HMAC_SECRET');
  const legacy = trimmed(env, 'RATE_LIMIT_IP_HMAC_SECRET');

  if (legacy && !canonical) {
    errors.push({
      variable: 'RATE_LIMIT_IP_HMAC_SECRET',
      message:
        'is a legacy name ignored at runtime; rename it to RATE_LIMIT_HMAC_SECRET.',
    });
    return;
  }
  if (legacy && canonical) {
    warnings.push({
      variable: 'RATE_LIMIT_IP_HMAC_SECRET',
      message:
        'is a legacy name ignored at runtime; remove it and keep RATE_LIMIT_HMAC_SECRET.',
    });
  }
  requireEnvValue(env, 'RATE_LIMIT_HMAC_SECRET', errors, MIN_SECRET_LENGTH);
}

function checkGeminiModelEnv(
  env: Record<string, string | undefined>,
  errors: EnvFinding[],
  warnings: EnvFinding[],
): void {
  const canonical = trimmed(env, 'GOOGLE_GENERATIVE_AI_MODEL');
  const draft = trimmed(env, 'GEMINI_CANVAS_MODEL');

  if (draft && !canonical) {
    errors.push({
      variable: 'GEMINI_CANVAS_MODEL',
      message:
        'is a draft name ignored at runtime; rename it to GOOGLE_GENERATIVE_AI_MODEL.',
    });
  } else {
    if (draft && canonical) {
      warnings.push({
        variable: 'GEMINI_CANVAS_MODEL',
        message:
          'is ignored at runtime; remove it and keep GOOGLE_GENERATIVE_AI_MODEL.',
      });
    }
    requireEnvValue(env, 'GOOGLE_GENERATIVE_AI_MODEL', errors);
  }

  const fallback = requireEnvValue(
    env,
    'GOOGLE_GENERATIVE_AI_FALLBACK_MODEL',
    errors,
  );
  if (fallback && !fallback.toLowerCase().includes('flash')) {
    warnings.push({
      variable: 'GOOGLE_GENERATIVE_AI_FALLBACK_MODEL',
      message: 'should normally point to a Gemini Flash fallback model.',
    });
  }
}

function checkGeminiBaseUrl(
  env: Record<string, string | undefined>,
  errors: EnvFinding[],
  warnings: EnvFinding[],
): void {
  const rawBaseUrl = trimmed(env, 'GOOGLE_GENERATIVE_AI_BASE_URL');
  if (!rawBaseUrl) return;

  const parsed = parseProductionHttpsUrl(rawBaseUrl);
  if ('reason' in parsed) {
    errors.push({
      variable: 'GOOGLE_GENERATIVE_AI_BASE_URL',
      message: parsed.reason,
    });
    return;
  }
  if (MOCK_ENDPOINT_PATTERN.test(parsed.url.hostname + parsed.url.pathname)) {
    errors.push({
      variable: 'GOOGLE_GENERATIVE_AI_BASE_URL',
      message: 'must not point to a mock or stub endpoint in production.',
    });
    return;
  }
  if (!parsed.url.hostname.toLowerCase().endsWith('googleapis.com')) {
    warnings.push({
      variable: 'GOOGLE_GENERATIVE_AI_BASE_URL',
      message: `points to a custom host (${parsed.url.hostname}); confirm this proxy is intentional.`,
    });
  }
}

function checkAppUrlEnv(
  env: Record<string, string | undefined>,
  errors: EnvFinding[],
): void {
  const rawAppUrl = trimmed(env, 'NEXT_PUBLIC_APP_URL');
  if (!rawAppUrl) {
    errors.push({
      variable: 'NEXT_PUBLIC_APP_URL',
      message: 'is required as the canonical HTTPS app origin.',
    });
    return;
  }
  if (rawAppUrl.endsWith('/')) {
    errors.push({
      variable: 'NEXT_PUBLIC_APP_URL',
      message: 'must not include a trailing slash.',
    });
    return;
  }
  const parsed = parseProductionHttpsUrl(rawAppUrl);
  if ('reason' in parsed) {
    errors.push({ variable: 'NEXT_PUBLIC_APP_URL', message: parsed.reason });
    return;
  }
  if (parsed.url.pathname !== '/' || parsed.url.search || parsed.url.hash) {
    errors.push({
      variable: 'NEXT_PUBLIC_APP_URL',
      message: 'must be a bare origin without path, query, or hash.',
    });
  }
}

function checkMediaSweepEnv(
  env: Record<string, string | undefined>,
  errors: EnvFinding[],
  warnings: EnvFinding[],
): void {
  if (trimmed(env, 'NEXT_PUBLIC_MEDIA_SWEEP_SECRET')) {
    errors.push({
      variable: 'NEXT_PUBLIC_MEDIA_SWEEP_SECRET',
      message: 'must never be exposed with a NEXT_PUBLIC_ prefix.',
    });
  }
  const secret = trimmed(env, 'MEDIA_SWEEP_SECRET');
  if (!secret) {
    warnings.push({
      variable: 'MEDIA_SWEEP_SECRET',
      message:
        'is unset; set it to match Supabase Vault media_sweep_secret for scheduled storage cleanup.',
    });
    return;
  }
  requireEnvValue(env, 'MEDIA_SWEEP_SECRET', errors, MIN_SECRET_LENGTH);
}

export function validateProductionEnv(
  env: Record<string, string | undefined>,
): EnvValidationResult {
  const errors: EnvFinding[] = [];
  const warnings: EnvFinding[] = [];

  checkSupabaseEnv(env, errors);
  checkUpstashEnv(env, errors);
  checkRateLimitHmacEnv(env, errors, warnings);
  requireEnvValue(env, 'GOOGLE_GENERATIVE_AI_API_KEY', errors);
  checkGeminiModelEnv(env, errors, warnings);
  checkGeminiBaseUrl(env, errors, warnings);
  checkAppUrlEnv(env, errors);
  checkMediaSweepEnv(env, errors, warnings);

  return {
    ok: errors.length === 0,
    errors,
    warnings,
  };
}

export function formatValidationReport(result: EnvValidationResult): string {
  const lines: string[] = [];
  if (result.ok) {
    lines.push('Production environment preflight passed.');
  } else {
    lines.push(
      `Production environment preflight failed with ${result.errors.length} error(s).`,
    );
  }
  for (const error of result.errors) {
    lines.push(`  [ERROR] ${error.variable}: ${error.message}`);
  }
  for (const warning of result.warnings) {
    lines.push(`  [WARN]  ${warning.variable}: ${warning.message}`);
  }
  return lines.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = validateProductionEnv(process.env);
  const report = formatValidationReport(result);
  if (result.ok) {
    console.log(report);
  } else {
    console.error(report);
    process.exitCode = 1;
  }
}
