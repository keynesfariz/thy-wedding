import { expect, type Page, type APIRequestContext } from '@playwright/test';
import type { GenerationEvent } from '../lib/designs/generation';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { toastTitle } from './toast';
import { test } from './runtime';
import {
  seedOwnerSession,
  seedSlice5Wedding,
  stubExternalNetwork,
} from './slice5-fixture';

test.use({ hasTouch: true });
const db = createSupabaseAdminClient();
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });
const working = (page: Page) =>
  page.getByRole('button', { name: /^History · / });

async function dismissNotice(page: Page, message: string) {
  const title = toastTitle(page, message);
  await expect(title).toBeVisible();
  await page
    .locator('[data-slot="toast-content"]', { has: title })
    .getByRole('button', { name: 'Close toast' })
    .click();
  await expect(title).toBeHidden();
}

async function generate(page: Page, prompt: string) {
  await tab(page, 'AI Generate');
  await page.getByRole('textbox', { name: 'Creative prompt' }).fill(prompt);
  const submit = button(page, 'Generate Design');
  await submit.scrollIntoViewIfNeeded();
  await expect(submit).toBeInViewport({ ratio: 0.95 });
  const [response] = await Promise.all([
    page.waitForResponse('**/generate'),
    // Next's dev overlay can cover the desktop submit button. Exercise keyboard
    // activation in the split pane and pointer activation in the mobile Drawer.
    page.viewportSize()!.width === 390 ? submit.tap() : submit.press('Enter'),
  ]);
  if (prompt === 'Rose garden') {
    await expect(
      page.getByRole('progressbar', { name: '2 of 3 · Creating your design' }),
    ).toBeVisible();
    await expect(submit).toBeDisabled();
  }
  expect(response.status()).toBe(200);
  const events: GenerationEvent[] = (await response.text())
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  return { phases: events.map((e) => e.phase), last: events.at(-1)! };
}

async function repair(page: Page) {
  await page.getByRole('button', { name: /romantic/i }).click();
  await expect(button(page, 'Add reference')).toBeVisible();

  const aiDecides = page.getByRole('switch', { name: 'Let AI decide' });
  await page.getByRole('tab', { name: 'AI Generate' }).press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Customize' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  const accent = page.getByRole('textbox', { name: 'Accent', exact: true });
  const before = await accent.inputValue();
  await tab(page, 'AI Generate');
  await aiDecides.click();
  await button(page, 'Add color').click();
  await button(page, 'Remove color').click();
  const color = page.getByRole('textbox', { name: 'Color 1' });
  await color.fill('#862344');
  await color.press('Enter');
  await tab(page, 'Customize');
  await expect(accent).toHaveValue(before);
  await expect(page.getByText('Unsaved changes')).toHaveCount(0);
  const repaired = await generate(page, 'Rose garden');
  expect(repaired.phases).toEqual([
    'reserving_credit',
    'generating',
    'sanitizing',
    'completed',
  ]);
  await expect(working(page)).toHaveAttribute(
    'data-working-version',
    repaired.last.versionId!,
  );
  await expect(working(page)).toHaveText('History · v2');
  await expect(button(page, '1 AI Credit')).toBeVisible();
  const { data } = await db
    .from('generation_runs')
    .select('status,credit_source,repair_retry_triggered')
    .eq('id', repaired.last.runId)
    .single()
    .throwOnError();
  expect(data).toEqual({
    status: 'succeeded',
    credit_source: 'wedding_starter',
    repair_retry_triggered: true,
  });
  await dismissNotice(page, 'Generation completed');
  return repaired.last.versionId!;
}

async function refund(page: Page, owner: string) {
  const failed = await generate(page, 'Unusable CSS');
  expect(failed.last).toMatchObject({
    phase: 'failed',
    refunded: true,
    errorCode: 'unsafe_css',
  });
  const feedback =
    'Generation failed. Select Generate to retry. 1 AI Credit refunded.';
  await expect(
    page.getByRole('status').filter({ hasText: feedback }).first(),
  ).toBeVisible();
  await dismissNotice(page, feedback);
  await expect(working(page)).toHaveText('History · v2');
  await expect(
    page.getByRole('textbox', { name: 'Creative prompt' }),
  ).toHaveValue('Unusable CSS');
  const { data: run } = await db
    .from('generation_runs')
    .select('status,credit_source,repair_retry_triggered')
    .eq('id', failed.last.runId)
    .single()
    .throwOnError();
  expect(run).toEqual({
    status: 'failed',
    credit_source: 'user_wallet',
    repair_retry_triggered: true,
  });
  const { data: ledger } = await db
    .from('ai_credit_transactions')
    .select('delta,user_id,wedding_id')
    .eq('generation_run_id', failed.last.runId)
    .order('delta')
    .throwOnError();
  expect(ledger).toEqual(
    [-1, 1].map((delta) => ({ delta, user_id: owner, wedding_id: null })),
  );
}

