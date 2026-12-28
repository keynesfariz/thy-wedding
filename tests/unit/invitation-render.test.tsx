import { expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Home } from '@/components/invitation/home';
import {
  InvitationLayoutShell,
  InvitationShell,
} from '@/components/invitation/shell';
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

it('sets YouTube-compatible referrerPolicy and allow attributes on video embeds and replaces hero media when placement is hero', () => {
  const withHeroVideo = {
    ...wedding,
    features: { ...wedding.features, video_embed: { sort_order: 2 } },
    video_embed: {
      provider: 'youtube',
      url: 'https://www.youtube.com/embed/jNQXAC9IVRw',
      placement: 'hero',
    },
  } as unknown as Wedding;

  const heroHtml = renderToStaticMarkup(
    <Home wedding={withHeroVideo} guest={guest} wishes={[]} />,
  );
  expect(heroHtml).not.toContain('tw-hero-img');
  expect(heroHtml).not.toContain('id="tw-video"');
  expect(heroHtml).toMatch(
    /<div class="tw-hero-grid">[\s\S]*<div class="tw-hero-media[^"]*"><div class="tw-hero-frame"><iframe[^>]*class="tw-video-frame"[^>]*>[\s\S]*<\/div><\/div><\/div>/,
  );
  const iframe = heroHtml.match(/<iframe[^>]*>/)?.[0] ?? '';
  expect(iframe).toContain('referrerPolicy="strict-origin-when-cross-origin"');
  expect(iframe).toContain(
    'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"',
  );

  const withSectionVideo = {
    ...withHeroVideo,
    video_embed: {
      provider: 'vimeo',
      url: 'https://player.vimeo.com/video/123?h=ab12cd34ef',
      placement: 'section',
    },
  } as unknown as Wedding;

  const sectionHtml = renderToStaticMarkup(
    <Home wedding={withSectionVideo} guest={guest} wishes={[]} />,
  );
  expect(sectionHtml).toContain('tw-hero-img');
  expect(sectionHtml).toContain('id="tw-video"');
  expect(sectionHtml).toContain(
    'src="https://player.vimeo.com/video/123?h=ab12cd34ef"',
  );

  const withBothVideo = {
    ...withHeroVideo,
    video_embed: {
      provider: 'youtube',
      url: 'https://www.youtube.com/embed/jNQXAC9IVRw',
      placement: 'both',
    },
  } as unknown as Wedding;

  const bothHtml = renderToStaticMarkup(
    <Home wedding={withBothVideo} guest={guest} wishes={[]} />,
  );
  expect(bothHtml).not.toContain('tw-hero-img');
  expect(bothHtml).toContain('id="tw-video"');
  expect(bothHtml.match(/<iframe /g)).toHaveLength(2);
});

it('renders identical partner roles, long names, and portraits in the couple section', () => {
  const sameRoleWedding = {
    ...wedding,
    partners: [
      {
        role_label: 'Bride',
        full_name: 'Maya Putri Kusumawardhani',
        nickname: 'Maya',
        photo_media_id: 'portrait-1',
      },
      {
        role_label: 'Bride',
        full_name: 'Sari Dewi Kartikasari',
        nickname: 'Sari',
        photo_media_id: 'portrait-2',
      },
    ],
    media: {
      ...wedding.media,
      'portrait-1': 'https://example.org/maya.png',
      'portrait-2': 'https://example.org/sari.png',
    },
  } as unknown as Wedding;

  const html = renderToStaticMarkup(
    <Home wedding={sameRoleWedding} guest={guest} wishes={[]} />,
  );
  expect(html).toContain('Maya Putri Kusumawardhani');
  expect(html).toContain('Sari Dewi Kartikasari');
  expect(html).toContain('https://example.org/maya.png');
  expect(html).toContain('https://example.org/sari.png');
  expect(html.match(/<span>Bride<\/span>/g)).toHaveLength(2);
});

it('renders long names, love story items with and without photos, and photo-less hero with expected base hooks', () => {
  const longWedding = {
    ...wedding,
    hero_media_id: null,
    partners: [
      {
        nickname: 'Alexandria-Bartholomew',
        full_name: 'Alexandria-Bartholomew Montagu-Cholmondeley',
        role_label: 'Partner',
      },
      {
        nickname: 'Christopher-Maximilian',
        full_name: 'Christopher-Maximilian Featherstonehaugh',
        role_label: 'Partner',
      },
    ],
    features: {
      hero: {},
      love_story: { sort_order: 1 },
      photo_gallery: { sort_order: 2 },
    },
    love_story_items: [
      {
        id: 'story-1',
        date_label: '2022',
        title: 'First Meeting',
        story: 'Coffee in Bandung.',
        photo_media_id: 'hero',
      },
      {
        id: 'story-2',
        date_label: '2025',
        title: 'Engagement',
        story: 'No photo attached.',
        photo_media_id: null,
      },
    ],
    gallery_items: [{ id: 'g1', media_id: 'hero', caption: 'Golden hour' }],
  } as unknown as Wedding;

  const html = renderToStaticMarkup(
    <InvitationShell
      stylesheet="/preview/draft.css"
      wedding={longWedding}
      page="home"
      guest={{
        name: 'Professor Wilhelmina-Kensington-Smythe III',
        invalid: false,
        rsvps: null,
        query: '',
      }}>
      <Home wedding={longWedding} guest={null} wishes={[]} />
    </InvitationShell>,
  );

  expect(html).toContain('tw-hero-grid');
  expect(html).not.toContain('tw-hero-media');
  expect(html).toContain('tw-monogram-inner');
  expect(html).toContain('tw-story-timeline');
  expect(html).toContain('tw-story-photo-wrap');
  expect(html).toContain('No photo attached.');
  expect(html).toContain('tw-gallery-grid');
  expect(html).toContain('tw-gallery-caption');
});

it('renders data-tw-* theme attributes on .tw-invitation-root for default and custom themes', () => {
  const defaultHtml = renderToStaticMarkup(
    <InvitationShell
      stylesheet="/preview/draft.css"
      wedding={wedding}
      page="home"
      guest={null}>
      {null}
    </InvitationShell>,
  );
  expect(defaultHtml).toContain('data-tw-hero="split"');
  expect(defaultHtml).toContain('data-tw-header="centered"');
  expect(defaultHtml).toContain('data-tw-cards="elevated"');
  expect(defaultHtml).toContain('data-tw-nav="bar"');
  expect(defaultHtml).toContain('data-tw-motif="none"');
  expect(defaultHtml).toContain('data-tw-motion="none"');

  const themed = {
    ...wedding,
    theme: {
      hero: 'editorial-arch',
      header: 'editorial-left',
      cards: 'framed',
      nav: 'floating-pill',
      motif: 'batik-border',
      motion: 'editorial',
    },
  } as unknown as Wedding;

  const themedHtml = renderToStaticMarkup(
    <InvitationLayoutShell
      stylesheet="/api/designs/v1/style.css"
      wedding={themed}>
      {null}
    </InvitationLayoutShell>,
  );
  expect(themedHtml).toContain('data-tw-hero="editorial-arch"');
  expect(themedHtml).toContain('data-tw-header="editorial-left"');
  expect(themedHtml).toContain('data-tw-cards="framed"');
  expect(themedHtml).toContain('data-tw-nav="floating-pill"');
  expect(themedHtml).toContain('data-tw-motif="batik-border"');
  expect(themedHtml).toContain('data-tw-motion="editorial"');
});
