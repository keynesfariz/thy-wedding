import { expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Home } from '@/components/invitation/home';
import { InvitationShell } from '@/components/invitation/shell';
import type { WeddingInvitationViewModel as Wedding } from '@/lib/invitation/model';

const wedding = {
  slug: 'mia-lee',
  locale: 'en',
  fonts: [],
  occasions: [],
  faqs: [],
  gifts_config: { accounts: [], wishlist_items: [] },
  features: {
    hero: {},
    couple_intro: {},
    occasions: { display_title: 'Our day', show_banner: true },
  },
  partners: [
    { nickname: 'Mia', full_name: 'Mia Rose' },
    { nickname: 'Lee', full_name: 'Lee Snow' },
  ],
  media: { hero: 'https://example.org/hero.jpg' },
  hero_media_id: 'hero',
  opening_cover_enabled: true,
} as unknown as Wedding;
const guest = {
  name: 'Rae <b>',
  invalid: false,
  rsvps: null,
  query: '?to=Rae',
};
it('renders a personalized Home with monograms and escaped names', () => {
  const html = renderToStaticMarkup(
    <InvitationShell
      stylesheet="/preview/draft.css"
      wedding={wedding}
      page="home"
      guest={guest}>
      <Home wedding={wedding} guest={guest} wishes={[]} />
    </InvitationShell>,
  );
  expect(html).toContain('Mia Rose');
  expect(html).toContain('M&amp;L');
  expect(html).toContain('Rae &lt;b&gt;');
  expect(html).toContain('/wedding/mia-lee/events?to=Rae');
  expect(html.match(/<button[^>]*tw-cover-cta[^>]*>/)?.[0]).toContain(
    'disabled',
  );
});
it('uses the main photo for missing banners and bypasses the cover on subpages', () => {
  const html = renderToStaticMarkup(
    <InvitationShell
      stylesheet="/preview/draft.css"
      wedding={wedding}
      page="events"
      guest={null}>
      {null}
    </InvitationShell>,
  );
  expect(html).toContain('Our day');
  expect(html).toContain('href="/preview/draft.css"');
  expect(html).not.toContain('undefined/style.css');
  expect(html).toContain('src="https://example.org/hero.jpg"');
  expect(html).not.toContain('tw-cover');
});
