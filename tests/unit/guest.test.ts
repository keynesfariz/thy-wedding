import { expect, it } from 'vitest';
import { sanitizeName } from '@/lib/invitation/guest';
it('strips hidden characters and limits greetings by Unicode code point', () => {
  expect(sanitizeName('  \nA\u200b\u200c\u2060\u202eB\u0000 ')).toBe('AB');
  expect(sanitizeName('🌿'.repeat(81))).toBe('🌿'.repeat(80));
});
