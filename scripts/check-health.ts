import { spawnSync } from 'node:child_process';
import { checkHealth } from './health-policy';

const result = spawnSync(
  'fallow',
  ['health', '--targets', '--complexity', '--format', 'json', '--quiet'],
  {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
    maxBuffer: 32 * 1024 * 1024,
  },
);
if (result.error) throw result.error;
if (result.status !== 0 && result.status !== 1) {
  throw new Error('Fallow health failed: ' + result.stdout);
}
const report = JSON.parse(result.stdout);
const failures = checkHealth(report);
if (result.status) console.error(report.findings);
if (failures.length) console.error(failures.join('\n'));
process.exitCode = result.status || Number(failures.length > 0);
