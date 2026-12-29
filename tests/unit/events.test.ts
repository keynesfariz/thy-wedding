import { it, expect } from 'vitest';
import {
  coordinates,
  core,
  dress,
  informationItem,
  sections,
  travelBlock,
  labels,
} from '@/lib/events/schema';
import { formatLucideIconName, isLucideIconName } from '@/lib/events/icons';
import { DEFAULT_EVENT_LABELS, resolveEventLabels } from '@/lib/events/labels';

it('accepts coordinate pairs on the boundary and clears both together', () => {
  expect(coordinates.parse(' -90, +180 ')).toEqual({
    venue_lat: -90,
    venue_lng: 180,
  });
  expect(coordinates.parse('')).toEqual({ venue_lat: null, venue_lng: null });
  for (const value of ['91,0', '0,-181', '1,', 'NaN,0', '1,2,3', '0x10,1'])
    expect(coordinates.safeParse(value).success).toBe(false);
});

it('interprets venue time in the selected zone and accepts only Google Maps deep links', () => {
  const event = {
    title: 'Dinner',
    subtitle: '',
    visibility: 'public',
    timezone: '',
    start_at: '2030-05-01T12:00',
    end_at: '2030-05-01T12:00',
    until_finish: false,
    venue_name: '',
    venue_address: '',
    coordinates: '0,0',
    google_maps_url: 'https://www.google.com/maps/place/Bali',
  };
  const schema = core('Asia/Jakarta');
  expect(schema.parse(event).start_at).toBe('2030-05-01T05:00:00Z');
  expect(
    schema.parse({ ...event, timezone: 'Asia/Makassar', until_finish: true })
      .end_at,
  ).toBeNull();
  for (const patch of [
    { end_at: '2030-05-01T11:59' },
    { timezone: 'Moon/Base' },
    { timezone: 'America/New_York', start_at: '2030-03-10T02:30', end_at: '' },
    ...[
      'https://www.google.com/else',
      'https://maps.google.com.evil.org',
      'javascript:alert(1)',
      'https://a@maps.app.goo.gl/a',
      'http://maps.google.com',
    ].map((google_maps_url) => ({ google_maps_url })),
  ])
    expect(schema.safeParse({ ...event, ...patch }).success).toBe(false);
});

it('limits the shared and custom palettes and inspiration photos per group', () => {
  const valid = {
    color_palette: Array(6).fill('#dA2123'),
    women: {
      photo_media_ids: Array.from({ length: 3 }, () => crypto.randomUUID()),
    },
  };
  expect(dress.parse(valid)).toEqual(valid);
  for (const patch of [
    { color_palette: ['blue'] },
    { men: valid.women },
    { color_palette: Array(7).fill('#ffffff') },
    { men: { photo_media_ids: Array(4).fill(crypto.randomUUID()) } },
  ])
    expect(dress.safeParse({ ...valid, ...patch }).success).toBe(false);
});
it('checks structured schedules, notes and HTTPS travel links', () => {
  const item = { id: crypto.randomUUID(), title: 'Parking' };
  expect(
    sections.information_items.safeParse([{ ...item, body: ' ' }]).success,
  ).toBe(false);
  expect(
    sections.rundown_items.safeParse([{ ...item, start_time: '25:30' }])
      .success,
  ).toBe(false);
  const travel = {
    ...item,
    category: 'Parking',
    description: 'Valet',
    link_url: 'https://example.org/parking',
  };
  expect(sections.travel_blocks.parse([travel])).toEqual([travel]);
  for (const link_url of [
    'javascript:evil',
    'http://example.org',
    'https://name:secret@example.org',
  ])
    expect(
      sections.travel_blocks.safeParse([{ ...travel, link_url }]).success,
    ).toBe(false);
});
it('drops blank overrides so the corresponding locale label applies', () => {
  expect(labels.parse({ venue: '  ', dress_code: ' Attire ' })).toEqual({
    dress_code: 'Attire',
  });
});

it('resolves canonical en and id event label fallbacks when overrides are cleared', () => {
  expect(DEFAULT_EVENT_LABELS.id.venue).toBe('Lokasi');
  expect(DEFAULT_EVENT_LABELS.id.dress_code).toBe('Busana');
  expect(
    resolveEventLabels('id', { venue: '  ', dress_code: 'Pakaian' }),
  ).toMatchObject({
    venue: 'Lokasi',
    dress_code: 'Pakaian',
    rundown: 'Susunan Acara',
  });
  expect(resolveEventLabels('en', {})).toMatchObject({
    venue: 'Venue',
    dress_code: 'Dress Code',
    how_to_travel: 'How to Travel',
  });
});

it('validates optional Lucide icon names on Guest Information and Travel items', () => {
  const id = crypto.randomUUID();
  expect(isLucideIconName('Car')).toBe(true);
  expect(isLucideIconName('NotAnIcon')).toBe(false);
  expect(isLucideIconName('constructor')).toBe(false);
  expect(isLucideIconName('__proto__')).toBe(false);
  expect(formatLucideIconName('MapPin')).toBe('Map Pin');

  expect(
    informationItem.parse({
      id,
      title: '  Venue Access  ',
      body: '  Use the north lift.  ',
      icon: 'Info',
    }),
  ).toEqual({
    id,
    title: 'Venue Access',
    body: 'Use the north lift.',
    icon: 'Info',
  });

  expect(
    informationItem.parse({
      id,
      title: 'Venue Access',
      body: 'Use the north lift.',
      icon: '',
    }),
  ).toEqual({
    id,
    title: 'Venue Access',
    body: 'Use the north lift.',
  });

  expect(
    travelBlock.parse({
      id,
      category: '  Parking  ',
      title: '  Valet  ',
      description: '  Free valet at entrance.  ',
      link_url: 'https://example.org/parking',
      link_label: '  Map  ',
      icon: 'Car',
    }),
  ).toEqual({
    id,
    category: 'Parking',
    title: 'Valet',
    description: 'Free valet at entrance.',
    link_url: 'https://example.org/parking',
    link_label: 'Map',
    icon: 'Car',
  });

  for (const badIcon of ['NotAnIcon', 'car', 'constructor', '__proto__', ' ']) {
    expect(
      informationItem.safeParse({
        id,
        title: 'Access',
        body: 'Lift',
        icon: badIcon,
      }).success,
    ).toBe(false);
    expect(
      travelBlock.safeParse({
        id,
        category: 'Parking',
        title: 'Valet',
        description: 'At gate',
        icon: badIcon,
      }).success,
    ).toBe(false);
  }
});
