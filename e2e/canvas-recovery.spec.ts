import { expect } from '@playwright/test';
import { test } from './runtime';
import { seedJourney2Wedding } from './journey2-fixture';
import { seedOwnerSession, stubExternalNetwork } from './slice5-fixture';
import { createSupabaseAdminClient } from '../lib/supabase/admin';

test.use({
  hasTouch: true,
  viewport: { width: 390, height: 844 },
  reducedMotion: 'reduce',
  locale: 'id-ID',
});
test('browse a Wedding preview after stream loss and resume the same generation with the drawer closed', async ({
  page,
  baseURL,
}) => {
  const db = createSupabaseAdminClient();
  await stubExternalNetwork(page);
  const owner = await seedOwnerSession(page, baseURL!);
  const wedding = await seedJourney2Wedding(owner);
  const { weddingId, designId } = wedding;
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  try {
    await db
      .from('weddings')
      .update({ starter_credits_remaining: 1, locale: 'id' })
      .eq('id', weddingId)
      .throwOnError();
    await page.goto(
      '/dashboard/weddings/' + weddingId + '/designs/' + designId,
    );
    await button('Edit Design').tap();
    await page.getByLabel('Creative prompt').fill('Slow floral');
    await page.evaluate(() => {
      const send = window.fetch;
      window.fetch = async (...args) => {
        const response = await send(...args);
        if (!response.url.endsWith('/generate')) return response;
        const reader = response.body!.getReader();
        const { value } = await reader.read();
        void reader.cancel();
        return new Response(value);
      };
    });
    const request = page.waitForRequest('**/generate');
    const polled = page.waitForResponse('**/runs/*');
    await button('Generate (1 AI Credit)').tap();
    const { runId } = (await request).postDataJSON();
    expect((await polled).url()).toContain('/runs/' + runId);
    await expect(page.getByLabel('Creative prompt')).toBeDisabled();
    await button('Close controls').tap();
    await expect(button('Edit Design')).toBeFocused();
    const progress = page.getByRole('progressbar', {
      name: '2 dari 3 · Membuat desain Anda',
    });
    await expect(progress).toHaveAttribute('aria-valuenow', '50');
    await button('Gallery Demo').tap();
    await button('FAQ').tap();
    await expect(
      page
        .locator('iframe[title="Invitation preview"]')
        .contentFrame()
        .locator('#tw-faq'),
    ).toBeVisible();
    await expect(progress).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(
      page.getByRole('button', { name: 'History · v2 · ai' }),
    ).toBeVisible({ timeout: 15000 });
    await expect(
      page.getByRole('progressbar', { name: 'Desain selesai dibuat' }),
    ).toHaveAttribute('aria-valuenow', '100');
    const { data } = await db
      .from('ai_credit_transactions')
      .select('generation_run_id,delta')
      .eq('wedding_id', weddingId)
      .throwOnError();
    expect(data).toEqual([{ generation_run_id: runId, delta: -1 }]);
  } finally {
    await wedding.cleanup();
    await db.auth.admin.deleteUser(owner);
  }
});