async function previewMatrix(page: Page) {
  const iframe = page.locator('iframe[title="Invitation preview"]');
  await expect(iframe).toHaveAttribute('sandbox', '');
  await expect(iframe).toHaveAttribute('srcdoc', /script-src 'none'/);
  for (const viewport of ['Desktop', 'Mobile']) {
    await button(page, viewport).click();
    if (viewport === 'Desktop' && page.viewportSize()!.width > 390)
      expect(await iframe.evaluate((el) => el.clientWidth)).toBeGreaterThan(
        390,
      );
    else await expect(iframe).toHaveCSS('width', '390px');
    await checkPages(page, 'My Wedding', /Ari.*Lee/, /\b(Jane|John)\b/);
    await checkPages(page, 'Demo', /Jane.*John/, /\b(Ari|Lee)\b/);
  }
  await button(page, 'Home').click();
}
async function checkPages(
  page: Page,
  mode: string,
  names: RegExp,
  excluded: RegExp,
) {
  const pages = {
    Home: '#tw-hero',
    Events: '#tw-occasions',
    RSVP: '.tw-rsvp',
    Gifts: '#tw-gifts',
    FAQ: '#tw-faq',
  };
  await button(page, mode).click();
  await expect(frame(page).locator('.tw-nav-brand-text')).toContainText(names);
  for (const [name, selector] of Object.entries(pages)) {
    await button(page, name).click();
    await expect(frame(page).locator(selector)).toBeVisible();
    await expect(stage(page)).toHaveCSS('--tw-accent', '#862344');
    if (name === 'FAQ' && mode === 'Demo')
      await expect(frame(page).locator('.tw-faq-question').first()).toHaveCSS(
        'letter-spacing',
        '1px',
      );
    const fits = await frame(page)
      .locator('html')
      .evaluate((el) => el.scrollWidth <= el.clientWidth);
    expect(fits, [mode, name].join(' ')).toBe(true);
    expect(await frame(page).locator('body').innerHTML()).not.toMatch(excluded);
  }
}

const frame = (page: Page) =>
  page.locator('iframe[title="Invitation preview"]').contentFrame();
const stage = (page: Page) => frame(page).locator('.tw-invitation-root');

