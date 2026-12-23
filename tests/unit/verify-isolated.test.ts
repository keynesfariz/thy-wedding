import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, expect, it } from 'vitest';

const runner = resolve('scripts/verify-isolated.sh');
const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0))
    rmSync(root, { recursive: true, force: true });
});

function verify(args: string[], fail = '') {
  const cwd = mkdtempSync(join(tmpdir(), 'verify-fixture-'));
  roots.push(cwd);
  execFileSync('git', ['init', '-q'], { cwd });
  const bun = join(cwd, 'bun');
  writeFileSync(
    bun,
    `#!/bin/sh
echo "$*" >> "$CALLS"
if [ -n "$FAIL_STEP" ] && [ "$2" = "$FAIL_STEP" ]; then
  mkdir -p test-results/case
  for name in browser-diagnostics.json error-context.md test-failed-1.png; do
    echo fixture > "test-results/case/$name"
  done
  exit 7
fi
`,
  );
  chmodSync(bun, 0o755);
  const calls = join(cwd, 'calls');
  const result = spawnSync('bash', [runner, ...args], {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: cwd + ':' + process.env.PATH,
      CALLS: calls,
      FAIL_STEP: fail,
    },
  });
  return { ...result, cwd, calls: readFileSync(calls, 'utf8') };
}

it('keeps running independent suites and preserves failure evidence', () => {
  const result = verify([], 'test:e2e:dev');
  expect(result.status).not.toBe(0);
  expect(result.calls).toContain('run test:e2e:mobile');
  expect(result.stdout).toContain('FAIL test:e2e:dev');
  expect(result.stdout).toContain('PASS test:e2e:mobile');
  const files = readdirSync(join(result.cwd, 'isolated-reports'), {
    recursive: true,
    encoding: 'utf8',
  });
  for (const name of [
    'browser-diagnostics.json',
    'error-context.md',
    'test-failed-1.png',
    'summary.txt',
  ]) {
    expect(
      files.some((file) => file.endsWith('/' + name)),
      name,
    ).toBe(true);
  }
});

it('skips only the production suites when their build fails', () => {
  const result = verify([], 'build');
  expect(result.status).not.toBe(0);
  expect(result.calls).toContain('run test:e2e:dev');
  expect(result.calls).not.toContain('run test:e2e:mobile');
  expect(result.stdout).toContain('SKIP test:e2e ');
  expect(result.stdout).toContain('SKIP test:e2e:mobile ');
});

it('forwards a focused mobile selection and runs its build once', () => {
  const result = verify(['mobile', '--grep', 'guest filters']);
  expect(result.status, result.stderr).toBe(0);
  expect(
    result.calls.split('\n').filter((line) => line.startsWith('run ')),
  ).toEqual(['run build', 'run test:e2e:mobile --grep guest filters']);
});
