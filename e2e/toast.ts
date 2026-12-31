import { expect, type Page } from '@playwright/test';

// The SDK also sends the same text to a visually hidden live region.
export function toastTitle(page: Page, message: string | RegExp) {
  return page.locator('[data-slot="toast-title"]', { hasText: message });
}

export async function dismissNotice(page: Page, message: string | RegExp) {
  const title = toastTitle(page, message);
  await expect(title).toBeVisible();
  await page
    .locator('[data-slot="toast-content"]', { has: title })
    .getByRole('button', { name: 'Close toast' })
    .click();
  await expect(title).toBeHidden();
}
