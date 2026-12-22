import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const WIZARD_PATH = path.resolve(
  process.cwd(),
  'scripts/provision-production.sh',
);
const LIVE_EVAL_WORKFLOW_PATH = path.resolve(
  process.cwd(),
  '.github/workflows/live-ai-eval.yml',
);
const EVAL_SCRIPT_PATH = path.resolve(
  process.cwd(),
  'scripts/eval-ai-canvas.ts',
);

function readWizard(): string {
  return fs.readFileSync(WIZARD_PATH, 'utf8');
}

function readLiveEvalWorkflow(): string {
  return fs.readFileSync(LIVE_EVAL_WORKFLOW_PATH, 'utf8');
}

function extractOnBlock(yaml: string): string {
  const lines = yaml.split('\n');
  const startIdx = lines.findIndex((line) => /^on:\s*$/.test(line));
  if (startIdx === -1) return '';
  const endIdx = lines.findIndex(
    (line, idx) => idx > startIdx && /^[a-zA-Z0-9_-]+:/.test(line),
  );
  return lines
    .slice(startIdx, endIdx === -1 ? lines.length : endIdx)
    .join('\n');
}

describe('Production provisioning wizard contract (scripts/provision-production.sh)', () => {
  it('exists, is executable, and passes bash -n syntax validation', () => {
    expect(fs.existsSync(WIZARD_PATH)).toBe(true);
    const stat = fs.statSync(WIZARD_PATH);
    expect(stat.mode & 0o111).toBeGreaterThan(0);

    expect(() =>
      execFileSync('bash', ['-n', WIZARD_PATH], { stdio: 'pipe' }),
    ).not.toThrow();
  });

  it('supports stage resuming via flags and a state file outside tracked git files', () => {
    const script = readWizard();

    expect(script).toContain('--stage');
    expect(script).toContain('--from-stage');
    expect(script).toContain('STATE_FILE');

    const helpOutput = execFileSync('bash', [WIZARD_PATH, '--help'], {
      encoding: 'utf8',
    });
    expect(helpOutput).toContain('--stage');
    expect(helpOutput).toContain('--from-stage');
  });

  it('enforces secret hygiene with read -rs and 32-byte openssl secret generation', () => {
    const script = readWizard();

    expect(script).toContain('read -rs');
    expect(script).toContain('openssl rand -hex 32');
    expect(script).toContain('RATE_LIMIT_HMAC_SECRET');
    expect(script).toContain('MEDIA_SWEEP_SECRET');
  });

  it('covers all 5 provisioning stages, gates, and Slice 9.1/9.2 helpers', () => {
    const script = readWizard();

    for (const cli of ['supabase', 'vercel', 'bun', 'openssl', 'curl', 'jq']) {
      expect(script).toContain(cli);
    }

    expect(script).toContain('ap-southeast-1');
    expect(script).toContain('supabase db push');
    expect(script).toContain('supabase/seed.sql');
    expect(script).toContain('supabase/studio.sql');
    expect(script).toContain('/auth/callback');
    expect(script).toContain('supabase/deploy/pg-cron-sweepers.sql');
    expect(script).toContain('media_sweep_url');
    expect(script).toContain('media_sweep_secret');
    expect(script).toContain(
      'supabase db advisors --type security --fail-on warn',
    );
    expect(script).toContain('supabase/deploy/bootstrap-saas-admin.sql');
    expect(script).toContain('UPSTASH_REDIS_REST_URL');
    expect(script).toContain('UPSTASH_REDIS_REST_TOKEN');
    expect(script).toContain('GOOGLE_GENERATIVE_AI_API_KEY');
    expect(script).toContain('GOOGLE_GENERATIVE_AI_MODEL');
    expect(script).toContain('GOOGLE_GENERATIVE_AI_FALLBACK_MODEL');
    expect(script).toContain('keynesfariz/thy-wedding');
    expect(script).toContain('bun run verify:env');
    expect(script).toContain('bun run eval:ai-canvas');
    expect(script).toContain('bun run verify:production');
  });

  it('uses only canonical env var names with zero legacy drift', () => {
    const script = readWizard();

    expect(script).not.toContain('RATE_LIMIT_IP_HMAC_SECRET');
    expect(script).not.toContain('GEMINI_CANVAS_MODEL');
  });

  it("pipes founder_email via psql -f - (never -c with :'founder_email') and wires DATABASE_URL & SaaS Admin bootstrap into Stage 5", () => {
    const script = readWizard();

    expect(script).not.toMatch(/-c\s+["'][^"']*:'founder_email'/);
    expect(script).toContain('-v founder_email="$FOUNDER_EMAIL" -f -');
    expect(script).toContain('_bootstrap_saas_admin');
    expect(script).toContain('DATABASE_URL="$DATABASE_URL"');
  });
});

describe('Opt-in manual Paid-Tier Gemini eval workflow contract (.github/workflows/live-ai-eval.yml)', () => {
  it('exists and defines workflow_dispatch as its sole trigger (no pull_request, push, or schedule)', () => {
    expect(fs.existsSync(LIVE_EVAL_WORKFLOW_PATH)).toBe(true);
    const yaml = readLiveEvalWorkflow();
    const onBlock = extractOnBlock(yaml);

    expect(onBlock).not.toBe('');
    expect(onBlock).toMatch(/^\s{2}workflow_dispatch:/m);

    const triggerKeys = onBlock
      .split('\n')
      .slice(1)
      .filter((line) => /^\s{2}[a-z0-9_-]+:/i.test(line))
      .map((line) => line.trim().replace(/:.*/, ''));

    expect(triggerKeys).toEqual(['workflow_dispatch']);
    expect(onBlock).not.toMatch(/^\s{2}pull_request:/m);
    expect(onBlock).not.toMatch(/^\s{2}push:/m);
    expect(onBlock).not.toMatch(/^\s{2}schedule:/m);
  });

  it('supports optional model override inputs and reads GOOGLE_GENERATIVE_AI_API_KEY from secrets', () => {
    const yaml = readLiveEvalWorkflow();

    expect(yaml).toContain('google_generative_ai_model:');
    expect(yaml).toContain('google_generative_ai_fallback_model:');
    expect(yaml).toMatch(
      /GOOGLE_GENERATIVE_AI_API_KEY:\s*\$\{\{\s*secrets\.GOOGLE_GENERATIVE_AI_API_KEY\s*\}\}/,
    );
    expect(yaml).toContain('GOOGLE_GENERATIVE_AI_MODEL');
    expect(yaml).toContain('GOOGLE_GENERATIVE_AI_FALLBACK_MODEL');
    expect(yaml).not.toContain('GEMINI_CANVAS_MODEL');
  });

  it('runs bun run eval:ai-canvas and writes a non-PII GITHUB_STEP_SUMMARY with status, sanitizer warnings, latency, and cost', () => {
    const yaml = readLiveEvalWorkflow();
    const evalScript = fs.readFileSync(EVAL_SCRIPT_PATH, 'utf8');

    expect(yaml).toContain('bun run eval:ai-canvas');
    expect(yaml).toContain('$GITHUB_STEP_SUMMARY');
    expect(yaml.toLowerCase()).toContain('sanitizer');
    expect(yaml.toLowerCase()).toContain('latency');
    expect(yaml.toLowerCase()).toContain('usd');

    expect(evalScript).toContain('sanitizer_warnings_count');
  });
});
