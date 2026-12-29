import { stripVTControlCharacters } from 'node:util';
import type { Reporter } from '@playwright/test/reporter';

const weddingRoutes = [
  'Error: Route "/dashboard/weddings/[weddingId]": Could not validate `instant` because the target segment was prevented from rendering',
  'Error: Route "/dashboard/weddings/[weddingId]/billing": Could not validate `instant` because the target segment was prevented from rendering',
];
const validationError =
  'Error: An error occurred while attempting to validate instant UI.';
const fallback = '[cause]: Error: NEXT_HTTP_ERROR_FALLBACK;404';

function hasUnexpectedDiagnostic(output: string) {
  const log = stripVTControlCharacters(output).replaceAll('[WebServer] ', '');
  if (
    /encountered the unstable value|encountered URL data during prerendering|uncached data|hydration|while hydrating|hydrate failed|Minified React error #418|instant navigation failed|during instant validation/i.test(
      log,
    )
  )
    return true;

  // Next emits two validation errors for the nonmember notFound() response.
  // Keep error boundaries so an unrelated 404 can't clear a validation failure.
  const errors = log
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) =>
      /^(Error:|\[cause\]:)|could not validate `instant`|validate instant UI/i.test(
        line,
      ),
    );
  for (let index = 0; index < errors.length; index++) {
    const line = errors[index];
    if (
      weddingRoutes.some((route) => line.startsWith(route)) &&
      errors[index + 1]?.startsWith(validationError) &&
      errors[index + 2] === fallback
    ) {
      index += 2;
      continue;
    }
    if (/could not validate `instant`|validate instant UI/i.test(line))
      return true;
  }
  return false;
}

function collectCacheBypassedRoutes(output: string): string[] {
  const log = stripVTControlCharacters(output).replaceAll('[WebServer] ', '');
  const routes = new Set<string>();
  for (const match of log.matchAll(
    /Route (\S+) is rendering with server caches disabled\. Next\.js skips Instant Navigation validation/g,
  )) {
    if (match[1]) routes.add(match[1]);
  }
  return [...routes];
}

export default class ServerReporter implements Reporter {
  private stdout = '';
  private stderr = '';

  onStdOut(chunk: string | Buffer) {
    this.stdout += chunk;
  }

  onStdErr(chunk: string | Buffer) {
    this.stderr += chunk;
  }

  async onEnd() {
    const bypassed = new Set([
      ...collectCacheBypassedRoutes(this.stdout),
      ...collectCacheBypassedRoutes(this.stderr),
    ]);
    if (bypassed.size > 0) {
      console.warn(
        `[ServerReporter] Instant Navigation validation was skipped (server caches disabled, likely via page.route()) on: ${[...bypassed].sort().join(', ')}`,
      );
    }
    if ([this.stdout, this.stderr].some(hasUnexpectedDiagnostic)) {
      console.error(
        'Next.js reported an unexpected prerendering, uncached data, hydration or instant navigation error.',
      );
      return { status: 'failed' as const };
    }
  }
}
