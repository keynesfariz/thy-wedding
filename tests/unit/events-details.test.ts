import { describe, expect, it } from 'vitest';
import { core } from '@/lib/events/schema';
import { compareOccasions } from '@/lib/events/order';
import {
  blankDetails,
  detailsFromOccasion,
  detailsToPayload,
  isValidIsoDate,
  resolveTimeZoneOptions,
  validateDetails,
} from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/drafts';
import type { Occasion } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/types';

function makeOccasion(overrides: Partial<Occasion> = {}): Occasion {
  return {
    id: '019c0000-0000-7000-8000-000000000001',
    wedding_id: 'w-1',
    title: 'Dancing',
    subtitle: '',
    visibility: 'public',
    timezone: 'Asia/Jakarta',
    start_at: '2027-06-12T16:40:00Z',
    end_at: '2027-06-12T18:20:00Z',
    until_finish: false,
    venue_name: 'Ballroom',
    venue_address: 'Jl. Sudirman 1',
    venue_lat: -6.2575,
    venue_lng: 106.8025,
    google_maps_url: 'https://maps.app.goo.gl/demo123',
    rundown_items: [],
    information_items: [],
    travel_blocks: [],
    dress_code: null,
    sort_order: 4,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('Event details draft conversion and validation (#124)', () => {
  it('validates real ISO calendar dates and rejects impossible calendar dates', () => {
    expect(isValidIsoDate('2027-06-12')).toBe(true);
    expect(isValidIsoDate('2028-02-29')).toBe(true);
    expect(isValidIsoDate('2027-02-29')).toBe(false);
    expect(isValidIsoDate('2027-06-31')).toBe(false);
    expect(isValidIsoDate('12/06/2027')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('distinguishes omitted end, Until finish, same-day end, and explicit overnight later date', () => {
    const omitted = detailsFromOccasion(
      makeOccasion({ end_at: null, until_finish: false }),
      'Asia/Jakarta',
    );
    expect(omitted.ending).toBe('none');
    expect(omitted.endDate).toBe('');
    expect(omitted.endTime).toBe('');
    expect(detailsToPayload(omitted)).toMatchObject({
      end_at: '',
      until_finish: false,
    });

    const untilFinish = detailsFromOccasion(
      makeOccasion({ end_at: null, until_finish: true }),
      'Asia/Jakarta',
    );
    expect(untilFinish.ending).toBe('until_finish');
    expect(detailsToPayload(untilFinish)).toMatchObject({
      end_at: '',
      until_finish: true,
    });

    const sameDay = detailsFromOccasion(
      makeOccasion({
        start_at: '2027-06-12T02:00:00Z',
        end_at: '2027-06-12T04:00:00Z',
      }),
      'Asia/Jakarta',
    );
    expect(sameDay.ending).toBe('same_day');
    expect(sameDay.startDate).toBe('2027-06-12');
    expect(sameDay.startTime).toBe('09:00');
    expect(sameDay.endDate).toBe('');
    expect(sameDay.endTime).toBe('11:00');

    const overnight = detailsFromOccasion(makeOccasion(), 'Asia/Jakarta');
    expect(overnight.ending).toBe('later_date');
    expect(overnight.startDate).toBe('2027-06-12');
    expect(overnight.startTime).toBe('23:40');
    expect(overnight.endDate).toBe('2027-06-13');
    expect(overnight.endTime).toBe('01:20');
  });

  it('recomputes instants when switching Asia/Jakarta to Asia/Tokyo while preserving local overnight times', () => {
    const dancing = detailsFromOccasion(makeOccasion(), 'Asia/Jakarta');
    const inTokyo = { ...dancing, timezone: 'Asia/Tokyo' };
    const parsed = core('Asia/Jakarta').parse(detailsToPayload(inTokyo));

    expect(parsed.start_at).toBe('2027-06-12T14:40:00Z');
    expect(parsed.end_at).toBe('2027-06-12T16:20:00Z');
    expect(parsed.timezone).toBe('Asia/Tokyo');

    const reception = {
      id: 'reception',
      start_at: '2027-06-12T15:30:00Z',
      sort_order: 3,
    };
    const dancingBefore = {
      id: 'dancing',
      start_at: '2027-06-12T16:40:00Z',
      sort_order: 4,
    };
    const dancingAfter = {
      ...dancingBefore,
      start_at: parsed.start_at,
    };
    expect(compareOccasions(reception, dancingBefore)).toBeLessThan(0);
    expect(compareOccasions(dancingAfter, reception)).toBeLessThan(0);
  });

  it('rejects missing title, invalid dates, ambiguous DST times, and end before start', () => {
    const base = {
      ...blankDetails(),
      title: 'Gala',
      startDate: '2027-06-12',
      startTime: '23:40',
    };

    expect(
      validateDetails({ ...base, title: '  ' }, 'Asia/Jakarta').title,
    ).toBeTruthy();

    expect(
      validateDetails({ ...base, startDate: '2027-02-30' }, 'Asia/Jakarta')
        .startDate,
    ).toBeTruthy();

    // Ambiguous DST fall-back time in America/New_York (2027-11-07 01:30 occurs twice)
    expect(
      validateDetails(
        {
          ...base,
          timezone: 'America/New_York',
          startDate: '2027-11-07',
          startTime: '01:30',
        },
        'Asia/Jakarta',
      ).startTime,
    ).toBeTruthy();

    // End before start on same day
    expect(
      validateDetails(
        { ...base, ending: 'same_day', endTime: '01:20' },
        'Asia/Jakarta',
      ).endTime,
    ).toBeTruthy();

    // Later date must be strictly after start date
    expect(
      validateDetails(
        {
          ...base,
          ending: 'later_date',
          endDate: '2027-06-12',
          endTime: '23:55',
        },
        'Asia/Jakarta',
      ).endDate,
    ).toBeTruthy();

    // Valid overnight later date passes
    expect(
      validateDetails(
        {
          ...base,
          ending: 'later_date',
          endDate: '2027-06-13',
          endTime: '01:20',
        },
        'Asia/Jakarta',
      ),
    ).toEqual({});
  });

  it('provides full IANA time zone options including Wedding default and custom zone', () => {
    const options = resolveTimeZoneOptions('Asia/Jakarta', 'Asia/Tokyo');
    expect(options).toContain('Asia/Jakarta');
    expect(options).toContain('Asia/Tokyo');
    expect(options).toContain('America/New_York');
  });
});
