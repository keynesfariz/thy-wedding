import { Fragment, type ReactNode } from 'react';
import type {
  WeddingInvitationViewModel as Wedding,
  InvitationView as Context,
  Wish,
} from '@/lib/invitation/model';
import { copy } from './copy';
import { orderedSections } from './sections';
import { guestName, photo, couple, Logo, weddingDate } from './chrome';
import { MotionReveal } from './motion';
import { GalleryPhoto } from './overlays';
import { resolveCountdownStarts } from '@/lib/events/countdown';
import { Countdown } from './countdown';
import { WishesSection } from './wishes';

type SectionKey = ReturnType<typeof orderedSections>[number];

function Heading({ wedding, name }: { wedding: Wedding; name: SectionKey }) {
  const feature = wedding.features[name]!;
  return (
    <div className="tw-section-header">
      <h2 className="tw-section-title">
        {feature.display_title || copy[wedding.locale][name]}
      </h2>
      {feature.subtitle && (
        <p className="tw-section-subtitle">{feature.subtitle}</p>
      )}
      <div className="tw-section-rule" aria-hidden />
    </div>
  );
}

function videoForPlacement(
  embed: Wedding['video_embed'],
  placement: 'hero' | 'section',
) {
  if (!embed?.url) return null;
  return embed.placement === placement || embed.placement === 'both'
    ? embed
    : null;
}

function Video({
  embed,
  locale,
  staticPreview = false,
}: {
  embed: NonNullable<Wedding['video_embed']>;
  locale: Wedding['locale'];
  staticPreview?: boolean;
}) {
  const title = copy[locale].video_embed;
  if (staticPreview) {
    const providerLabel = embed.provider === 'vimeo' ? 'Vimeo' : 'YouTube';
    return (
      <div
        className="tw-video-frame tw-video-preview"
        role="img"
        aria-label={`${providerLabel} — ${title}`}>
        <span className="tw-video-preview-badge" aria-hidden>
          ▶
        </span>
        <strong className="tw-video-preview-provider">{providerLabel}</strong>
        <span className="tw-video-preview-hint">
          {copy[locale].videoPreview}
        </span>
      </div>
    );
  }
  return (
    <iframe
      className="tw-video-frame"
      loading="lazy"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      title={title}
      src={embed.url}
    />
  );
}

