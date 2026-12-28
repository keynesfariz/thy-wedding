import { expect } from '@playwright/test';
import { test } from './runtime';
import { createWedding, seedSession } from './setup';

test('saves Entourage and Love Story entries individually with inline photo picker and reorder', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const wedding = page.url();

  // Entourage: add two members individually, cancel inline photo picker with Back keeping draft intact
  await page.goto(`${wedding}/entourage`);
  await page.getByRole('button', { name: 'Add member' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText('Add member')).toBeVisible();

  await sheet.getByLabel(/Name/).fill('Alex Rivera');
  await sheet.getByLabel(/Role/).fill('Best Man');
  await sheet.getByRole('button', { name: 'Choose member photo' }).click();
  await expect(sheet.getByText('Select member photo')).toBeVisible();
  await sheet.getByRole('button', { name: 'Back' }).first().click();

  await expect(sheet.getByLabel(/Name/)).toHaveValue('Alex Rivera');
  await sheet.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByText('Alex Rivera')).toBeVisible();

  await page.getByRole('button', { name: 'Add member' }).click();
  const secondSheet = page.getByRole('dialog');
  await secondSheet.getByLabel(/Name/).fill('Jordan Lee');
  await secondSheet.getByLabel(/Role/).fill('Maid of Honor');
  await secondSheet.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  // Reorder and verify persisted order after reload
  await page.getByRole('button', { name: 'Move Jordan Lee up' }).click();
  await expect(page.getByText('Order saved')).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Move Jordan Lee up' }),
  ).toHaveAttribute('aria-disabled', 'true');

  // Confirm discard of modified draft
  await page.getByRole('button', { name: 'Edit Alex Rivera' }).click();
  await page.getByRole('dialog').getByLabel(/Name/).fill('Alex Unsaved');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancel' })
    .click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('button', { name: 'Discard changes' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByText('Alex Rivera')).toBeVisible();

  // Love Story: respects unpaid draft indicator when enabled and saves single milestone
  await page.goto(`${wedding}/love-story`);
  const showLoveStory = page.getByRole('switch', { name: 'Show Love Story' });
  await showLoveStory.click();
  await expect(showLoveStory).toBeChecked();
  await expect(page.getByText('Love Story · Unpaid draft')).toBeVisible();
  await page.getByRole('button', { name: 'Add milestone' }).click();
  const storySheet = page.getByRole('dialog');
  await storySheet.getByLabel(/Date label/).fill('May 2021');
  await storySheet.getByLabel(/Title/).fill('First Coffee');
  await storySheet.getByLabel(/Story/).fill('Met at our favorite cafe.');
  await storySheet.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.reload();
  await expect(page.getByText('First Coffee')).toBeVisible();
});

test('detects concurrent stale edits on Entourage without losing the draft', async ({
  page,
  browser,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const wedding = page.url();

  await page.goto(`${wedding}/entourage`);
  await page.getByRole('button', { name: 'Add member' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel(/Name/).fill('Alex');
  await sheet.getByLabel(/Role/).fill('Best Man');
  await sheet.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  // Open second tab with same session and edit the same member
  const second = await browser.newPage({
    storageState: await page.context().storageState(),
  });
  await second.goto(`${wedding}/entourage`);

  await page.getByRole('button', { name: 'Edit Alex' }).click();
  await page.getByRole('dialog').getByLabel(/Name/).fill('Alex Tab One');

  await second.getByRole('button', { name: 'Edit Alex' }).click();
  await second.getByRole('dialog').getByLabel(/Name/).fill('Alex Tab Two');
  await second
    .getByRole('dialog')
    .getByRole('button', { name: 'Save changes' })
    .click();
  await expect(second.getByRole('dialog')).toBeHidden();

  // First tab submits stale edit -> conflict detected, draft preserved
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Save changes' })
    .click();
  await expect(
    page.getByRole('dialog').getByText(/This entry was updated elsewhere/i),
  ).toBeVisible();
  await expect(page.getByRole('dialog').getByLabel(/Name/)).toHaveValue(
    'Alex Tab One',
  );

  await second.close();
});
