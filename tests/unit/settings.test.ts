import { expect, it } from 'vitest';
import { settings } from '@/lib/wedding/settings';
const schema = settings({ slug: 'sam-alex', published_at: null });
const draft = {
  initial: 'sam-alex',
  locale: 'en',
  default_timezone: 'Asia/Tokyo',
  default_max_pax: 20,
  rsvp_deadline: '2030-02-03T15:00',
};
it('stores a wedding-local deadline as an instant and clears it explicitly', () => {
  expect(schema.parse(draft).rsvp_deadline).toBe('2030-02-03T06:00:00Z');
  expect(
    schema.parse({ ...draft, rsvp_deadline: '' }).rsvp_deadline,
  ).toBeNull();
});
it('rejects ambiguous local times, invalid defaults and protected fields', () => {
  for (const patch of [
    { default_timezone: 'America/New_York', rsvp_deadline: '2030-11-03T01:30' },
    { default_timezone: 'No/Zone' },
    { default_max_pax: 0 },
    { default_max_pax: 1.5 },
    { locale: 'fr' },
    { is_paid: true },
    { opening_cover_enabled: false },
    { og_image_media_id: null },
    { slug: 'ab' },
    { slug: 'a'.repeat(81) },
    { slug: 'double--dash' },
  ]) {
    expect(schema.safeParse({ ...draft, ...patch }).success).toBe(false);
  }
});