function Hero({
  wedding,
  guest,
  guestNameNode,
  staticVideoPreview = false,
}: Context & {
  guestNameNode?: ReactNode;
  staticVideoPreview?: boolean;
}) {
  const src = photo(wedding, wedding.hero_media_id);
  const text = copy[wedding.locale];
  const hero = wedding.features.hero;
  if (!hero) return null;
  const heroVideo = videoForPlacement(wedding.video_embed, 'hero');
  return (
    <section id="tw-hero" className="tw-section tw-hero">
      <div className="tw-hero-stage">
        <div className="tw-container">
          <div className="tw-hero-grid">
            <HeroTitle wedding={wedding} hero={hero} />
            {heroVideo ? (
              <div className="tw-hero-media tw-hero-media-video">
                <div className="tw-hero-frame">
                  <Video
                    embed={heroVideo}
                    locale={wedding.locale}
                    staticPreview={staticVideoPreview}
                  />
                </div>
              </div>
            ) : (
              src && (
                <div className="tw-hero-media">
                  <div className="tw-hero-frame">
                    <picture>
                      <img
                        className="tw-hero-img"
                        src={src}
                        alt={couple(wedding)}
                        fetchPriority="high"
                        decoding="async"
                      />
                    </picture>
                    <div className="tw-hero-scrim" aria-hidden />
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      </div>
      <div className="tw-greeting-band">
        <div className="tw-container">
          <div className="tw-guest-greeting" data-slot="guest-greeting">
            <div className="tw-guest-name-plate">
              <span className="tw-guest-name-label">{text.dear}</span>
              <strong className="tw-guest-name-value">
                {guestNameNode ?? guestName(wedding, guest)}
              </strong>
            </div>
            <p className="tw-guest-copy">{text.welcome}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function portraits(wedding: Wedding, group: 'couple_intro' | 'entourage') {
  const people: Array<
    Wedding['entourage'][number] &
      Pick<Wedding['partners'][number], 'parent_attribution' | 'social_handle'>
  > =
    group === 'couple_intro'
      ? wedding.partners.map((p, index) => ({
          ...p,
          id: `${index}-${p.full_name}`,
          role: p.role_label,
          name: p.full_name,
        }))
      : wedding.entourage;
  if (!people.length) return null;
  return (
    <div className="tw-portraits">
      {people.map((person) => {
        const src = photo(wedding, person.photo_media_id);

        return (
          <article key={person.id}>
            {src && (
              <picture>
                <img loading="lazy" decoding="async" src={src} alt="" />
              </picture>
            )}
            <span>{person.role}</span>
            <h3>{person.name}</h3>
            {'parent_attribution' in person && (
              <>
                <p>{person.parent_attribution}</p>
                <p>{person.social_handle}</p>
              </>
            )}
          </article>
        );
      })}
    </div>
  );
}

function story(wedding: Wedding) {
  if (!wedding.love_story_items.length) return null;
  return (
    <ol className="tw-story-timeline">
      {wedding.love_story_items.map((item) => {
        const src = wedding.media[item.photo_media_id ?? ''];
        return (
          <li key={item.id} className="tw-story-item">
            {src && (
              <div className="tw-story-photo-wrap">
                <picture>
                  <img
                    src={src}
                    alt=""
                    className="tw-story-img"
                    loading="lazy"
                    decoding="async"
                  />
                </picture>
              </div>
            )}
            <div className="tw-story-pin" aria-hidden />
            <div className="tw-story-card">
              <div className="tw-story-meta">
                <span className="tw-story-year">{item.date_label}</span>
              </div>
              <h3 className="tw-story-heading">{item.title}</h3>
              <p className="tw-story-text">{item.story}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function gallery(wedding: Wedding) {
  const photos = wedding.gallery_items.filter(
    (item) => wedding.media[item.media_id],
  );
  if (!photos.length) return null;
  return (
    <div className="tw-gallery-grid">
      {photos.map((item, index) => (
        <GalleryPhoto
          key={item.id}
          locale={wedding.locale}
          number={index + 1}
          src={wedding.media[item.media_id]}
          caption={item.caption}
        />
      ))}
    </div>
  );
}

export function HomeCountdown({ wedding }: { wedding: Wedding }) {
  const starts = resolveCountdownStarts(
    wedding.occasions,
    wedding.primary_countdown_occasion_id,
  );
  return (
    <Countdown locale={wedding.locale} starts={starts}>
      <Heading wedding={wedding} name="countdown" />
    </Countdown>
  );
}

export function Home({
  wedding,
  guest,
  wishes,
  wishesNextCursor = null,
  featuredOccasion,
  countdownSection,
  guestNameNode,
  wishesSection,
  staticVideoPreview = false,
}: Context & {
  wishes: Wish[];
  wishesNextCursor?: string | null;
  featuredOccasion?: ReactNode;
  countdownSection?: ReactNode;
  guestNameNode?: ReactNode;
  wishesSection?: ReactNode;
  staticVideoPreview?: boolean;
}) {
  const classes = {
    couple: 'tw-section tw-couple',
    entourage: 'tw-section tw-entourage',
    occasions: 'tw-section tw-occasions',
    story: 'tw-section tw-story',
    gallery: 'tw-section tw-gallery',
    video: 'tw-section tw-video',
    wishes: 'tw-section tw-wishes',
  };
  function section(
    name: SectionKey,
    id: keyof typeof classes,
    children: ReactNode,
  ) {
    if (!children) return null;
    return (
      <section id={'tw-' + id} className={classes[id]}>
        <MotionReveal className="tw-container">
          <Heading wedding={wedding} name={name} />
          {children}
        </MotionReveal>
      </section>
    );
  }
  const sections = {
    couple_intro: () =>
      section('couple_intro', 'couple', portraits(wedding, 'couple_intro')),
    entourage: () =>
      section('entourage', 'entourage', portraits(wedding, 'entourage')),
    countdown: () => countdownSection ?? <HomeCountdown wedding={wedding} />,
    occasions: () => section('occasions', 'occasions', featuredOccasion),
    love_story: () => section('love_story', 'story', story(wedding)),
    photo_gallery: () => section('photo_gallery', 'gallery', gallery(wedding)),
    video_embed: () => {
      const embed = videoForPlacement(wedding.video_embed, 'section');
      return section(
        'video_embed',
        'video',
        embed && (
          <Video
            embed={embed}
            locale={wedding.locale}
            staticPreview={staticVideoPreview}
          />
        ),
      );
    },
    wishes: () =>
      section(
        'wishes',
        'wishes',
        wishesSection ?? (
          <WishesSection
            slug={wedding.slug}
            locale={wedding.locale}
            wishesTokenOnly={Boolean(wedding.wishes_token_only)}
            guest={guest}
            initialWishes={wishes}
            initialNextCursor={wishesNextCursor}
          />
        ),
      ),
  };
  return (
    <>
      <Hero
        wedding={wedding}
        guest={guest}
        guestNameNode={guestNameNode}
        staticVideoPreview={staticVideoPreview}
      />
      {wedding.quote && (
        <MotionReveal className="tw-container">
          <figure id="tw-quote" className="tw-story-quote">
            <blockquote className="tw-story-quote-text">
              {wedding.quote.text}
            </blockquote>
            <figcaption className="tw-story-quote-ref">
              {wedding.quote.attribution}
            </figcaption>
          </figure>
        </MotionReveal>
      )}
      {orderedSections(wedding.features).map((key) => (
        <Fragment key={key}>{sections[key]()}</Fragment>
      ))}
    </>
  );
}
function HeroTitle({
  wedding,
  hero,
}: {
  wedding: Wedding;
  hero: NonNullable<Wedding['features'][string]>;
}) {
  return (
    <div className="tw-hero-content">
      <Logo wedding={wedding} slot="hero" />
      <h1 className="tw-couple-names">
        {hero.display_title ||
          wedding.partners.map((partner, index) => (
            <Fragment key={`${index}-${partner.full_name}`}>
              {index > 0 && <span className="tw-ampersand">&amp;</span>}
              <span className="tw-partner-name">{partner.nickname}</span>
            </Fragment>
          ))}
      </h1>
      <div className="tw-wedding-meta">
        <span className="tw-wedding-date">{weddingDate(wedding)}</span>
      </div>
      {hero.subtitle && <p className="tw-hero-quote">{hero.subtitle}</p>}
    </div>
  );
}