async function tab(page: Page, name: string) {
  await page.getByRole('tab', { name }).click();
}
async function chooseFont(page: Page) {
  await page.getByRole('combobox', { name: 'Display font' }).click();
  await page.getByRole('option', { name: 'Fraunces' }).click();
}
async function customize(page: Page, mobile: boolean, token: string) {
  await tab(page, 'AI Generate');
  await page
    .getByLabel('Creative prompt')
    .fill('Rose and Sage palette for Ari, Lee and Ada ' + token);
  await tab(page, 'External CSS');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await button(page, 'Copy prompt').click();
  await dismissNotice(page, 'Prompt copied');
  const brief = await page.evaluate(() => navigator.clipboard.readText());
  expect(brief).toContain('Rose and Sage palette');
  expect(brief).not.toMatch(/\b(Ari|Lee|Ada)\b/);
  expect(brief).not.toContain(token);
  await expect(stage(page)).toHaveCSS('--tw-motion-duration', '800ms');
  const field = page.getByRole('textbox', { name: 'Advanced CSS' });
  const clean = await field.inputValue();
  const conflicts =
    clean +
    '.tw-section-rule{height:30px!important}.tw-couple-names,.tw-footer-names{font-family:serif!important}.tw-section-header{text-align:right!important}';
  await field.fill(conflicts);
  const names = frame(page).locator('.tw-couple-names').first();
  await expect(names).toHaveCSS('font-family', 'serif');
  await field.fill('#tw-hero{');
  await expect(page.getByText(/last valid CSS/)).toBeVisible();
  await tab(page, 'Customize');
  await page.getByRole('radio', { name: 'Editorial Left' }).click();
  await page
    .getByRole('radiogroup', { name: 'Hero' })
    .getByRole('radio', { name: 'Editorial Arch' })
    .click();
  await page
    .getByRole('radiogroup', { name: 'Motif' })
    .getByRole('radio', { name: 'Batik Border' })
    .click();
  const color = page.getByRole('textbox', { name: 'Accent', exact: true });
  await color.fill('#216135');
  await color.press('Enter');
  await chooseFont(page);
  await page
    .getByRole('radiogroup', { name: 'Motion preset' })
    .getByRole('radio', { name: /Editorial/ })
    .click();

  const duration = page.getByRole('slider', { name: 'Animation duration' });
  await duration.press('ArrowLeft');

  await expect(page.getByText('0.75s')).toBeVisible();
  expect(
    await page
      .getByRole('tabpanel', { name: 'Customize' })
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  await expect(stage(page)).toHaveCSS('--tw-motion-duration', '750ms');
  await expect(stage(page)).toHaveCSS('--tw-accent', '#216135');
  await expect(stage(page)).toHaveAttribute('data-tw-hero', 'editorial-arch');
  await expect(stage(page)).toHaveAttribute('data-tw-motif', 'batik-border');
  await expect(stage(page)).toHaveAttribute('data-tw-motion', 'editorial');
  await expect(page.getByText('Unsaved changes')).toBeVisible();

  await expect(names).toHaveCSS('font-family', /Fraunces/);
  await expect(frame(page).locator('.tw-section-rule').first()).toHaveCSS(
    'height',
    '6px',
  );
  await expect(frame(page).locator('.tw-section-header').first()).toHaveCSS(
    'text-align',
    'left',
  );
  await expect(button(page, 'Save Version')).toBeDisabled();
  await page.getByRole('radio', { name: 'Centered', exact: true }).click();
  await expect(frame(page).locator('.tw-section-header').first()).toHaveCSS(
    'text-align',
    'center',
  );
  await expect(frame(page).locator('.tw-footer-names').first()).toHaveCSS(
    'font-family',
    'serif',
  );
  await tab(page, 'External CSS');
  await expect(
    page.getByRole('region', { name: 'Prompt Context Summary' }),
  ).toContainText('Fraunces');
  await field.fill(conflicts);
  if (mobile) await button(page, 'Close controls').click();
  await expect(
    page.getByRole('link', { name: 'Open Full Preview (v2 · saved)' }),
  ).toBeVisible();
  const replay = button(page, 'Replay motion');
  await expect(replay).toBeDisabled();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(replay).toBeEnabled();
  await replay.click();
  await expect(frame(page).locator('body')).toHaveAttribute(
    'data-tw-replay',
    '1',
  );
  if (mobile) await button(page, 'Edit Design').click();

  await tab(page, 'External CSS');
  const css = page.getByRole('textbox', { name: 'Advanced CSS' });
  const raw = await css.inputValue();
  await css.fill(raw + '#tw-hero {letter-spacing:2px}');
  await expect(frame(page).locator('#tw-hero')).toHaveCSS(
    'letter-spacing',
    '2px',
  );
  await button(page, 'Save Version').click();
  await expect(working(page)).toHaveText('History · v3');
  const v3Id = await working(page).getAttribute('data-working-version');
  const { data: v3Row } = await db
    .from('design_versions')
    .select('theme_config_json')
    .eq('id', v3Id!)
    .single()
    .throwOnError();
  expect(v3Row.theme_config_json).toMatchObject({
    hero: 'editorial-arch',
    motif: 'batik-border',
    motion: 'editorial',
    motionDuration: 750,
  });

  await dismissNotice(page, 'Saved as a new Design Version');
  await expect(names).toHaveCSS('font-family', /Fraunces/);
  await page.reload();
  await expect(names).toHaveCSS('font-family', /Fraunces/);
  const full = await page.context().newPage();
  await stubExternalNetwork(full);
  await full.goto(
    (await page
      .getByRole('link', { name: 'Open Full Preview (v3)' })
      .getAttribute('href'))!,
  );
  await expect(full.locator('.tw-couple-names').first()).toHaveCSS(
    'font-family',
    /Fraunces/,
  );
  await expect(full.locator('.tw-section-header').first()).toHaveCSS(
    'text-align',
    'center',
  );
  await expect(full.locator('.tw-section-rule').first()).toHaveCSS(
    'height',
    '6px',
  );
  const reveal = full.locator('[data-tw-reveal="true"]').first();
  await expect(reveal).toHaveAttribute('data-tw-ready', 'true');
  await reveal.scrollIntoViewIfNeeded();
  await expect(reveal).toHaveCSS('opacity', '1');
  await full.close();
  if (mobile) await button(page, 'Edit Design').click();
  await tab(page, 'External CSS');
  await button(page, 'Copy prompt').click();
  await dismissNotice(page, 'Prompt copied');
  const prompt = await page.evaluate(() => navigator.clipboard.readText());
  expect(prompt).toContain('Return one JSON object');
  expect(prompt).toContain('#216135');
  expect(prompt).not.toMatch(/\b(Ari|Lee)\b/);
  await css.fill(
    '@import "https://example.com/evil";' +
      raw +
      '[value^="a"]{color:red}#tw-hero{position:fixed;background:url(https://example.com);letter-spacing:3px}',
  );
  for (const reason of ['selector', 'at-rule', 'declaration']) {
    await expect(
      page.getByText('Removed an invalid or unsafe ' + reason + '.'),
    ).toBeVisible();
  }
  await expect(button(page, 'Save Version')).toBeDisabled();
  await expect(frame(page).locator('#tw-hero')).toHaveCSS(
    'letter-spacing',
    '2px',
  );
  await css.fill(
    ':root{--tw-radius:23px}' + raw + '#tw-hero{letter-spacing:3px}',
  );
  await expect(stage(page)).toHaveCSS('--tw-radius', '23px');
  await expect(frame(page).locator('#tw-hero')).toHaveCSS(
    'letter-spacing',
    '3px',
  );
  await button(page, 'Save Version').click();
  await expect(working(page)).toHaveText('History · v4');
  await expect(stage(page)).toHaveAttribute('data-tw-hero', 'editorial-arch');
  const response = await page.request.get(
    '/api/designs/' +
      (await working(page).getAttribute('data-working-version')) +
      '/style.css',
  );
  await dismissNotice(page, 'Saved as a new Design Version');
  const saved = await response.text();
  expect(saved).toContain('letter-spacing:3px');
  await expect
    .poll(() => frame(page).locator('head style').textContent())
    .toContain(saved);
  expect(saved).not.toMatch(/@import|url\(|fixed|value\^/);
}

async function branch(page: Page, parent: string, mobile: boolean) {
  await tab(page, 'Customize');
  await page.getByRole('textbox', { name: 'Corner radius' }).fill('22px');
  await expect(stage(page)).toHaveCSS('--tw-radius', '22px');
  if (mobile) await button(page, 'Close controls').click();

  // Preview v1 temporarily and return without losing unsaved edits.
  await working(page).click();
  await button(page, 'Preview v1').click();
  const returnBanner = button(
    page,
    'Previewing v1 · Return to working version',
  );
  await expect(returnBanner).toBeVisible();
  await returnBanner.click();
  await expect(stage(page)).toHaveCSS('--tw-radius', '22px');

  // Use v2 with unsaved edits shows discard warning; cancel keeps v4, confirm switches to v2.
  await working(page).click();
  await button(page, 'Work on this version v2').click();
  const discardDialog = page.getByRole('alertdialog');
  await expect(discardDialog).toBeVisible();
  await discardDialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(working(page)).toHaveText('History · v4');

  await button(page, 'Work on this version v2').click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Discard and use v2' })
    .click();
  await expect(working(page)).toHaveAttribute('data-working-version', parent);
  if (mobile) await button(page, 'Edit Design').click();
  await tab(page, 'Customize');
  const arch = page.getByRole('radio', { name: 'Editorial Arch' });
  await expect(page.getByText(/1 AI Credit refunded/)).toHaveCount(0);
  if (mobile) {
    await arch.scrollIntoViewIfNeeded();
    await expect(arch).toBeInViewport({ ratio: 0.95 });
    await arch.tap();
  } else await arch.press('Space');
  await expect(arch).toBeChecked();
  await chooseFont(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(stage(page)).toHaveAttribute('data-tw-hero', 'editorial-arch');
  await tab(page, 'External CSS');
  const styles = page.getByRole('textbox', { name: 'Advanced CSS' });
  await styles.fill(
    (await styles.inputValue()) + '#tw-hero{letter-spacing:3px}',
  );
  await expect(frame(page).locator('#tw-hero')).toHaveCSS(
    'letter-spacing',
    '3px',
  );
  const failed = await generate(page, 'Unusable CSS');
  expect(failed.last).toMatchObject({ phase: 'failed', refunded: true });
  await dismissNotice(
    page,
    'Generation failed. Select Generate to retry. 1 AI Credit refunded.',
  );
  await expect(working(page)).toHaveText('History · v2');
  await tab(page, 'Customize');
  await expect(arch).toBeChecked();
  await expect(
    page.getByRole('combobox', { name: 'Display font' }),
  ).toContainText('Fraunces');
  const revision = await generate(
    page,
    'More romantic. Navy border and accent',
  );
  expect(revision.phases).toEqual([
    'reserving_credit',
    'generating',
    'sanitizing',
    'completed',
  ]);
  await expect(working(page)).toHaveText('History · v5');
  await expect(frame(page).locator('#tw-hero')).toHaveCSS(
    'letter-spacing',
    '3px',
  );
  await expect(stage(page)).toHaveAttribute('data-tw-hero', 'editorial-arch');
  await expect(frame(page).locator('.tw-couple-names').first()).toHaveCSS(
    'font-family',
    /Fraunces/,
  );
  await dismissNotice(page, 'Generation completed');
  await expect(stage(page)).toHaveCSS('--tw-accent', '#234567');
  if (mobile) await button(page, 'Close controls').click();
  await working(page).click();
  const branch = page
    .getByRole('listitem')
    .filter({ has: button(page, 'Preview v5') });
  await expect(branch).toContainText('Branched from v2');
  const { data } = await db
    .from('design_versions')
    .select('parent_version_id')
    .eq('id', revision.last.versionId!)
    .single()
    .throwOnError();
  expect(data.parent_version_id).toBe(parent);
}

async function publish(
  page: Page,
  guest: APIRequestContext,
  home: string,
  version: string,
) {
  const css = '/api/designs/' + version + '/style.css';
  expect((await guest.get(css)).status()).toBe(404);
  const previous = await guest.get(home);
  expect(previous.ok()).toBe(true);
  expect(await previous.text()).not.toContain(css);
  await button(page, 'Publish v2').click();
  await expect(toastTitle(page, 'Published v2')).toBeVisible();
  const publicCss = await guest.get(css);
  expect(publicCss.headers()['cache-control']).toContain('immutable');
  expect(await publicCss.text()).toContain('--tw-accent:#862344');
  const live = await guest.get(home);
  expect(await live.text()).toContain(css);
  const cover = await page.context().newPage();
  await stubExternalNetwork(cover);
  await cover.goto(home);
  await expect(cover.locator('#tw-cover:visible .tw-cover-bg')).toHaveCount(0);
  await expect(cover.locator('#tw-cover:visible .tw-cover-names')).toHaveCSS(
    'color',
    'rgb(255, 255, 255)',
  );
  await expect(cover.locator('#tw-cover:visible')).toHaveCSS(
    'background-color',
    'rgb(22, 24, 21)',
  );
  await cover.close();
}

async function checkEditor(
  page: Page,
  editor: string,
  weddingId: string,
  canvasURL: string,
) {
  await db
    .from('wedding_collaborators')
    .insert({ wedding_id: weddingId, user_id: editor, role: 'editor' })
    .throwOnError();
  await page.goto(canvasURL);
  await expect(button(page, 'Owner only')).toBeDisabled();
  await expect(stage(page)).toHaveCSS('--tw-accent', '#234567');
  await expect(frame(page).locator('#tw-hero')).toHaveCSS(
    'letter-spacing',
    '3px',
  );
  if (page.viewportSize()!.width === 390)
    await button(page, 'Edit Design').click();
  await tab(page, 'Customize');
  await page.getByRole('textbox', { name: 'Corner radius' }).fill('24px');
  await expect(stage(page)).toHaveCSS('--tw-radius', '24px');
  await button(page, 'Save Version').click();
  await expect(working(page)).toHaveText('History · v6');
}

for (const width of [1280, 390]) {
  test(
    'External styles at zero AI Credits at ' + width + 'px',
    async ({ page, baseURL }) => {
      const mobile = width === 390;
      await page.setViewportSize({ width, height: mobile ? 844 : 800 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await stubExternalNetwork(page);
      const ownerUserId = await seedOwnerSession(page, baseURL!);
      const wedding = await seedSlice5Wedding({ ownerUserId });
      try {
        await db
          .from('weddings')
          .update({ starter_credits_remaining: 0, locale: 'id' })
          .eq('id', wedding.weddingId)
          .throwOnError();
        await db
          .from('profiles')
          .update({ wallet_credits_balance: 0 })
          .eq('id', ownerUserId)
          .throwOnError();
        await page.goto(
          '/dashboard/weddings/' + wedding.weddingId + '/designs',
        );
        await button(page, 'New Design').click();
        await page.getByRole('link', { name: /Open Canvas/ }).click();
        if (mobile) await button(page, 'Edit Design').tap();
        await expect(button(page, 'Generate Design')).toBeDisabled();
        await tab(page, 'CSS eksternal');
        const cssOverrides = await page
          .getByRole('textbox', { name: 'CSS lanjutan' })
          .inputValue();
        const field = page.getByRole('textbox', { name: 'CSS lanjutan' });
        const style = {
          themeConfig: { hero: 'editorial-arch', motion: 'subtle' },
          tokens: { '--tw-radius': '27px' },
          googleFonts: ['Fraunces'],
          cssOverrides,
        };
        await field.fill(
          JSON.stringify({ ...style, themeConfig: { hero: 'bad' } }),
        );
        await expect(page.getByText(/Periksa themeConfig.hero/)).toBeVisible();
        await expect(button(page, 'Save Version')).toBeDisabled();
        await field.fill(JSON.stringify(style));
        await expect(stage(page)).toHaveAttribute(
          'data-tw-hero',
          'editorial-arch',
        );
        await expect(stage(page)).toHaveCSS('--tw-radius', '27px');
        await button(page, 'Save Version').click();
        await expect(working(page)).toHaveText('History · v2');
        await page.reload();
        await expect(stage(page)).toHaveAttribute(
          'data-tw-hero',
          'editorial-arch',
        );
        await expect(stage(page)).toHaveCSS('--tw-radius', '27px');
        await expect(frame(page).locator('.tw-nav-brand-text')).toContainText(
          /Ari.*Lee/,
        );
        await expect(frame(page).locator('#tw-nav')).toContainText('Acara');
        await expect(button(page, 'Replay motion')).toBeDisabled();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        const { data } = await db
          .from('ai_credit_transactions')
          .select('delta')
          .eq('actor_user_id', ownerUserId)
          .throwOnError();
        expect(data).toEqual([]);
      } finally {
        await wedding.cleanup();
      }
    },
  );

  test(
    'Generate and publish from Canvas at ' + width + 'px',
    async ({ page, baseURL, request, browser }) => {
      const mobile = width === 390;
      await page.setViewportSize({ width, height: mobile ? 844 : 800 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await stubExternalNetwork(page);
      const ownerUserId = await seedOwnerSession(page, baseURL!);
      const guestEditor = await browser.newPage({
        viewport: page.viewportSize(),
      });
      await stubExternalNetwork(guestEditor);
      const editor = await seedOwnerSession(guestEditor, baseURL!);
      const wedding = await seedSlice5Wedding({ ownerUserId });
      try {
        await db
          .from('weddings')
          .update({ starter_credits_remaining: 1 })
          .eq('id', wedding.weddingId)
          .throwOnError();
        await db
          .from('profiles')
          .update({ wallet_credits_balance: 1 })
          .eq('id', ownerUserId)
          .throwOnError();
        await page.goto(
          '/dashboard/weddings/' + wedding.weddingId + '/designs',
        );
        await button(page, 'New Design').click();
        await page.getByRole('link', { name: /Open Canvas/ }).click();
        await expect(working(page)).toHaveText('History · v1');
        if (mobile) await button(page, 'Edit Design').click();
        const version = await repair(page);
        await refund(page, ownerUserId);
        if (mobile) await button(page, 'Close controls').click();
        await expect(button(page, '1 AI Credit')).toBeVisible();
        await previewMatrix(page);
        if (mobile) await button(page, 'Edit Design').click();
        await customize(page, mobile, wedding.inviteToken);
        await expect(button(page, '1 AI Credit')).toBeVisible();
        const { data } = await db
          .from('ai_credit_transactions')
          .select('delta,bucket')
          .eq('actor_user_id', ownerUserId)
          .order('created_at')
          .throwOnError();
        expect(data).toEqual([
          { delta: -1, bucket: 'wedding_starter' },
          { delta: -1, bucket: 'user_wallet' },
          { delta: 1, bucket: 'user_wallet' },
        ]);
        await branch(page, version, mobile);
        await publish(page, request, wedding.home, version);
        await checkEditor(guestEditor, editor, wedding.weddingId, page.url());
      } finally {
        await guestEditor.close();
        await wedding.cleanup();
        const { error } = await db.auth.admin.deleteUser(editor);
        if (error) throw error;
      }
    },
  );
}
