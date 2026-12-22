import { describe, expect, it, vi } from 'vitest';
import { isRsvpDeadlinePassed } from '@/lib/rsvp/deadline';

describe('isRsvpDeadlinePassed', () => {
  it('returns false without reading Date.now() when deadline is null or undefined', () => {
    const nowSpy = vi.spyOn(Date, 'now');
    try {
      expect(isRsvpDeadlinePassed(null)).toBe(false);
      expect(isRsvpDeadlinePassed(undefined)).toBe(false);
      expect(nowSpy).not.toHaveBeenCalled();
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('compares deadline against an explicit timestamp deterministically', () => {
    const fixedNow = Date.parse('2026-06-01T00:00:00Z');
    expect(isRsvpDeadlinePassed('2026-05-31T23:59:59Z', fixedNow)).toBe(true);
    expect(isRsvpDeadlinePassed('2026-06-01T00:00:01Z', fixedNow)).toBe(false);
  });
});
