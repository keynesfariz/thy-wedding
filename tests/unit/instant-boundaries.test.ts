import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const AUTHENTICATED_SAAS_GROUPS = [
  'app/(saas)/(admin)',
  'app/(saas)/(dashboard)',
  'app/(saas)/(onboarding)',
] as const;

function collectPageFiles(rootDir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(rootDir)) return results;

  for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
    const fullPath = path.join(rootDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectPageFiles(fullPath));
    } else if (entry.isFile() && entry.name === 'page.tsx') {
      results.push(fullPath);
    }
  }
  return results;
}

describe('Next.js 16.5 Instant Navigation boundaries for authenticated SaaS pages', () => {
  it('ensures every authenticated SaaS page has a sibling loading.tsx, <Suspense>, or export const instant = false', () => {
    const cwd = process.cwd();
    const pages = AUTHENTICATED_SAAS_GROUPS.flatMap((group) =>
      collectPageFiles(path.resolve(cwd, group)),
    ).sort();

    expect(pages.length).toBeGreaterThan(0);

    const violations: string[] = [];
    for (const pagePath of pages) {
      const siblingLoading = path.join(path.dirname(pagePath), 'loading.tsx');
      if (fs.existsSync(siblingLoading)) continue;

      const source = fs.readFileSync(pagePath, 'utf8');
      const hasInstantOptOut = /export\s+const\s+instant\s*=\s*false\b/.test(
        source,
      );
      const hasSuspense = /<Suspense\b/.test(source);

      if (!hasInstantOptOut && !hasSuspense) {
        violations.push(path.relative(cwd, pagePath));
      }
    }

    expect(
      violations,
      'Pages under authenticated SaaS layouts must define a sibling loading.tsx, wrap uncached reads in <Suspense>, or export `const instant = false` (layout-level `instant = false` does not opt out child pages).',
    ).toEqual([]);
  });
});
