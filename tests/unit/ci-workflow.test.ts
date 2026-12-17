import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const WORKFLOW_PATH = path.resolve(process.cwd(), '.github/workflows/ci.yml');

function readWorkflow(): string {
  return fs.readFileSync(WORKFLOW_PATH, 'utf8');
}

function extractJobSection(yaml: string, jobId: string): string {
  const lines = yaml.split('\n');
  const jobsHeaderIdx = lines.findIndex((line) => /^jobs:\s*$/.test(line));
  if (jobsHeaderIdx === -1) {
    return '';
  }

  const startIdx = lines.findIndex(
    (line, idx) => idx > jobsHeaderIdx && line.startsWith(`  ${jobId}:`),
  );
  if (startIdx === -1) {
    return '';
  }

  const endIdx = lines.findIndex(
    (line, idx) => idx > startIdx && /^ {2}[a-z0-9_-]+:\s*$/.test(line),
  );
  return lines
    .slice(startIdx, endIdx === -1 ? lines.length : endIdx)
    .join('\n');
}

describe('GitHub Actions 4-job PR CI workflow contract', () => {
  it('exists and triggers on pull_request and push to main with concurrency cancellation', () => {
    expect(fs.existsSync(WORKFLOW_PATH)).toBe(true);
    const yaml = readWorkflow();

    expect(yaml).toMatch(/^on:\s*$/m);
    expect(yaml).toMatch(/^\s{2}pull_request:/m);
    expect(yaml).toMatch(/^\s{2}push:/m);
    expect(yaml).toMatch(/branches:\s*\[main\]|-\s+main/);
    expect(yaml).toMatch(/^concurrency:/m);
    expect(yaml).toContain('cancel-in-progress: true');
  });

  it('defines all 4 required jobs in parallel without inter-job needs', () => {
    const yaml = readWorkflow();
    const requiredJobs = [
      'static-and-build',
      'unit-and-security',
      'database-and-rls',
      'playwright-e2e',
    ] as const;

    for (const jobId of requiredJobs) {
      const section = extractJobSection(yaml, jobId);
      expect(section, `job "${jobId}" should be defined`).not.toBe('');
      expect(section, `job "${jobId}" must run in parallel`).not.toMatch(
        /^\s{4}needs:/m,
      );
      expect(section).toContain('runs-on: ubuntu-latest');
      expect(section).toContain('bun install --frozen-lockfile');
    }
  });

  it('configures static-and-build with full git history, typecheck, lint, fallow audit, and build', () => {
    const job = extractJobSection(readWorkflow(), 'static-and-build');

    expect(job).toContain('fetch-depth: 0');
    expect(job).toContain('bun run typecheck');
    expect(job).toContain('bun run lint');
    expect(job).toMatch(/fallow(?:@[0-9.]+)?\s+audit/);
    expect(job).toContain('--format json --quiet --explain');
    expect(job).toContain('bun run build');
  });

  it('configures unit-and-security to run deterministic unit tests', () => {
    const job = extractJobSection(readWorkflow(), 'unit-and-security');

    expect(job).toContain('bun run test:unit');
  });

  it('configures database-and-rls with Supabase CLI 3.6.0, drift checks, pgTAP, advisors, and integration tests', () => {
    const job = extractJobSection(readWorkflow(), 'database-and-rls');

    expect(job).toContain('supabase/setup-cli@v1');
    expect(job).toContain('version: 3.6.0');
    expect(job).toContain('supabase start');
    expect(job).toContain('supabase db reset');
    expect(job).toContain('supabase db schema declarative sync --exit-code');
    expect(job).toContain('supabase db diff');
    expect(job).toContain('supabase test db');
    expect(job).toContain(
      'supabase db advisors --type security --fail-on warn',
    );
    expect(job).toContain(
      'supabase db advisors --type performance --level warn --fail-on none',
    );
    expect(job).toContain('bun run test:integration');
  });

  it('configures playwright-e2e with browser caching, chromium install, build, smoke run, and failure report upload', () => {
    const job = extractJobSection(readWorkflow(), 'playwright-e2e');

    expect(job).toContain('~/.cache/ms-playwright');
    expect(job).toContain('playwright install --with-deps chromium');
    expect(job).toContain('bun run build');
    expect(job).toContain('bun run test:e2e');
    expect(job).toContain('if: failure()');
    expect(job).toContain('playwright-report');
  });

  it('requires zero production secrets, Upstash tokens, or Gemini API keys', () => {
    const yaml = readWorkflow();

    expect(yaml).not.toMatch(/\$\{\{\s*secrets\./);
    expect(yaml).not.toContain('UPSTASH_REDIS_REST_URL');
    expect(yaml).not.toContain('UPSTASH_REDIS_REST_TOKEN');
    expect(yaml).not.toContain('GEMINI_API_KEY');
    expect(yaml).not.toContain('GOOGLE_GENERATIVE_AI_API_KEY');
    expect(yaml).not.toContain('SUPABASE_ACCESS_TOKEN');
  });
});
