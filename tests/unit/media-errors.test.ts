import { expect, it, vi } from 'vitest';
import { mediaFailure } from '@/lib/media/errors';

it.each([
  ['P0001', 'Storage full', 409, 'Storage limit reached'],
  ['P0001', 'Invalid media destination', 400, 'Unsupported upload'],
  ['P0001', 'Invalid reservation', 400, 'Invalid or expired reservation'],
  [
    'PGRST202',
    'Missing function with confidential details',
    503,
    'Media service unavailable',
  ],
  ['08006', 'connection failed', 503, 'Unable to connect to media service'],
  ['', 'TypeError: fetch failed', 503, 'Unable to connect to media service'],
  ['private-wedding-slug', 'Storage full', 503, 'Media service unavailable'],
])(
  'classifies %s %s without exposing database details',
  async (code, message, status, expected) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const response = mediaFailure('reserve_media_upload', { code, message });
      expect(response.status).toBe(status);
      expect(await response.json()).toEqual({ message: expected });
      if (status === 503)
        expect(log).toHaveBeenCalledWith({
          operation: 'reserve_media_upload',
          code: /^(PGRST202|08006)$/.test(code) ? code : 'unknown',
        });
      else expect(log).not.toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  },
);
