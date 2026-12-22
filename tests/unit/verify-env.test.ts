import { describe, expect, it } from 'vitest';
import {
  formatValidationReport,
  validateProductionEnv,
} from '../../scripts/verify-env';

const VALID_HMAC_SECRET = '9f8e7d6c5b4a3210fedcba9876543210abcdef0123456789';
const VALID_MEDIA_SWEEP_SECRET =
  '0123456789abcdef9876543210fedcba4b3c2d1e5f6a7b8c9d0e1f2a3b4c5d6e';

function makeValidEnv(
  overrides: Record<string, string | undefined> = {},
): Record<string, string | undefined> {
  return {
    NEXT_PUBLIC_SUPABASE_URL: 'https://abcdefghijklmno.supabase.co',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_valid_prod_key_123',
    SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_valid_service_role_key_456',
    UPSTASH_REDIS_REST_URL: 'https://usable-ant-12345.upstash.io',
    UPSTASH_REDIS_REST_TOKEN: 'AX_upstash_valid_token_789',
    RATE_LIMIT_HMAC_SECRET: VALID_HMAC_SECRET,
    GOOGLE_GENERATIVE_AI_API_KEY: 'AIzaSyValidPaidTierGeminiKey_12345',
    GOOGLE_GENERATIVE_AI_MODEL: 'gemini-2.5-pro',
    GOOGLE_GENERATIVE_AI_FALLBACK_MODEL: 'gemini-2.5-flash',
    NEXT_PUBLIC_APP_URL: 'https://thywedding.com',
    MEDIA_SWEEP_SECRET: VALID_MEDIA_SWEEP_SECRET,
    ...overrides,
  };
}

