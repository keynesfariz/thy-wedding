import { expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { WeddingInvitationViewModel as Wedding } from '@/lib/invitation/model';
import { Questions } from '@/components/invitation/questions';
import { visiblePages } from '@/lib/invitation/pages';
import { Rsvp } from '@/components/invitation/rsvp';
import { filterWishlist } from '@/components/invitation/wishlist';
import { Gifts } from '@/components/invitation/gifts';
import { vi } from 'vitest';
import { Invitation } from '@/app/(public-wedding)/wedding/[slug]/invitation';
import { getPublishedWeddingBySlug } from '@/lib/invitation/public';
import { personalize } from '@/lib/invitation/guest';

const wedding = {
  locale: 'en',
  features: { faq: {}, cash_fund_registry: {}, smart_rsvp: {} },
  gifts_config: { accounts: [], wishlist_items: [] },
  faqs: [],
  occasions: [{ id: 'one', title: 'Tea' }],
} as unknown as Wedding;

it('keeps RSVP and hides empty gifts and questions from navigation', () => {
  expect(visiblePages(wedding)).toEqual(['home', 'rsvp']);
});

it('localizes only the uncategorized FAQ heading on Indonesian invitations', () => {
  const view: Wedding = {
    ...wedding,
    locale: 'id',
    faqs: [null, 'General'].map((category, index) => ({
      id: String(index),
      occasion_id: null,
      question: ['Where?', 'When?'][index],
      answer: 'Here',
      sort_order: index,
      category,
    })),
  };
  const html = renderToStaticMarkup(<Questions wedding={view} />);
  expect(html).toContain('>Umum</h2>');
  expect(html).toContain('>General</h2>');
});

it('shows general questions and names visible celebrations without revealing other questions', () => {
  const view = {
    ...wedding,
    faqs: [null, 'one', 'two'].map((occasion_id, index) => ({
      id: String(index),
      occasion_id,
      question: ['Where?', 'When?', 'Private?'][index],
      answer: 'Here',
      sort_order: index,
      category: null,
    })),
  };
  const html = renderToStaticMarkup(<Questions wedding={view} />);
  expect(visiblePages(view)).toContain('faq');
  expect(html).toContain('General');
  expect(html).toContain('Tea');
  expect(html).toContain('Where?');
  expect(html).toContain('When?');
  expect(html).not.toContain('Private?');
});
it('only shows the invited celebrations and existing replies with a personal invitation', () => {
  const guest = {
    name: 'Ana',
    query: '',
    invalid: false,
    rsvps: [
      { occasion_id: 'one', max_pax: 3, attending_pax: 2, status: 'attending' },
    ],
  };
  const html = renderToStaticMarkup(
    <Rsvp
      wedding={{
        ...wedding,
        default_timezone: 'Asia/Jakarta',
        rsvp_deadline: '2030-01-01T18:00:00Z',
      }}
      guest={guest}
    />,
  );
  for (const label of ['Ana', 'Tea', 'Attending', '2', '3', 'January 2, 2030'])
    expect(html).toContain(label);
  const notice = renderToStaticMarkup(<Rsvp wedding={wedding} guest={null} />);
  expect(notice).toContain('personal invitation');
  expect(
    renderToStaticMarkup(
      <Rsvp
        wedding={wedding}
        guest={{ ...guest, invalid: true, rsvps: null }}
      />,
    ),
  ).toEqual(notice);
});
it('offers categories in the registry without reserving an All category name', () => {
  const wishlist_items = ['Home', 'All', 'Home'].map((category, index) => ({
    category,
    id: String(index),
    item_name: 'Clock ' + index,
    url: 'https://example.org/',
    photo_media_id: 'hero',
  }));
  const view = {
    ...wedding,
    media: { hero: 'https://example.org/item.jpg' },
    gifts_config: {
      accounts: [
        {
          id: '1',
          provider: 'ABC',
          account_number: '0012',
          account_holder: 'Lee',
        },
      ],
      wishlist_items,
      qris_media_id: 'hero',
      shipping_address: {
        address: 'Main Street',
        phone: '123',
        recipient_name: 'Lee',
      },
    },
  };
  expect(visiblePages(view)).toContain('gifts');
  expect(filterWishlist(wishlist_items, null)).toHaveLength(3);
  expect(filterWishlist(wishlist_items, 'All').map((item) => item.id)).toEqual([
    '1',
  ]);
  const html = renderToStaticMarkup(<Gifts wedding={view} />);
  const images = html.match(/<img[^>]*>/g) ?? [];
  expect(images).toHaveLength(4);
  for (const image of images) {
    expect(image).toContain('loading="lazy"');
    expect(image).toContain('decoding="async"');
  }
  expect(html.match(/<button[^>]*tw-filter-tab[^>]*>/)?.[0]).toContain(
    'disabled',
  );
  for (const label of [
    '0012',
    'QRIS',
    'Main Street',
    'loading="lazy"',
    'rel="noreferrer"',
    'Clock 1',
  ])
    expect(html).toContain(label);
});
vi.mock('next/cache', () => ({ io: vi.fn() }));
vi.mock('next/headers', () => ({ headers: vi.fn(async () => new Headers()) }));
vi.mock('@/lib/invitation/guest', () => ({ personalize: vi.fn() }));
vi.mock('@/lib/invitation/public', () => ({
  getPublishedWeddingBySlug: vi.fn(),
}));
it.each(['faq', 'rsvp', 'gifts'] as const)(
  'returns 404 for %s when its feature is unavailable',
  async (page) => {
    const unavailable = {
      ...wedding,
      published_design_version_id: 'version',
      features: {},
    };
    vi.mocked(getPublishedWeddingBySlug).mockResolvedValueOnce(unavailable);
    expect(visiblePages(unavailable)).toEqual(['home']);
    await expect(
      Invitation({
        page,
        params: Promise.resolve({ slug: 'tea' }),
        searchParams: Promise.resolve({}),
        children: () => null,
      }),
    ).rejects.toMatchObject({ digest: 'NEXT_HTTP_ERROR_FALLBACK;404' });
  },
);

it('propagates personalized wedding occasions and faqs through getView without discarding view.wedding', async () => {
  const publicWedding = {
    ...wedding,
    published_design_version_id: 'version',
    features: { occasions: {}, faq: {}, smart_rsvp: {} },
  } as unknown as Wedding & { published_design_version_id: string };
  const personalizedWedding = {
    ...publicWedding,
    occasions: [...publicWedding.occasions, { id: 'two', title: 'Secret' }],
    primary_countdown_occasion_id: 'two',
  } as unknown as Wedding;
  const guest = {
    name: 'Ana',
    query: '?invite=abcd1234efgh',
    invalid: false,
    rsvps: [],
  };
  vi.mocked(getPublishedWeddingBySlug).mockResolvedValueOnce(publicWedding);
  vi.mocked(personalize).mockResolvedValueOnce({
    wedding: personalizedWedding,
    guest,
  });

  let capturedGetView:
    (() => Promise<import('@/lib/invitation/model').InvitationView>) | null =
    null;
  await Invitation({
    page: 'events',
    params: Promise.resolve({ slug: 'tea' }),
    searchParams: Promise.resolve({ invite: 'abcd1234efgh' }),
    children: ({ getView }) => {
      capturedGetView = getView;
      return null;
    },
  });

  expect(capturedGetView).not.toBeNull();
  const view = await capturedGetView!();
  expect(view.guest).toEqual(guest);
  expect(view.wedding.occasions.map((o) => o.title)).toEqual(['Tea', 'Secret']);
  expect(view.wedding.primary_countdown_occasion_id).toBe('two');
});
