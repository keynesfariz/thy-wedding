'use client';
import { Button } from '@ui-sdk/react/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from '@ui-sdk/react/dialog';
import Link from 'next/link';
import { useHydrated } from '@/lib/use-hydrated';
import { useSearchParams, useSelectedLayoutSegment } from 'next/navigation';
import {
  Suspense,
  ViewTransition,
  startTransition,
  type ReactNode,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  useId,
} from 'react';
import { sanitizeToName } from '@/lib/guests/links';
import type { Page, WeddingInvitationViewModel } from '@/lib/invitation/model';
import { copy } from './copy';
import { navTransitionTypes, useMotionPreset } from './motion';

type Locale = WeddingInvitationViewModel['locale'];
function useTransientOpen() {
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => () => setOpen(false), []);
  return [open, setOpen] as const;
}

export function Navigation({
  locale,
  links,
  routeKey,
  children,
}: {
  locale: Locale;
  links: { page: Page; active: boolean; label: string; href: string }[];
  routeKey?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useTransientOpen();
  const [prevRouteKey, setPrevRouteKey] = useState(routeKey);
  if (routeKey !== prevRouteKey) {
    setPrevRouteKey(routeKey);
    if (open) setOpen(false);
  }
  const close = () => setOpen(false);
  const id = useId();
  const text = copy[locale];
  const motion = useMotionPreset();
  const activePage = links.find((link) => link.active)?.page;
  return (
    <header
      id="tw-nav"
      className="tw-nav"
      onKeyDown={(event) => {
        if (event.key === 'Escape') close();
      }}>
      <div className="tw-container tw-nav-inner">
        <Link
          href={links[0].href}
          transitionTypes={navTransitionTypes(
            activePage,
            links[0].page,
            motion,
          )}
          className="tw-nav-brand"
          onNavigate={close}>
          {children}
        </Link>
        <nav className="tw-nav-landmark" aria-label={text.pages}>
          <Button
            className="tw-nav-toggle"
            aria-controls={id}
            aria-expanded={open}
            onClick={() => setOpen(!open)}>
            {open ? text.close : text.menu}
          </Button>
          <ul className="tw-nav-list" id={id} data-open={open}>
            {links.map((link) => (
              <li className="tw-nav-item" key={link.page}>
                <Link
                  href={link.href}
                  transitionTypes={navTransitionTypes(
                    activePage,
                    link.page,
                    motion,
                  )}
                  aria-current={link.active ? 'page' : undefined}
                  onNavigate={close}
                  className={
                    link.page === 'rsvp'
                      ? 'tw-nav-link tw-nav-link--cta'
                      : 'tw-nav-link'
                  }>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}

type NavItem = { page: Page; label: string; href: string };

function guestQuery(searchParams: URLSearchParams) {
  const invite = searchParams.get('invite');
  const to = searchParams.get('to');
  if (invite === null && to === null) return '';
  const params = new URLSearchParams();
  if (invite !== null) params.set('invite', invite);
  const name = to !== null ? sanitizeToName(to) : '';
  if (name) params.set('to', name);
  return params.size ? '?' + params : '';
}

function LiveNavigationInner({
  locale,
  items,
  children,
}: {
  locale: Locale;
  items: NavItem[];
  children: ReactNode;
}) {
  const segment = useSelectedLayoutSegment();
  const searchParams = useSearchParams();
  const activePage: Page =
    segment === 'events' ||
    segment === 'rsvp' ||
    segment === 'gifts' ||
    segment === 'faq'
      ? segment
      : 'home';
  const query = guestQuery(searchParams);
  const links = items.map((item) => ({
    ...item,
    active: item.page === activePage,
    href: item.href + query,
  }));
  return (
    <Navigation locale={locale} links={links} routeKey={activePage}>
      {children}
    </Navigation>
  );
}

export function LiveNavigation({
  locale,
  items,
  children,
}: {
  locale: Locale;
  items: NavItem[];
  children: ReactNode;
}) {
  const fallbackLinks = items.map((item) => ({
    ...item,
    active: false,
  }));
  return (
    <Suspense
      fallback={
        <Navigation locale={locale} links={fallbackLinks}>
          {children}
        </Navigation>
      }>
      <LiveNavigationInner locale={locale} items={items}>
        {children}
      </LiveNavigationInner>
    </Suspense>
  );
}
function subscribe() {
  return () => {};
}
function dismissed(key: string) {
  try {
    return sessionStorage.getItem(key) === 'yes';
  } catch {
    return false;
  }
}
export function Cover({
  weddingId,
  children,
  title,
}: {
  weddingId: string;
  children: ReactNode;
  title: string;
}) {
  const key = 'tw-cover:' + weddingId;
  const [closed, setClosed] = useState(false);
  const seen = useSyncExternalStore(
    subscribe,
    () => dismissed(key),
    () => false,
  );
  function dismiss() {
    setClosed(true);
    try {
      sessionStorage.setItem(key, 'yes');
    } catch {
      /* Dismissal still works with storage blocked. */
    }
  }
  if (seen || closed) return null;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) dismiss();
      }}>
      <DialogContent id="tw-cover" className="tw-cover">
        <DialogTitle className="tw-visually-hidden">{title}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function OpenInvitation({ locale }: { locale: Locale }) {
  const hydrated = useHydrated();
  return (
    <DialogClose disabled={!hydrated} className="tw-btn-primary tw-cover-cta">
      {copy[locale].open}
    </DialogClose>
  );
}

export function GalleryPhoto({
  locale,
  src,
  caption,
  number,
}: {
  locale: Locale;
  src: string;
  caption?: string | null;
  number: number;
}) {
  const [open, setOpen] = useTransientOpen();
  const motion = useMotionPreset();
  const text = copy[locale];
  const title = caption || text.photo + ' ' + number;
  const photoName = motion !== 'none' ? `tw-photo-${number}` : undefined;
  const thumb = (
    <picture>
      <img
        className="tw-gallery-img"
        src={src}
        alt=""
        decoding="async"
        loading="lazy"
      />
    </picture>
  );
  const full = (
    <picture>
      <img src={src} alt={title} decoding="async" />
    </picture>
  );
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => startTransition(() => setOpen(next))}>
      <DialogTrigger className="tw-gallery-card" aria-label={title}>
        {photoName && !open ? (
          <ViewTransition name={photoName} share="tw-morph" default="none">
            {thumb}
          </ViewTransition>
        ) : (
          thumb
        )}
        <span className="tw-gallery-scrim" aria-hidden />
        {caption && <span className="tw-gallery-caption">{caption}</span>}
      </DialogTrigger>
      <DialogContent className="tw-lightbox">
        <DialogClose className="tw-lightbox-close">{text.close}</DialogClose>
        {photoName && open ? (
          <ViewTransition name={photoName} share="tw-morph" default="none">
            {full}
          </ViewTransition>
        ) : (
          full
        )}
        <DialogTitle>{title}</DialogTitle>
      </DialogContent>
    </Dialog>
  );
}

export { useHydrated };
