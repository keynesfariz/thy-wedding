import { PreviewStyle } from './preview-style';
import { ViewTransition, type CSSProperties, type ReactNode } from 'react';
import type {
  WeddingInvitationViewModel as Wedding,
  InvitationView as Context,
  Page,
} from '@/lib/invitation/model';
import { visiblePages, pageFeature } from '@/lib/invitation/pages';
import { copy } from './copy';
import { fontStylesheet } from './fonts';
import { guestName, photo, couple, Logo, weddingDate } from './chrome';
import { InvitationMotionProvider } from './motion';
import { Navigation, LiveNavigation, Cover, OpenInvitation } from './overlays';
import {
  resolveThemeConfig,
  themeDataAttributes,
} from '@/lib/designs/theme-config';
import './base.css';
import './variants.css';

function Opening({
  wedding,
  guest,
  guestNameNode,
}: Context & { guestNameNode?: ReactNode }) {
  if (!wedding.opening_cover_enabled) return null;
  const text = copy[wedding.locale];
  const src = photo(wedding, wedding.hero_media_id);
  return (
    <Cover weddingId={wedding.id} title={couple(wedding)}>
      {src && (
        <picture>
          <img
            className="tw-cover-bg"
            src={src}
            alt=""
            decoding="async"
            fetchPriority="high"
          />
        </picture>
      )}
      <div className="tw-cover-scrim" aria-hidden />
      <div className="tw-cover-inner">
        <Logo wedding={wedding} slot="cover" />
        <p className="tw-cover-eyebrow">{text.celebration}</p>
        <p className="tw-cover-names">{couple(wedding)}</p>
        <p className="tw-cover-meta">{weddingDate(wedding)}</p>
        <div className="tw-cover-guest">
          <span className="tw-cover-guest-label">{text.dear}</span>
          <strong className="tw-cover-guest-name">
            {guestNameNode ?? guestName(wedding, guest)}
          </strong>
        </div>
        <OpenInvitation locale={wedding.locale} />
      </div>
    </Cover>
  );
}

function PageHero({
  wedding,
  page,
}: {
  wedding: Wedding;
  page: Exclude<Page, 'home'>;
}) {
  const feature = wedding.features[pageFeature[page]];
  const text = copy[wedding.locale];
  const src = bannerPhoto(wedding, page);
  if (!feature) return null;
  const inner = (
    <div className="tw-page-hero-grid">
      <div className="tw-page-hero-copy">
        <span className="tw-page-hero-eyebrow">{couple(wedding)}</span>
        <h1 className="tw-section-title tw-page-hero-title">
          {feature.display_title || text[page]}
        </h1>
        <div className="tw-section-rule tw-page-hero-rule" aria-hidden />
        <p className="tw-page-hero-desc">
          {feature.subtitle || text[`${page}Intro`]}
        </p>
      </div>
      {src && (
        <figure className="tw-page-hero-media">
          <div className="tw-page-hero-frame">
            <picture>
              <img
                src={src}
                alt=""
                className="tw-page-hero-img"
                decoding="async"
                fetchPriority="high"
              />
            </picture>
          </div>
        </figure>
      )}
    </div>
  );
  if (page === 'rsvp')
    return (
      <div className="tw-rsvp-hero-col">
        <header className="tw-page-hero tw-page-hero--embedded">{inner}</header>
      </div>
    );
  return (
    <header className="tw-section tw-page-hero">
      <div className="tw-container">{inner}</div>
    </header>
  );
}

function Body({
  page,
  wedding,
  children,
}: {
  page: Page;
  wedding: Wedding;
  children: ReactNode;
}) {
  if (page === 'home') return children;
  const hero = <PageHero wedding={wedding} page={page} />;
  if (page === 'rsvp')
    return (
      <section id="tw-rsvp" className="tw-section tw-rsvp">
        <div className="tw-container">
          <div className="tw-rsvp-split">
            {hero}
            {children}
          </div>
        </div>
      </section>
    );
  return (
    <>
      {hero}
      {children}
    </>
  );
}

