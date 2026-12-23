import type { Page } from '@playwright/test';

// The SDK also sends the same text to a visually hidden live region.
export function toastTitle(page: Page, message: string | RegExp) {
  return page.locator('[data-slot="toast-title"]', { hasText: message });
}
