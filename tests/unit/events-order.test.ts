import { describe, expect, it } from 'vitest';
import {
  compareBySortOrder,
  compareOccasions,
  sortOccasions,
} from '@/lib/events/order';

describe('compareOccasions', () => {
  it('orders events by actual start instant across time zones, including past events', () => {
    const past = {
      id: 'c-past',
      start_at: '2020-01-01T08:00:00Z',
      sort_order: 5,
    };
    // 10:00+09:00 is 01:00Z (earlier instant than 09:00+07:00 = 02:00Z)
    const tokyo = {
      id: 'b-tokyo',
      start_at: '2030-05-01T10:00:00+09:00',
      sort_order: 2,
    };
    const jakarta = {
      id: 'a-jakarta',
      start_at: '2030-05-01T09:00:00+07:00',
      sort_order: 0,
    };

    expect(sortOccasions([jakarta, tokyo, past]).map((o) => o.id)).toEqual([
      'c-past',
      'b-tokyo',
      'a-jakarta',
    ]);
  });

  it('breaks simultaneous start instant ties by sort_order then stable id', () => {
    const sameInstantA = {
      id: '00000000-0000-0000-0000-000000000002',
      start_at: '2030-05-01T05:00:00Z',
      sort_order: 1,
    };
    const sameInstantB = {
      id: '00000000-0000-0000-0000-000000000001',
      start_at: '2030-05-01T12:00:00+07:00',
      sort_order: 1,
    };
    const sameInstantEarlierOrder = {
      id: '00000000-0000-0000-0000-000000000009',
      start_at: '2030-05-01T05:00:00.000Z',
      sort_order: 0,
    };

    const sorted = [
      sameInstantA,
      sameInstantB,
      sameInstantEarlierOrder,
    ].toSorted(compareOccasions);
    expect(sorted.map((o) => o.id)).toEqual([
      '00000000-0000-0000-0000-000000000009',
      '00000000-0000-0000-0000-000000000001',
      '00000000-0000-0000-0000-000000000002',
    ]);
  });
});

describe('compareBySortOrder', () => {
  it('preserves manual sort_order with stable id tie-break', () => {
    const items = [
      { id: 'b', sort_order: 1 },
      { id: 'a', sort_order: 1 },
      { id: 'c', sort_order: 0 },
    ];
    expect(items.toSorted(compareBySortOrder).map((item) => item.id)).toEqual([
      'c',
      'a',
      'b',
    ]);
  });
});