function bannerPhoto(wedding: Wedding, page: Page) {
  const feature = wedding.features[pageFeature[page]];
  if (!feature?.show_banner) return;
  return (
    photo(wedding, feature.banner_media_id) ||
    photo(wedding, wedding.hero_media_id)
  );
}
function mediaStyle(entries: [string, string][]) {
  return {
    style: Object.fromEntries(entries) as CSSProperties,
    css:
      '.tw-invitation-root{' +
      entries.map((pair) => pair.join(':')).join(';') +
      '}',
  };
}
function cssUrlEntries(urls: Record<string, string | undefined>) {
  return Object.entries(urls).flatMap(([key, src]): [string, string][] => {
    if (!src) return [];
    const url = src.replace(/["\\<>\r\n\f]/g, encodeURIComponent);
    return [[key, 'url("' + url + '")']];
  });
}
function mediaProperties(wedding: Wedding, duration?: number, page?: Page) {
  const entries = cssUrlEntries({
    '--tw-logo-url': photo(wedding, wedding.logo_media_id),
    '--tw-hero-photo': photo(wedding, wedding.hero_media_id),
    ...(page ? { '--tw-banner-photo': bannerPhoto(wedding, page) } : {}),
  });
  if (duration) entries.push(['--tw-motion-duration', duration + 'ms']);
  return mediaStyle(entries);
}
function Footer({ wedding }: { wedding: Wedding }) {
  const feature = wedding.features.footer;
  if (!feature) return null;
  return (
    <footer className="tw-footer" id="tw-footer">
      <div className="tw-container tw-footer-inner">
        <Logo wedding={wedding} slot="footer" />
        <strong className="tw-footer-names">
          {feature.display_title || couple(wedding)}
        </strong>
        <p className="tw-footer-sub">
          {feature.subtitle || copy[wedding.locale].thanks}
        </p>
        <span className="tw-footer-date">{weddingDate(wedding)}</span>
      </div>
    </footer>
  );
}

export function InvitationLayoutShell({
  wedding,
  stylesheet,
  children,
}: {
  wedding: Wedding;
  stylesheet: string;
  children: ReactNode;
}) {
  const text = copy[wedding.locale];
  const theme = resolveThemeConfig(wedding.theme);
  const media = mediaProperties(wedding, theme.motionDuration);
  const base = '/wedding/' + encodeURIComponent(wedding.slug);
  const items = visiblePages(wedding).map((target) => ({
    page: target,
    label: wedding.features[pageFeature[target]]?.nav_label || text[target],
    href: base + (target === 'home' ? '' : '/' + target),
  }));
  return (
    <>
      {stylesheet && <Styles stylesheet={stylesheet} wedding={wedding} />}
      <div
        className="tw-invitation-root"
        lang={wedding.locale}
        {...themeDataAttributes(theme)}
        style={media.style}>
        <InvitationMotionProvider
          duration={theme.motionDuration}
          preset={theme.motion}>
          <div className="tw-portal-root" />
          <LiveNavigation locale={wedding.locale} items={items}>
            <Logo wedding={wedding} slot="nav" />
            <span className="tw-nav-brand-text">{couple(wedding)}</span>
          </LiveNavigation>
          <main className="tw-page-main">{children}</main>
          <Footer wedding={wedding} />
        </InvitationMotionProvider>
      </div>
    </>
  );
}

const PAGE_TRANSITION = {
  'nav-forward': 'tw-nav-forward',
  'nav-back': 'tw-nav-back',
  default: 'none',
} as const;

export function InvalidInviteNotice({ locale }: { locale: Wedding['locale'] }) {
  return <p className="tw-invite-notice">{copy[locale].invalid}</p>;
}

export function InvitationPageBody({
  wedding,
  guest,
  page,
  notice,
  guestNameNode,
  children,
}: Context & {
  page: Page;
  notice?: ReactNode;
  guestNameNode?: ReactNode;
  children: ReactNode;
}) {
  const text = copy[wedding.locale];
  const motion = resolveThemeConfig(wedding.theme).motion;
  const banner = cssUrlEntries({
    '--tw-banner-photo': bannerPhoto(wedding, page),
  });
  const bannerStyle = banner.length
    ? (Object.fromEntries(banner) as CSSProperties)
    : undefined;
  const noticeNode =
    notice !== undefined
      ? notice
      : page !== 'rsvp' &&
        guest?.invalid && <p className="tw-invite-notice">{text.invalid}</p>;
  const content = (
    <div style={bannerStyle}>
      {page === 'home' && (
        <div className="tw-portal-root">
          <Opening
            wedding={wedding}
            guest={guest}
            guestNameNode={guestNameNode}
          />
        </div>
      )}
      {noticeNode}
      <Body wedding={wedding} page={page}>
        {children}
      </Body>
    </div>
  );
  if (motion === 'none') return content;
  return (
    <ViewTransition
      enter={PAGE_TRANSITION}
      exit={PAGE_TRANSITION}
      default="none">
      {content}
    </ViewTransition>
  );
}

export function InvitationShell({
  wedding,
  guest,
  page,
  stylesheet,
  children,
  previewLink,
  nonce,
}: Context & {
  nonce?: string;
  page: Page;
  previewLink?: (page: Page) => string;
  stylesheet: string;
  children: ReactNode;
}) {
  const text = copy[wedding.locale];
  const theme = resolveThemeConfig(wedding.theme);
  const media = mediaProperties(wedding, theme.motionDuration, page);
  return (
    <>
      {stylesheet && <Styles stylesheet={stylesheet} wedding={wedding} />}
      <div
        className="tw-invitation-root"
        lang={wedding.locale}
        {...themeDataAttributes(theme)}
        style={nonce ? undefined : media.style}>
        <InvitationMotionProvider
          duration={theme.motionDuration}
          preset={theme.motion}
          standalone={Boolean(nonce && stylesheet)}
          inert={Boolean(nonce) && !stylesheet}>
          {nonce && (
            <PreviewStyle
              nonce={nonce}
              standalone={!!stylesheet}
              css={media.css}
            />
          )}
          <div className="tw-portal-root">
            {page === 'home' && <Opening wedding={wedding} guest={guest} />}
          </div>
          <PageNavigation
            wedding={wedding}
            guest={guest}
            page={page}
            previewLink={previewLink}
          />
          <main className="tw-page-main">
            {page !== 'rsvp' && guest?.invalid && (
              <p className="tw-invite-notice">{text.invalid}</p>
            )}
            <Body wedding={wedding} page={page}>
              {children}
            </Body>
          </main>
          <Footer wedding={wedding} />
        </InvitationMotionProvider>
      </div>
    </>
  );
}
function PageNavigation({
  wedding,
  guest,
  page,
  previewLink,
}: Context & { page: Page; previewLink?: (page: Page) => string }) {
  const text = copy[wedding.locale];
  const query = guest?.query ?? '';
  const base = '/wedding/' + encodeURIComponent(wedding.slug);
  const pages = previewLink
    ? (Object.keys(pageFeature) as Page[])
    : visiblePages(wedding);
  const links = pages.map((target) => ({
    page: target,
    active: target === page,
    label: wedding.features[pageFeature[target]]?.nav_label || text[target],
    href:
      previewLink?.(target) ??
      base + (target === 'home' ? '' : '/' + target) + query,
  }));
  return (
    <Navigation locale={wedding.locale} links={links}>
      <Logo wedding={wedding} slot="nav" />
      <span className="tw-nav-brand-text">{couple(wedding)}</span>
    </Navigation>
  );
}
function Styles({
  wedding,
  stylesheet,
}: {
  wedding: Wedding;
  stylesheet: string;
}) {
  const fonts = fontStylesheet(wedding.fonts);
  return (
    <>
      <link rel="stylesheet" href={stylesheet} precedence="invitation" />
      {fonts && <link rel="stylesheet" href={fonts} precedence="fonts" />}
    </>
  );
}
