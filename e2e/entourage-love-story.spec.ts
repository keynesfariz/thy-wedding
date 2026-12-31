import { expect } from '@playwright/test';
import { test } from './runtime';
import { createWedding, seedSession } from './setup';

test('saves Entourage and Love Story entries individually with portrait picker and reorder', async ({
  page,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const wedding = page.url();

  // Cancel portrait selection and keep the unsaved member.
  await page.goto(`${wedding}/entourage`);
  await page.getByRole('button', { name: 'Display & page settings' }).click();
  await expect(
    page.getByRole('dialog', { name: 'Display & page settings' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Add member' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText('Add member')).toBeVisible();

  await sheet.getByLabel(/Name/).fill('Alex Rivera');
  await sheet.getByLabel(/Role/).fill('Best Man');
  await sheet
    .getByRole('button', { name: 'Choose or upload member photo' })
    .click();
  const picker = page.getByRole('dialog', { name: 'Select member photo' });
  await picker.getByRole('button', { name: 'Cancel' }).click();
  await expect(picker).toBeHidden();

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

  const strip = page.getByRole('list', { name: 'Display order' });
  const firstPortrait = strip.getByRole('button').first();
  await expect(firstPortrait).toHaveAccessibleName(
    'Open Alex Rivera, position 1',
  );
  await page.getByRole('button', { name: 'Move Jordan Lee up' }).click();
  await expect(page.getByText('Order saved')).toBeVisible();
  await expect(firstPortrait).toHaveAccessibleName(
    'Open Jordan Lee, position 1',
  );
  await page.reload();
  await expect(firstPortrait).toHaveAccessibleName(
    'Open Jordan Lee, position 1',
  );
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

  await page.goto(`${wedding}/love-story`);
  await page.getByRole('button', { name: 'Display & page settings' }).click();
  const settings = page.getByRole('dialog', {
    name: 'Love Story display settings',
  });
  await settings.getByRole('switch', { name: 'Show on invitation' }).click();
  await settings.getByLabel('Display title').fill('Our milestones');
  await settings.getByRole('button', { name: 'Save Love Story' }).click();
  await expect(settings.getByText('Love Story saved')).toBeVisible();
  await settings.getByRole('button', { name: 'Cancel' }).click();
  await expect(settings).toBeHidden();
  await expect(page.getByText('Unpaid draft', { exact: true })).toBeVisible();
  for (const [title, date, story] of [
    ['The proposal', 'May 2025', 'By the sea.'],
    ['First Coffee', 'May 2021', 'Met at our favorite cafe.'],
  ]) {
    await page.getByRole('button', { name: 'Add milestone' }).click();
    const storySheet = page.getByRole('dialog', { name: 'Add milestone' });
    await storySheet.getByLabel(/Date label/).fill(date);
    await storySheet.getByLabel(/Title/).fill(title);
    await storySheet.getByLabel(/Story/).fill(story);
    await storySheet.getByRole('button', { name: 'Save changes' }).click();
    await expect(storySheet).toBeHidden();
  }
  const timeline = page.getByRole('list', { name: 'Love story milestones' });
  await timeline.getByRole('button', { name: 'Move First Coffee up' }).click();
  await expect(page.getByText('Order saved')).toBeVisible();
  await page.reload();
  const first = timeline.getByRole('listitem').first();
  await expect(first.getByText('01')).toBeVisible();
  await expect(first.getByRole('heading')).toHaveText('First Coffee');
  await page.getByRole('button', { name: 'Display & page settings' }).click();
  await expect(settings.getByLabel('Display title')).toHaveValue(
    'Our milestones',
  );
  await expect(
    settings.getByRole('switch', { name: 'Show on invitation' }),
  ).toBeChecked();
  await settings.getByRole('button', { name: 'Cancel' }).click();
  await timeline.getByRole('button', { name: 'Delete The proposal' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Remove' })
    .click();
  await expect(timeline.getByRole('listitem')).toHaveCount(1);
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
