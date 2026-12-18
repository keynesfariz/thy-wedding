import { writeFile } from 'node:fs/promises';
import {
  test,
  type APIResponse,
  type BrowserContext,
  type TestInfo,
} from '@playwright/test';

// Dynamic segments can contain invitation tokens, email addresses and file names.
const publicSegments = new Set([
  'api',
  'auth',
  'callback',
  'confirm',
  'login',
  'logout',
  'dashboard',
  'account',
  'weddings',
  'wedding',
  'demo',
  'messages',
  'message',
  'new',
  'content',
  'events',
  'guests',
  'media',
  'settings',
  'wishes',
  'designs',
  'billing',
  'preview',
  'canvas',
  'invites',
  'reserve',
  'delete',
  'logo',
  'storage',
  'v1',
  'object',
  'sign',
  'public',
  'wedding-media',
  'design-references',
  '_next',
  'static',
  'chunks',
  'image',
  'favicon.ico',
]);

function resourcePath(url: string) {
  const path = URL.parse(url)?.pathname;
  if (!path) return '[unknown]';
  return path
    .split('/')
    .map((part) => (!part || publicSegments.has(part) ? part : '[redacted]'))
    .join('/');
}

// Playwright APIRequestContext traffic bypasses BrowserContext events.
export function recordApiResponse(response: APIResponse) {
  if (response.status() >= 400) {
    test.info().annotations.push({
      type: 'http-error',
      description: response.status() + ' ' + resourcePath(response.url()),
    });
  }
  return response;
}

export function browserDiagnostics() {
  const failures = new Set<string>();
  function watch(context: BrowserContext) {
    context.on('response', (response) => {
      if (response.status() >= 400)
        failures.add(response.status() + ' ' + resourcePath(response.url()));
    });
    context.on('requestfailed', (request) =>
      failures.add('Failed ' + resourcePath(request.url())),
    );
  }
  async function attach(info: TestInfo, browser: string) {
    for (const note of info.annotations) {
      if (note.type === 'http-error' && note.description)
        failures.add(note.description);
    }
    const details = {
      test: info.title,
      browser,
      project: info.project.name,
      requests: [...failures],
    };
    const body = JSON.stringify(details, null, 2);
    const path = info.outputPath('browser-diagnostics.json');
    await writeFile(path, body);
    await info.attach('browser-diagnostics.json', {
      path,
      contentType: 'application/json',
    });
    return body;
  }
  return { watch, attach };
}
