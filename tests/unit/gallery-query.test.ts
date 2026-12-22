import { describe, expect, it } from 'vitest';
import {
  buildGalleryHref,
  computePagination,
  galleryPreviewLink,
  normalizeGalleryQuery,
  parseGalleryPreviewParams,
} from '@/lib/gallery/query';

describe('normalizeGalleryQuery', () => {
  it('returns bounded defaults for empty or missing params', () => {
    expect(normalizeGalleryQuery({})).toEqual({
      kind: 'all',
      price: 'all',
      sort: 'most_remixed',
      page: 1,
      pageSize: 9,
    });
  });

  it('normalizes valid enum values and takes the first value from arrays', () => {
    expect(
      normalizeGalleryQuery({
        kind: [' STUDIO ', 'community'],
        price: 'Paid',
        sort: 'newest',
        page: '3',
        per: '6',
      }),
    ).toEqual({
      kind: 'studio',
      price: 'paid',
      sort: 'newest',
      page: 3,
      pageSize: 6,
    });
  });

  it('falls back to safe defaults for unknown enum values and clamps page and pageSize', () => {
    expect(
      normalizeGalleryQuery({
        kind: 'invalid',
        price: 'expensive',
        sort: 'random',
        page: '-5',
        per: '50',
      }),
    ).toEqual({
      kind: 'all',
      price: 'all',
      sort: 'most_remixed',
      page: 1,
      pageSize: 9,
    });

    expect(normalizeGalleryQuery({ page: '99999' }).page).toBe(100);
    expect(normalizeGalleryQuery({ page: '2.9' }).page).toBe(2);
    expect(normalizeGalleryQuery({ page: 'not-a-number' }).page).toBe(1);
  });
});

describe('buildGalleryHref', () => {
  it('omits default values to keep gallery URLs canonical', () => {
    expect(buildGalleryHref({})).toBe('/gallery');
    expect(
      buildGalleryHref({
        kind: 'all',
        price: 'all',
        sort: 'most_remixed',
        page: 1,
        pageSize: 9,
      }),
    ).toBe('/gallery');
  });

  it('serializes only non-default filters in a deterministic order', () => {
    expect(
      buildGalleryHref({
        kind: 'community',
        price: 'free',
        sort: 'newest',
        page: 2,
        pageSize: 6,
      }),
    ).toBe('/gallery?kind=community&price=free&sort=newest&page=2&per=6');
  });
});

describe('computePagination', () => {
  it('handles zero items without producing zero pages', () => {
    expect(computePagination(0, 1, 9)).toEqual({
      totalCount: 0,
      totalPages: 1,
      page: 1,
      hasPrev: false,
      hasNext: false,
      from: 0,
      to: 8,
    });
  });

  it('clamps out-of-range page numbers and computes exact Supabase range bounds', () => {
    expect(computePagination(20, 2, 9)).toEqual({
      totalCount: 20,
      totalPages: 3,
      page: 2,
      hasPrev: true,
      hasNext: true,
      from: 9,
      to: 17,
    });

    expect(computePagination(12, 5, 6)).toEqual({
      totalCount: 12,
      totalPages: 2,
      page: 2,
      hasPrev: true,
      hasNext: false,
      from: 6,
      to: 11,
    });
  });
});

describe('gallery preview params and links', () => {
  it('parses valid 5-page names and thumb flag with safe defaults', () => {
    expect(parseGalleryPreviewParams({})).toEqual({
      page: 'home',
      thumb: false,
    });
    expect(parseGalleryPreviewParams({ page: 'rsvp', thumb: '1' })).toEqual({
      page: 'rsvp',
      thumb: true,
    });
    expect(
      parseGalleryPreviewParams({ page: 'unknown', thumb: 'true' }),
    ).toEqual({
      page: 'home',
      thumb: true,
    });
  });

  it('builds encoded preview links for full pages and thumbnails', () => {
    expect(galleryPreviewLink('design-1', 'events')).toBe(
      '/preview/gallery/design-1?page=events',
    );
    expect(galleryPreviewLink('design-1', 'home', true)).toBe(
      '/preview/gallery/design-1?page=home&thumb=1',
    );
  });
});
