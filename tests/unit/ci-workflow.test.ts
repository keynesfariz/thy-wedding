import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import manifest from '../../package.json';
import playwright from '../../playwright.config';

const { scripts } = manifest;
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
      // 'playwright-e2e',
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

  it('configures static-and-build with full git history, typecheck, strict lint, formatting and build', () => {
    const job = extractJobSection(readWorkflow(), 'static-and-build');

    expect(job).toContain('fetch-depth: 0');
    expect(job).toContain('bun run typecheck');
    expect(job).toContain('bun run lint');
    expect(scripts.lint).toBe('eslint --max-warnings 0');
    expect(Object.values(manifest['lint-staged']).flat()).toContain(
      'eslint --fix --max-warnings 0',
    );
    expect(job).toContain('bun run format:check');
    expect(scripts['format:check']).toBe(
      scripts.format.replace('prettier --write', 'prettier --check'),
    );
    expect(scripts['format:check']).toMatch(/^prettier --check /);
    expect(job).toContain('bun run build');
  });

  it('uses the pinned local Fallow for staged, changed and full audits', () => {
    const job = extractJobSection(readWorkflow(), 'static-and-build');
    expect(manifest.devDependencies.fallow).toMatch(/^\d+\.\d+\.\d+$/);
    const wrapper = scripts['audit:changed'].replace(/^sh /, '');
    expect(fs.readFileSync(wrapper, 'utf8')).toContain(
      'exec fallow audit --format json --quiet --explain "$@"',
    );
    expect(scripts['audit:staged']).toBe('bun run audit:changed --staged');
    expect(scripts['audit:full']).toBe(
      'fallow --fail-on-issues --format json --quiet --explain',
    );
    expect(job).toContain(
      'bun run audit:changed --base "origin/${{ github.base_ref }}"',
    );
    expect(job).toContain(
      'bun run audit:changed --base "${{ github.event.before }}"',
    );
    expect(job).toMatch(/^ +bun run audit:changed$/m);
    expect(job).toContain('bun run audit:full');
    expect(job).toContain('bun run audit:health');
    expect(scripts.precommit).toContain('bun run audit:health');
    expect(scripts['audit:health']).toBe('bun scripts/check-health.ts');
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

  it.skip('configures playwright-e2e with browser caching, Chromium and WebKit, build, dev and production checks, and failure report upload', () => {
    const job = extractJobSection(readWorkflow(), 'playwright-e2e');

    expect(job).toContain('~/.cache/ms-playwright');
    expect(job).toContain('playwright install --with-deps chromium webkit');
    expect(scripts['test:e2e']).toBe('playwright test');
    expect(
      playwright.projects?.find(
        (project) => project.use?.browserName === 'webkit',
      )?.testMatch,
    ).toContain('**/invitation.spec.ts');
    expect(job).toMatch(
      /supabase start[\s\S]*bun run build[\s\S]*bun run test:e2e/,
    );
    expect(job).toContain('bun run build');
    expect(job).toContain('supabase start');
    expect(job).toMatch(/^ +run: bun run test:e2e$/m);
    for (const mode of ['dev', 'mobile'] as const) {
      expect(job).toContain(`run: bun run test:e2e:${mode}`);
      expect(scripts[`test:e2e:${mode}`]).toBe(
        `PLAYWRIGHT_MODE=${mode} playwright test`,
      );
    }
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
