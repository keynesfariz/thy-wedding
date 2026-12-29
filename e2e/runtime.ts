import {
  test as base,
  expect,
  type BrowserContext,
  type ConsoleMessage,
  type Page,
} from '@playwright/test';

import { browserDiagnostics } from './diagnostics';

const diagnostic =
  /hydration failed|hydration mismatch|while hydrating|didn't match|same key|uncached data during prerendering|instant navigation failed|validate .?instant|Minified React error #418/i;
type Runtime = {
  abortSlugCheck: (page: Page) => void;
  nonMember: (page: Page, url: string) => void;
  expectHttpError: (page: Page, urlPart: string, status: number) => void;
};

export const test = base.extend<{ runtime: Runtime }>({
  runtime: [
    async ({ browser, browserName, context }, use, info) => {
      const diagnostics = browserDiagnostics();
      const issues: string[] = [];
      const expected: ((msg: ConsoleMessage) => boolean)[] = [];
      function watch(target: BrowserContext) {
        diagnostics.watch(target);
        target.on('weberror', (event) =>
          issues.push('Page error: ' + event.error().message),
        );
        target.on('console', (msg) => {
          if (msg.type() !== 'error' && !diagnostic.test(msg.text())) return;
          const index = expected.findIndex((matches) => matches(msg));
          if (index !== -1) expected.splice(index, 1);
          else issues.push(msg.type() + ': ' + msg.text());
        });
      }
      watch(context);
      browser.on('context', watch);
      await use({
        abortSlugCheck(page) {
          const url = page.url();
          expected.push(
            (msg) =>
              msg.page() === page &&
              msg.location().url === url &&
              msg.text() === 'Failed to load resource: net::ERR_FAILED',
          );
        },
        nonMember(page, url) {
          expected.push(
            (msg) =>
              msg.page() === page &&
              msg.location().url === url &&
              msg.text() ===
                'Failed to load resource: the server responded with a status of 404 (Not Found)',
          );
          // React reports Next's own script when rendering the dev notFound fallback.
          if (process.env.PLAYWRIGHT_MODE === 'dev')
            expected.push(
              (msg) =>
                msg.page() === page &&
                page.url() === url &&
                msg
                  .text()
                  .startsWith(
                    'Encountered a script tag while rendering React component. Scripts inside React components are never executed when rendering on the client.',
                  ),
            );
        },
        expectHttpError(page, urlPart, status) {
          expected.push(
            (msg) =>
              msg.page() === page &&
              msg.location().url.includes(urlPart) &&
              msg
                .text()
                .startsWith(
                  `Failed to load resource: the server responded with a status of ${status}`,
                ),
          );
        },
      });
      browser.off('context', watch);
      const details =
        issues.length || info.status !== info.expectedStatus
          ? await diagnostics.attach(info, browserName)
          : undefined;
      expect(
        issues.map((issue) =>
          issue
            .replace(
              /https?:\/\/\S+|[\w.+-]+@[\w.-]+|\/invites\/\S+/g,
              '[redacted]',
            )
            .slice(0, 180),
        ),
        details,
      ).toEqual([]);
    },
    { auto: true },
  ],
});
