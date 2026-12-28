import {
  defineConfig,
  devices,
  type ReporterDescription,
} from '@playwright/test';

const port = Number(process.env.PLAYWRIGHT_PORT ?? 3100);
const baseURL = `http://127.0.0.1:${port}`;

const geminiPort = port + 10000;
const dev = process.env.PLAYWRIGHT_MODE === 'dev';
const mobile = process.env.PLAYWRIGHT_MODE === 'mobile';
const reporters: ReporterDescription[] = process.env.CI
  ? [['github'], ['html', { open: 'never' }]]
  : [['list']];
if (dev) reporters.push(['./e2e/server-reporter.ts']);
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 2,
  timeout: dev ? 120000 : 60000,
  expect: { timeout: dev ? 20000 : 5000 },
  ...(mobile
    ? { testMatch: '**/responsive.spec.ts' }
    : { testIgnore: '**/responsive.spec.ts' }),
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: reporters,
  use: {
    baseURL,
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: mobile
    ? [
        { width: 320, height: 640 },
        { width: 390, height: 844 },
        { width: 768, height: 1024 },
        { width: 1440, height: 900 },
        { width: 390, height: 844, webkit: true },
      ].map(({ width, height, webkit }) => ({
        name: (webkit ? 'webkit' : 'chromium') + '-' + width,
        use: {
          ...devices[webkit ? 'Desktop Safari' : 'Desktop Chrome'],
          viewport: { width, height },
          locale: 'id-ID',
        },
      }))
    : [
        {
          name: 'chromium',
          use: { ...devices['Desktop Chrome'] },
        },
        {
          name: 'webkit',
          testMatch: [
            '**/navigation.spec.ts',
            '**/invitation.spec.ts',
            '**/rsvp-wishes.spec.ts',
          ],
          use: { ...devices['Desktop Safari'], browserName: 'webkit' },
        },
      ],
  webServer: [
    {
      command: `bun tests/mock-gemini.ts ${geminiPort}`,
      url: `http://127.0.0.1:${geminiPort}`,
      reuseExistingServer: false,
    },
    {
      env: {
        GOOGLE_GENERATIVE_AI_BASE_URL: `http://127.0.0.1:${geminiPort}/v1beta`,
        GOOGLE_GENERATIVE_AI_API_KEY: 'local-mock',
        GOOGLE_GENERATIVE_AI_MODEL: 'gemini-2.5-pro',
        GOOGLE_GENERATIVE_AI_FALLBACK_MODEL: 'gemini-2.5-flash',
      },
      command: `bunx next ${dev ? 'dev --turbopack' : 'start'} -H 127.0.0.1 -p ${port}`,
      // Next dev request logs include auth callbacks and invite tokens.
      stdout: 'ignore',
      url: baseURL,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