describe('validateProductionEnv', () => {
  it('accepts a valid production env with publishable and service_role keys', () => {
    const result = validateProductionEnv(makeValidEnv());

    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it('accepts legacy anon and secret Supabase key aliases', () => {
    const result = validateProductionEnv(
      makeValidEnv({
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: undefined,
        NEXT_PUBLIC_SUPABASE_ANON_KEY:
          'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.anon',
        SUPABASE_SERVICE_ROLE_KEY: undefined,
        SUPABASE_SECRET_KEY: 'sb_secret_alt_key_999',
      }),
    );

    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects missing required variables and placeholder values', () => {
    const result = validateProductionEnv({
      NEXT_PUBLIC_SUPABASE_URL: 'https://your-project.supabase.co',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'changeme',
      SUPABASE_SERVICE_ROLE_KEY: '<service-role-key>',
      UPSTASH_REDIS_REST_URL: '',
      UPSTASH_REDIS_REST_TOKEN: 'placeholder',
      RATE_LIMIT_HMAC_SECRET: 'your-secret-here-must-be-32-chars-long',
      GOOGLE_GENERATIVE_AI_API_KEY: 'REPLACE_ME',
      GOOGLE_GENERATIVE_AI_MODEL: '',
      GOOGLE_GENERATIVE_AI_FALLBACK_MODEL: '',
      NEXT_PUBLIC_APP_URL: '',
    });

    expect(result.ok).toBe(false);
    const errorVars = result.errors.map((e) => e.variable);
    expect(errorVars).toEqual(
      expect.arrayContaining([
        'NEXT_PUBLIC_SUPABASE_URL',
        'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
        'SUPABASE_SERVICE_ROLE_KEY',
        'UPSTASH_REDIS_REST_URL',
        'UPSTASH_REDIS_REST_TOKEN',
        'RATE_LIMIT_HMAC_SECRET',
        'GOOGLE_GENERATIVE_AI_API_KEY',
        'GOOGLE_GENERATIVE_AI_MODEL',
        'GOOGLE_GENERATIVE_AI_FALLBACK_MODEL',
        'NEXT_PUBLIC_APP_URL',
      ]),
    );
  });

  it('rejects non-HTTPS, localhost, and trailing-slash production origins', () => {
    const result = validateProductionEnv(
      makeValidEnv({
        NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
        UPSTASH_REDIS_REST_URL: 'http://localhost:8079',
        NEXT_PUBLIC_APP_URL: 'https://thywedding.com/',
      }),
    );

    expect(result.ok).toBe(false);
    expect(result.errors.map((e) => e.variable)).toEqual(
      expect.arrayContaining([
        'NEXT_PUBLIC_SUPABASE_URL',
        'UPSTASH_REDIS_REST_URL',
        'NEXT_PUBLIC_APP_URL',
      ]),
    );
  });

  it('fails if a Supabase server key is accidentally exposed under NEXT_PUBLIC_', () => {
    const byName = validateProductionEnv(
      makeValidEnv({
        NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY: 'leaked_service_key_value',
      }),
    );
    expect(byName.ok).toBe(false);
    expect(byName.errors.map((e) => e.variable)).toContain(
      'NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY',
    );

    const byValue = validateProductionEnv(
      makeValidEnv({
        NEXT_PUBLIC_LEAKED_KEY: 'sb_secret_valid_service_role_key_456',
      }),
    );
    expect(byValue.ok).toBe(false);
    expect(byValue.errors.map((e) => e.variable)).toContain(
      'NEXT_PUBLIC_LEAKED_KEY',
    );
  });

  it('enforces >= 32-char RATE_LIMIT_HMAC_SECRET and detects legacy RATE_LIMIT_IP_HMAC_SECRET', () => {
    const tooShort = validateProductionEnv(
      makeValidEnv({
        RATE_LIMIT_HMAC_SECRET: 'short-secret',
      }),
    );
    expect(tooShort.ok).toBe(false);
    expect(tooShort.errors.map((e) => e.variable)).toContain(
      'RATE_LIMIT_HMAC_SECRET',
    );

    const legacyOnly = validateProductionEnv(
      makeValidEnv({
        RATE_LIMIT_HMAC_SECRET: undefined,
        RATE_LIMIT_IP_HMAC_SECRET: VALID_HMAC_SECRET,
      }),
    );
    expect(legacyOnly.ok).toBe(false);
    expect(
      legacyOnly.errors.some(
        (e) =>
          e.variable === 'RATE_LIMIT_IP_HMAC_SECRET' &&
          e.message.includes('RATE_LIMIT_HMAC_SECRET'),
      ),
    ).toBe(true);

    const bothSet = validateProductionEnv(
      makeValidEnv({
        RATE_LIMIT_IP_HMAC_SECRET: VALID_HMAC_SECRET,
      }),
    );
    expect(bothSet.ok).toBe(true);
    expect(bothSet.warnings.map((w) => w.variable)).toContain(
      'RATE_LIMIT_IP_HMAC_SECRET',
    );
  });

  it('detects draft GEMINI_CANVAS_MODEL when GOOGLE_GENERATIVE_AI_MODEL is missing or duplicated', () => {
    const draftOnly = validateProductionEnv(
      makeValidEnv({
        GOOGLE_GENERATIVE_AI_MODEL: undefined,
        GEMINI_CANVAS_MODEL: 'gemini-2.5-pro',
      }),
    );
    expect(draftOnly.ok).toBe(false);
    expect(
      draftOnly.errors.some(
        (e) =>
          e.variable === 'GEMINI_CANVAS_MODEL' &&
          e.message.includes('GOOGLE_GENERATIVE_AI_MODEL'),
      ),
    ).toBe(true);

    const bothSet = validateProductionEnv(
      makeValidEnv({
        GEMINI_CANVAS_MODEL: 'gemini-2.5-pro',
      }),
    );
    expect(bothSet.ok).toBe(true);
    expect(bothSet.warnings.map((w) => w.variable)).toContain(
      'GEMINI_CANVAS_MODEL',
    );
  });

  it('rejects local, non-HTTPS, or mock GOOGLE_GENERATIVE_AI_BASE_URL in production', () => {
    for (const badUrl of [
      'http://127.0.0.1:4010/v1beta',
      'http://localhost:8787',
      'https://localhost:8443/v1',
      'https://mock-gemini.internal/v1',
    ]) {
      const result = validateProductionEnv(
        makeValidEnv({
          GOOGLE_GENERATIVE_AI_BASE_URL: badUrl,
        }),
      );
      expect(result.ok).toBe(false);
      expect(result.errors.map((e) => e.variable)).toContain(
        'GOOGLE_GENERATIVE_AI_BASE_URL',
      );
    }
  });

  it('never leaks raw secret values in findings or formatted reports', () => {
    const secretServiceKey = 'SUPER_SECRET_SERVICE_KEY_DO_NOT_PRINT_999';
    const secretHmac = 'SHORT_HMAC_SECRET_DO_NOT_PRINT';
    const secretUpstash = 'UPSTASH_TOKEN_DO_NOT_PRINT_888';
    const secretGemini = 'GEMINI_KEY_DO_NOT_PRINT_777';

    const result = validateProductionEnv({
      NEXT_PUBLIC_SUPABASE_URL: 'http://localhost:54321',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_pub_123',
      SUPABASE_SERVICE_ROLE_KEY: secretServiceKey,
      NEXT_PUBLIC_LEAKED_SERVICE: secretServiceKey,
      UPSTASH_REDIS_REST_URL: 'http://127.0.0.1:8079',
      UPSTASH_REDIS_REST_TOKEN: secretUpstash,
      RATE_LIMIT_HMAC_SECRET: secretHmac,
      RATE_LIMIT_IP_HMAC_SECRET: secretHmac,
      GOOGLE_GENERATIVE_AI_API_KEY: secretGemini,
      GOOGLE_GENERATIVE_AI_MODEL: 'gemini-2.5-pro',
      GOOGLE_GENERATIVE_AI_FALLBACK_MODEL: 'gemini-2.5-flash',
      NEXT_PUBLIC_APP_URL: 'https://thywedding.com/',
    });

    const serialized =
      JSON.stringify(result) + '\n' + formatValidationReport(result);

    expect(serialized).not.toContain(secretServiceKey);
    expect(serialized).not.toContain(secretHmac);
    expect(serialized).not.toContain(secretUpstash);
    expect(serialized).not.toContain(secretGemini);
  });

  it('emits non-blocking warnings for custom Gemini proxy, non-flash fallback, and unset MEDIA_SWEEP_SECRET', () => {
    const result = validateProductionEnv(
      makeValidEnv({
        GOOGLE_GENERATIVE_AI_BASE_URL: 'https://ai-proxy.thywedding.com/v1',
        GOOGLE_GENERATIVE_AI_FALLBACK_MODEL: 'gemini-2.5-pro',
        MEDIA_SWEEP_SECRET: undefined,
      }),
    );

    expect(result.ok).toBe(true);
    expect(result.warnings.map((w) => w.variable)).toEqual(
      expect.arrayContaining([
        'GOOGLE_GENERATIVE_AI_BASE_URL',
        'GOOGLE_GENERATIVE_AI_FALLBACK_MODEL',
        'MEDIA_SWEEP_SECRET',
      ]),
    );
    expect(formatValidationReport(result)).toContain(
      'Production environment preflight passed.',
    );
  });

  it('rejects NEXT_PUBLIC_APP_URL with path or query and exposed NEXT_PUBLIC_MEDIA_SWEEP_SECRET', () => {
    const result = validateProductionEnv(
      makeValidEnv({
        NEXT_PUBLIC_APP_URL: 'https://thywedding.com/app?foo=bar',
        NEXT_PUBLIC_MEDIA_SWEEP_SECRET: 'leaked_sweep_secret_value_1234567890',
      }),
    );

    expect(result.ok).toBe(false);
    expect(result.errors.map((e) => e.variable)).toEqual(
      expect.arrayContaining([
        'NEXT_PUBLIC_APP_URL',
        'NEXT_PUBLIC_MEDIA_SWEEP_SECRET',
      ]),
    );
  });

  it('rejects low-entropy secrets for RATE_LIMIT_HMAC_SECRET and MEDIA_SWEEP_SECRET', () => {
    const repeatedChar = validateProductionEnv(
      makeValidEnv({
        RATE_LIMIT_HMAC_SECRET: 'a'.repeat(32),
        MEDIA_SWEEP_SECRET: '01'.repeat(20),
      }),
    );

    expect(repeatedChar.ok).toBe(false);
    expect(repeatedChar.errors.map((e) => e.variable)).toEqual(
      expect.arrayContaining(['RATE_LIMIT_HMAC_SECRET', 'MEDIA_SWEEP_SECRET']),
    );
    expect(
      repeatedChar.errors.every((e) => e.message.includes('distinct')),
    ).toBe(true);
  });
});
