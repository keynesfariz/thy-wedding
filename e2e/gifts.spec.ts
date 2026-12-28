import { expect, type Page } from '@playwright/test';
import { test } from './runtime';
import { createWedding, seedSession } from './setup';

async function openGiftsEditor(page: Page, weddingUrl: string) {
  const response = await page.goto(weddingUrl + '/gifts');
  if (response && response.status() === 200) return;
  await page.goto(weddingUrl + '/content');
  await page.getByRole('tab', { name: 'Sections & FAQ' }).click();
}

test('saves Cash Fund accounts, Gift Registry items and shipping independently with stale recovery', async ({
  page,
  context,
  baseURL,
}) => {
  await seedSession(page, baseURL!);
  await createWedding(page, 0, true);
  const weddingUrl = page.url();

  await openGiftsEditor(page, weddingUrl);

  // Add first Cash Fund account via Sheet
  const addAccount = page.getByRole('button', { name: 'Add account' });
  await addAccount.click();
  const sheet = page.getByRole('dialog');
  await expect(
    sheet.getByRole('heading', { name: 'Add Cash Fund account' }),
  ).toBeVisible();
  await sheet.getByLabel(/Bank or e-wallet/).fill('BCA');
  await sheet.getByLabel(/Account holder/).fill('Rina');
  await sheet.getByLabel(/Account number/).fill('111-222');
  await sheet.getByRole('button', { name: 'Save changes' }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByText('Rina · 111-222')).toBeVisible();

  // Save shipping address independently
  await page.getByLabel('Show shipping address').click();
  await page.getByLabel(/Recipient name/).fill('Rina & Dimas');
  await page.getByLabel(/Phone/).fill('081234');
  await page.getByLabel(/Address/).fill('Jl. Mawar 1');
  await page.getByRole('button', { name: 'Save shipping address' }).click();
  await expect(page.getByText('Shipping address saved')).toBeVisible();

  // Add a Gift Registry item via Sheet
  await page.getByRole('button', { name: 'Add gift' }).click();
  await expect(
    sheet.getByRole('heading', { name: 'Add Gift Registry item' }),
  ).toBeVisible();
  await sheet.getByLabel(/Gift category/).fill('Kitchen');
  await sheet.getByLabel(/Item name/).fill('Coffee Grinder');
  await sheet.getByLabel(/Gift URL/).fill('https://shop.test/grinder');
  await sheet.getByRole('button', { name: 'Save changes' }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByText('Coffee Grinder')).toBeVisible();

  // Second editor tab edits BCA account concurrently while first tab holds stale snapshot
  const secondPage = await context.newPage();
  await openGiftsEditor(secondPage, weddingUrl);
  await secondPage.getByRole('button', { name: 'Edit BCA' }).click();
  const secondSheet = secondPage.getByRole('dialog');
  await secondSheet.getByLabel(/Account number/).fill('555-666');
  await secondSheet.getByRole('button', { name: 'Save changes' }).click();
  await expect(secondSheet).toBeHidden();
  await secondPage.close();

  // First tab attempts stale update on BCA -> keeps draft, focuses alert, allows overwrite
  await page.getByRole('button', { name: 'Edit BCA' }).click();
  await sheet.getByLabel(/Account number/).fill('999-000');
  await sheet.getByRole('button', { name: 'Save changes' }).click();
  const conflictAlert = sheet.getByRole('alert');
  await expect(conflictAlert).toContainText('changed by someone else');
  await expect(sheet.getByLabel(/Account number/)).toHaveValue('999-000');
  await sheet
    .getByRole('button', { name: 'Overwrite with my changes' })
    .click();
  await expect(sheet).toBeHidden();
  await expect(page.getByText('Rina · 999-000')).toBeVisible();

  // Discard unsaved changes confirmation
  await addAccount.click();
  await sheet.getByLabel(/Bank or e-wallet/).fill('Unsaved Bank');
  await sheet.getByRole('button', { name: 'Cancel' }).click();
  const confirmDiscard = page.getByRole('alertdialog');
  await expect(confirmDiscard).toContainText('Discard unsaved changes?');
  await confirmDiscard.getByRole('button', { name: 'Discard changes' }).click();
  await expect(sheet).toBeHidden();

  // Permanent removal confirmation
  await page.getByRole('button', { name: 'Remove Coffee Grinder' }).click();
  const confirmRemove = page.getByRole('alertdialog');
  await expect(confirmRemove).toContainText('Coffee Grinder');
  await confirmRemove.getByRole('button', { name: 'Remove gift' }).click();
  await expect(confirmRemove).toBeHidden();
  await expect(page.getByRole('main').getByText('Coffee Grinder')).toBeHidden();

  // Reload and verify account + shipping remain intact
  await page.reload();
  await openGiftsEditor(page, weddingUrl);
  await expect(
    page.getByRole('main').getByText('Rina · 999-000'),
  ).toBeVisible();
  await expect(page.getByRole('main').getByLabel(/Recipient name/)).toHaveValue(
    'Rina & Dimas',
  );
  await expect(page.getByRole('main').getByText('Coffee Grinder')).toBeHidden();
});
