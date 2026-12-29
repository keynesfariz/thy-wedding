import { it, expect, vi } from 'vitest';
import { featured } from '@/components/invitation/occasion';
import { renderToStaticMarkup } from 'react-dom/server';
import { Events } from '@/components/invitation/events';
import type { WeddingInvitationViewModel as Wedding } from '@/lib/invitation/model';
import { FeaturedOccasion } from '@/components/invitation/venue';
import { visiblePages } from '@/lib/invitation/pages';
import { Invitation } from '@/app/(public-wedding)/wedding/[slug]/invitation';
const publicEvent = { start_at: '2027-01-01T01:00Z' };
const privateEvent = { start_at: '2026-12-31T21:00Z' };
it('counts the visible schedule and features its next start, independent of tab order', () => {
  const now = Date.parse('2026-12-31T20:00Z');
  expect(featured([publicEvent], now)).toEqual({
    count: 1,
    event: publicEvent,
  });
  expect(featured([publicEvent, privateEvent], now)).toEqual({
    count: 2,
    event: privateEvent,
  });
});
it('falls back to the last start when all visible events have passed', () => {
  expect(
    featured([publicEvent, privateEvent], Date.parse('2027-01-03')).event,
  ).toEqual(publicEvent);
});
it('breaks simultaneous start ties in featured by sort_order then id', () => {
  const sameTime = '2027-01-01T01:00Z';
  const laterOrder = { id: 'a', start_at: sameTime, sort_order: 2 };
  const earlierOrderB = { id: 'b', start_at: sameTime, sort_order: 1 };
  const earlierOrderA = { id: 'a', start_at: sameTime, sort_order: 1 };
  expect(
    featured(
      [laterOrder, earlierOrderB, earlierOrderA],
      Date.parse('2026-12-31'),
    ).event,
  ).toEqual(earlierOrderA);
});
const event = {
  ...publicEvent,
  title: 'Ceremony',
  id: 'abc',
  venue_address: 'Sunset Lane',
  venue_name: 'Garden',
  dress_code: null,
  venue_lat: null,
  venue_lng: null,
};
const wedding = {
  slug: 'a-b',
  default_timezone: 'Asia/Jakarta',
  locale: 'en',
  occasion_labels: { venue: 'Location' },
  default_dress_code: { color_palette: [], summary: 'Cocktail' },
  occasions: [event],
} as unknown as Wedding;
it('renders a single occasion with local time, custom labels and inherited attire without tabs or map', () => {
  const html = renderToStaticMarkup(<Events wedding={wedding} />);
  for (const text of [
    'Location',
    'Cocktail',
    'Sunset Lane',
    '08:00',
    'Copy address',
    'Google Maps',
  ])
    expect(html).toContain(text);
  expect(html).not.toMatch(/tablist|tw-venue-map|inherit/i);
});
it('replaces default attire and renders guidance, photos, schedule, travel and equator venue', () => {
  const photo = '019c0000-0000-7000-8000-000000000101';
  const item = { id: photo, title: 'Welcome' };
  const detailed = {
    ...wedding,
    locale: 'id',
    media: { [photo]: 'https://example.org/dress.jpg' },
    occasions: [
      {
        ...event,
        venue_lat: 0,
        venue_lng: 0,
        dress_code: {
          color_palette: ['#abcdef'],
          women: { description: 'Kebaya', photo_media_ids: [photo] },
        },
        rundown_items: [{ ...item, start_time: '10:30' }],
        information_items: [{ ...item, body: 'Garden party' }],
        travel_blocks: [{ ...item, category: 'Rail', description: 'Station' }],
      },
    ],
  } as unknown as Wedding;
  const html = renderToStaticMarkup(<Events wedding={detailed} />);
  for (const text of [
    'Busana',
    'Kebaya',
    '#abcdef',
    'dress.jpg',
    '10:30',
    'Garden party',
    'Rail',
    'Station',
    'tw-venue-map',
  ])
    expect(html).toContain(text);
  expect(html).not.toContain('Cocktail');
});
it('offers tabs in couple order with one tab per visible occasion', () => {
  const html = renderToStaticMarkup(
    <Events
      wedding={{
        ...wedding,
        occasions: [
          ...wedding.occasions,
          { ...wedding.occasions[0], title: 'Dinner', id: 'dinner' },
        ],
      }}
    />,
  );
  expect(html.match(/role="tab"/g)).toHaveLength(2);
  expect(html.indexOf('Ceremony')).toBeLessThan(html.indexOf('Dinner'));
});
it('links to full details with the guest query and visible count', () => {
  const html = renderToStaticMarkup(
    <FeaturedOccasion wedding={wedding} query="?to=Rae" now={0} />,
  );
  expect(html).toContain('/wedding/a-b/events?to=Rae');
  expect(html).toContain('1 Event');
});
it('excludes Events when the occasions feature is disabled even with visible dates', () => {
  expect(
    visiblePages({
      ...wedding,
      features: {},
      faqs: [],
      gifts_config: {
        accounts: [],
        wishlist_items: [],
      } as unknown as Wedding['gifts_config'],
    }),
  ).not.toContain('events');
});

vi.mock('@/app/(public-wedding)/wedding/[slug]/metadata', () => ({
  requireWedding: async () => ({ features: { hero: {} } }),
}));
it('rejects a direct Events request when occasions are disabled before rendering the guest overlay', async () => {
  const render = vi.fn();
  await expect(
    Invitation({
      params: Promise.resolve({ slug: wedding.slug }),
      searchParams: Promise.resolve({}),
      page: 'events',
      children: render,
    }),
  ).rejects.toMatchObject({ digest: 'NEXT_HTTP_ERROR_FALLBACK;404' });
  expect(render).not.toHaveBeenCalled();
});

it('renders validated Lucide icons beside Guest Information and Travel titles and isolates occasions', () => {
  const infoId = '019c0000-0000-7000-8000-000000000201';
  const travelId = '019c0000-0000-7000-8000-000000000202';
  const html = renderToStaticMarkup(
    <Events
      wedding={
        {
          ...wedding,
          occasions: [
            {
              ...event,
              id: 'ceremony',
              title: 'Ceremony',
              information_items: [
                {
                  id: infoId,
                  title: 'Step-free access',
                  body: 'North lift',
                  icon: 'Info',
                },
              ],
              travel_blocks: [
                {
                  id: travelId,
                  category: 'Parking',
                  title: 'Valet',
                  description: 'At main gate',
                  icon: 'Car',
                },
              ],
            },
            {
              ...event,
              id: 'reception',
              title: 'Reception',
              information_items: [],
              travel_blocks: [],
            },
          ],
        } as unknown as Wedding
      }
    />,
  );
  expect(html).toContain('data-lucide-icon="Info"');
  expect(html).toContain('data-lucide-icon="Car"');
  expect(html).toContain('Step-free access');
  expect(html).toContain('Valet');

  const receptionOnlyHtml = renderToStaticMarkup(
    <Events
      wedding={
        {
          ...wedding,
          occasions: [
            {
              ...event,
              id: 'reception',
              title: 'Reception',
              information_items: [],
              travel_blocks: [],
            },
          ],
        } as unknown as Wedding
      }
    />,
  );
  expect(receptionOnlyHtml).not.toContain('Step-free access');
  expect(receptionOnlyHtml).not.toContain('Valet');
  expect(receptionOnlyHtml).not.toContain('data-lucide-icon=');
});
