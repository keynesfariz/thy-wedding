import { describe, expect, it } from 'vitest';
import { validSlug } from '@/lib/wedding/slug';
import {
  buildAutomaticSlug,
  suggestWeddingSlug,
} from '@/lib/wedding/suggest-slug';

describe('suggestWeddingSlug', () => {
  it('prefers nicknames over full names in Partner order', () => {
    expect(
      suggestWeddingSlug([
        { full_name: 'Ayu Lestari', nickname: 'Nana' },
        { full_name: 'Budi Santoso', nickname: 'Budi' },
      ]),
    ).toBe('nana-and-budi');
  });

  it('falls back to first names when nicknames are blank', () => {
    expect(
      suggestWeddingSlug([
        { full_name: 'Ayu Lestari', nickname: '' },
        { full_name: 'Budi Santoso', nickname: '   ' },
      ]),
    ).toBe('ayu-and-budi');
  });

  it('mixes nickname for one partner and first name for the other in order', () => {
    expect(
      suggestWeddingSlug([
        { full_name: 'Siti Nurhaliza', nickname: '' },
        { full_name: 'Muhammad Fariz', nickname: 'Fariz' },
      ]),
    ).toBe('siti-and-fariz');
  });

  it('matches server normalization for diacritics, punctuation, and casing', () => {
    expect(
      suggestWeddingSlug([
        { full_name: "Renée O'Connor", nickname: '' },
        { full_name: 'José María', nickname: '' },
      ]),
    ).toBe('renee-and-jose');
  });

  it('handles identical names cleanly', () => {
    expect(
      suggestWeddingSlug([
        { full_name: 'Alex Tan', nickname: 'Alex' },
        { full_name: 'Alex Lim', nickname: 'Alex' },
      ]),
    ).toBe('alex-and-alex');
  });

  it('omits empty partner segments instead of trailing -and', () => {
    expect(
      suggestWeddingSlug([
        { full_name: 'Ayu Lestari', nickname: '' },
        { full_name: '', nickname: '' },
      ]),
    ).toBe('ayu');
  });

  it('returns null when names are empty, too short, or non-Latin only', () => {
    expect(
      suggestWeddingSlug([
        { full_name: '', nickname: '' },
        { full_name: '', nickname: '' },
      ]),
    ).toBeNull();

    expect(
      suggestWeddingSlug([
        { full_name: '🌸', nickname: '' },
        { full_name: '✨', nickname: '' },
      ]),
    ).toBeNull();

    expect(
      suggestWeddingSlug([
        { full_name: 'Al', nickname: '' },
        { full_name: '', nickname: '' },
      ]),
    ).toBeNull();
  });

  it('truncates long suggestions to at most 70 characters without trailing hyphens', () => {
    const suggested = suggestWeddingSlug([
      { full_name: 'a'.repeat(50), nickname: '' },
      { full_name: 'b'.repeat(50), nickname: '' },
    ]);
    expect(suggested).not.toBeNull();
    expect(suggested!.length).toBeLessThanOrEqual(70);
    expect(validSlug(suggested!)).toBe(true);
  });
});

describe('buildAutomaticSlug', () => {
  it('returns the suggested slug when available and falls back with suffix otherwise', () => {
    expect(
      buildAutomaticSlug(
        [
          { full_name: 'Ayu Lestari', nickname: '' },
          { full_name: 'Budi Santoso', nickname: '' },
        ],
        () => 'deadbeef',
      ),
    ).toBe('ayu-and-budi');

    expect(
      buildAutomaticSlug(
        [
          { full_name: '🌸', nickname: '' },
          { full_name: '✨', nickname: '' },
        ],
        () => 'deadbeef',
      ),
    ).toBe('wedding-deadbeef');
  });
});
