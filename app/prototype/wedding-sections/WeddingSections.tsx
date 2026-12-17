"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  ArrowRight,
  BedDouble,
  Building2,
  Bus,
  Calendar,
  Car,
  Check,
  ChevronDown,
  Clock,
  Coffee,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Gift,
  Heart,
  HelpCircle,
  Info,
  Landmark,
  ListOrdered,
  Mail,
  MapPin,
  Menu,
  Package,
  Plane,
  QrCode,
  Send,
  Shirt,
  TrainFront,
  UtensilsCrossed,
  X,
  Home,
} from "lucide-react";
import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@ui-sdk/react/accordion";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { VenueMap } from "./VenueMap";
import {
  FAQ_ITEMS,
  FEATURE_LABELS,
  GALLERY_PHOTOS,
  MAIN_HERO_PHOTO,
  MEAL_OPTIONS,
  OCCASIONS,
  STORY_MILESTONES,
  SUBPAGE_BANNERS,
  WEDDING_DEFAULT_DRESS_CODE,
  WISHLIST_ITEMS,
  type LogoMode,
  type TravelBlock,
  type WeddingPageKey,
  type WishlistCategory,
} from "./wedding-data";

export interface WeddingSectionsProps {
  activePage: WeddingPageKey;
  onNavigatePage: (page: WeddingPageKey) => void;
  logoMode: LogoMode;
  hasValidToken: boolean;
  coverOpen: boolean;
  onDismissCover: () => void;
  inviteToken?: string;
}

const TRAVEL_ICON: Record<TravelBlock["category"], typeof Car> = {
  Parking: Car,
  Shuttle: Bus,
  "Public Transit": TrainFront,
  "Airport & Flight": Plane,
  "Nearby Stay": Building2,
};

const WISHLIST_CATEGORY_ICON: Record<WishlistCategory, typeof UtensilsCrossed> =
  {
    "Kitchen & Dining": UtensilsCrossed,
    "Coffee & Tea": Coffee,
    "Bedroom & Living": BedDouble,
    "Home Essentials": Home,
  };

function WeddingLogoSlot({
  slot,
  mode,
}: {
  slot: "cover" | "nav" | "hero" | "footer";
  mode: LogoMode;
}) {
  const slotClass = `tw-logo tw-logo--${slot}`;
  if (mode === "monochrome") {
    return (
      <div className={slotClass} data-logo-render="mask">
        <span
          className="tw-logo-mask"
          role="img"
          aria-label="Moudy & Trevin wedding logo"
        />
      </div>
    );
  }
  if (mode === "original") {
    return (
      <div className={slotClass} data-logo-render="img">
        <img
          src="/prototype/wedding-logo-color.svg"
          alt="Moudy & Trevin wedding logo"
          className="tw-logo-img"
        />
      </div>
    );
  }
  return (
    <div className={slotClass} data-logo-render="fallback">
      <div
        className={`tw-monogram ${slot === "footer" || slot === "nav" ? "tw-monogram-sm" : ""}`}
        aria-hidden="true"
      >
        <span className="tw-monogram-inner">M&amp;T</span>
      </div>
    </div>
  );
}

function SubpageEditorialHero({
  pageKey,
  eyebrow,
  title,
  description,
  embedded = false,
}: {
  pageKey: Exclude<WeddingPageKey, "home">;
  eyebrow: string;
  title: string;
  description: string;
  embedded?: boolean;
}) {
  const banner = SUBPAGE_BANNERS[pageKey];
  const inner = (
    <div className="tw-page-hero-grid">
      <div className="tw-page-hero-copy">
        <span className="tw-page-hero-eyebrow">{eyebrow}</span>
        <h1 className="tw-section-title tw-page-hero-title">{title}</h1>
        <div
          className="tw-section-rule tw-page-hero-rule"
          aria-hidden="true"
        />
        <p className="tw-page-hero-desc">{description}</p>
      </div>
      <figure className="tw-page-hero-media">
        <div className="tw-page-hero-frame">
          <img
            src={banner.src}
            alt={banner.alt}
            className="tw-page-hero-img"
          />
          {banner.caption && (
            <figcaption className="tw-page-hero-caption">
              {banner.caption}
            </figcaption>
          )}
        </div>
      </figure>
    </div>
  );

  if (embedded) {
    return (
      <div
        className="tw-page-hero tw-page-hero--embedded"
        data-hero-layout="column"
      >
        {inner}
      </div>
    );
  }

  return (
    <section className="tw-section tw-page-hero" data-hero-layout="section">
      <div className="tw-container">{inner}</div>
    </section>
  );
}

export function WeddingSections({
  activePage,
  onNavigatePage,
  logoMode,
  hasValidToken,
  coverOpen,
  onDismissCover,
  inviteToken = "aB3k9Lm2Qp7Z",
}: WeddingSectionsProps) {
  const [portalContainer, setPortalContainer] = useState<HTMLDivElement | null>(
    null
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Filter Occasions according to RSVP token visibility (public + personally invited only)
  const visibleOccasions = useMemo(
    () =>
      OCCASIONS.filter(
        (occ) => occ.visibility === "public" || hasValidToken
      ),
    [hasValidToken]
  );

  const featuredHomeOccasion = visibleOccasions[0] ?? OCCASIONS[0];

  // Countdown tick
  const [timeLeft, setTimeLeft] = useState({
    days: 304,
    hours: 14,
    minutes: 32,
    seconds: 48,
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
        if (prev.minutes > 0)
          return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
        if (prev.hours > 0)
          return { ...prev, hours: prev.hours - 1, minutes: 59, seconds: 59 };
        return prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Copy feedback
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Multi-occasion RSVP state
  const [guestName, setGuestName] = useState("Jonathan Arisandi");
  const [occasionRsvp, setOccasionRsvp] = useState<
    Record<string, { attending: "yes" | "no"; pax: number }>
  >({
    sangjit: { attending: "yes", pax: 2 },
    matrimony: { attending: "yes", pax: 2 },
    reception: { attending: "yes", pax: 2 },
  });
  const [mealPref, setMealPref] = useState("standard");
  const [rsvpSubmitted, setRsvpSubmitted] = useState(false);

  // Gifts Wishlist filter & progressive disclosure
  const [wishlistCategory, setWishlistCategory] = useState<
    "all" | WishlistCategory
  >("all");
  const [showAllWishlist, setShowAllWishlist] = useState(false);
  const [qrisSaved, setQrisSaved] = useState(false);

  const wishlistCategories = useMemo(() => {
    const counts = new Map<WishlistCategory, number>();
    for (const item of WISHLIST_ITEMS) {
      counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, []);

  const filteredWishlist = useMemo(() => {
    if (wishlistCategory === "all") return WISHLIST_ITEMS;
    return WISHLIST_ITEMS.filter((item) => item.category === wishlistCategory);
  }, [wishlistCategory]);

  const INITIAL_WISHLIST_LIMIT = 6;
  const displayedWishlist =
    wishlistCategory === "all" && !showAllWishlist
      ? filteredWishlist.slice(0, INITIAL_WISHLIST_LIMIT)
      : filteredWishlist;

  // Wishes state
  const [wishes, setWishes] = useState([
    {
      id: "w1",
      name: "Clarissa Angela",
      attendance: "Attending",
      message:
        "Watching the two of you grow together has been the greatest gift. Praying for a home filled with warmth, laughter, and endless grace!",
      time: "2 hours ago",
    },
    {
      id: "w2",
      name: "Kenneth Pratama",
      attendance: "Attending",
      message:
        "Selamat menempuh hidup baru, Moudy & Trevin! So honored to stand beside you on this sacred day.",
      time: "Yesterday",
    },
    {
      id: "w3",
      name: "Nadia & Dimas",
      attendance: "Attending",
      message:
        "Wishing you a lifetime of quiet Sunday mornings, shared dreams, and unwavering love.",
      time: "3 days ago",
    },
  ]);
  const [wishName, setWishName] = useState("");
  const [wishMessage, setWishMessage] = useState("");

  const handleWishSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wishName.trim() || !wishMessage.trim()) return;
    setWishes((prev) => [
      {
        id: `w-${Date.now()}`,
        name: wishName.trim(),
        attendance: "Guest",
        message: wishMessage.trim(),
        time: "Just now",
      },
      ...prev,
    ]);
    setWishName("");
    setWishMessage("");
  };

  // Group visible FAQ items by category
  const faqGroups = useMemo(() => {
    const visibleFaqs = FAQ_ITEMS.filter(
      (item) => !item.occasionId || hasValidToken
    );
    const groups: { category: string; items: typeof FAQ_ITEMS }[] = [];
    for (const item of visibleFaqs) {
      let existing = groups.find((g) => g.category === item.category);
      if (!existing) {
        existing = { category: item.category, items: [] };
        groups.push(existing);
      }
      existing.items.push(item);
    }
    return groups;
  }, [hasValidToken]);

  const querySuffix = hasValidToken ? `?invite=${inviteToken}` : "";
  const navItems: { key: WeddingPageKey; label: string; href: string }[] = [
    {
      key: "home",
      label: FEATURE_LABELS.nav.home,
      href: `/the-wedding-of/moudy-trevin${querySuffix}`,
    },
    {
      key: "events",
      label: FEATURE_LABELS.nav.events,
      href: `/the-wedding-of/moudy-trevin/events${querySuffix}`,
    },
    {
      key: "rsvp",
      label: FEATURE_LABELS.nav.rsvp,
      href: `/the-wedding-of/moudy-trevin/rsvp${querySuffix}`,
    },
    {
      key: "gifts",
      label: FEATURE_LABELS.nav.gifts,
      href: `/the-wedding-of/moudy-trevin/gifts${querySuffix}`,
    },
    {
      key: "faq",
      label: FEATURE_LABELS.nav.faq,
      href: `/the-wedding-of/moudy-trevin/faq${querySuffix}`,
    },
  ];

  const handleNavClick = (e: React.MouseEvent, target: WeddingPageKey) => {
    e.preventDefault();
    setMobileNavOpen(false);
    onNavigatePage(target);
  };

  const rootStyle = {
    "--tw-logo-url": 'url("/prototype/wedding-logo-mono.svg")',
    "--tw-hero-photo": `url("${MAIN_HERO_PHOTO}")`,
  } as CSSProperties;

  const eventCountLabel = `${visibleOccasions.length} ${
    visibleOccasions.length === 1 ? "Event" : "Events"
  }`;

  return (
    <div
      className="tw-invitation-root"
      data-page={activePage}
      data-logo-mode={logoMode}
      data-cover-open={activePage === "home" && coverOpen ? "true" : undefined}
      style={rootStyle}
    >
      {/* OPENING COVER (Home-only, full-bleed main Hero banner background) */}
      {activePage === "home" && coverOpen && (
        <div
          id="tw-cover"
          className="tw-cover"
          role="dialog"
          aria-modal="true"
          aria-label="Wedding Invitation Cover"
        >
          <img
            src={MAIN_HERO_PHOTO}
            alt=""
            aria-hidden="true"
            className="tw-cover-bg"
          />
          <div className="tw-cover-scrim" aria-hidden="true" />
          <div className="tw-cover-inner">
            <WeddingLogoSlot slot="cover" mode={logoMode} />
            <p className="tw-cover-eyebrow">The Wedding Celebration of</p>
            <h1 className="tw-cover-names">
              <span>Moudy</span>
              <span className="tw-ampersand">&amp;</span>
              <span>Trevin</span>
            </h1>
            <p className="tw-cover-meta">
              Saturday, October 16, 2027 · Jakarta, Indonesia
            </p>
            <div className="tw-cover-guest">
              <span className="tw-cover-guest-label">With Love To</span>
              <strong className="tw-cover-guest-name">
                {hasValidToken
                  ? "Bapak / Ibu Jonathan Arisandi & Partner"
                  : "Our Dearest Family & Friends"}
              </strong>
            </div>
            <button
              type="button"
              onClick={onDismissCover}
              className="tw-btn-primary tw-cover-cta"
            >
              <span>Open Invitation</span>
              <ArrowRight className="tw-icon-sm" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      )}

      {/* SHARED THEMEABLE NAVIGATION BAR */}
      <header id="tw-nav" className="tw-nav">
        <div className="tw-container tw-nav-inner">
          <a
            href={navItems[0].href}
            onClick={(e) => handleNavClick(e, "home")}
            className="tw-nav-brand"
            aria-label="Moudy & Trevin — Home"
          >
            <WeddingLogoSlot slot="nav" mode={logoMode} />
            <span className="tw-nav-brand-text">Moudy &amp; Trevin</span>
          </a>

          <nav className="tw-nav-landmark" aria-label="Wedding pages">
            <button
              type="button"
              className="tw-nav-toggle"
              aria-expanded={mobileNavOpen}
              aria-controls="tw-nav-menu"
              onClick={() => setMobileNavOpen((prev) => !prev)}
            >
              {mobileNavOpen ? (
                <X className="tw-icon-sm" aria-hidden="true" />
              ) : (
                <Menu className="tw-icon-sm" aria-hidden="true" />
              )}
              <span>{mobileNavOpen ? "Close" : "Menu"}</span>
            </button>

            <ul
              id="tw-nav-menu"
              className="tw-nav-list"
              data-open={mobileNavOpen ? "true" : undefined}
            >
              {navItems.map((item) => {
                const isActive = activePage === item.key;
                return (
                  <li key={item.key} className="tw-nav-item">
                    <a
                      href={item.href}
                      onClick={(e) => handleNavClick(e, item.key)}
                      aria-current={isActive ? "page" : undefined}
                      data-page-target={item.key}
                      className={`tw-nav-link ${item.key === "rsvp" ? "tw-nav-link--cta" : ""}`}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </header>

      {/* =================================================================== */}
      {/* PAGE 1: HOME (`/the-wedding-of/[slug]`)                             */}
      {/* =================================================================== */}
      {activePage === "home" && (
        <main className="tw-page-main">
          {/* 1. HERO & GUEST GREETING */}
          <section id="tw-hero" className="tw-section tw-hero">
            <div className="tw-hero-stage">
              <div className="tw-container">
                <div className="tw-hero-grid">
                  <div className="tw-hero-content">
                    <WeddingLogoSlot slot="hero" mode={logoMode} />
                    <h1 className="tw-couple-names">
                      <span className="tw-partner-name">Moudy</span>
                      <span className="tw-ampersand">&amp;</span>
                      <span className="tw-partner-name">Trevin</span>
                    </h1>
                    <div className="tw-wedding-meta">
                      <span className="tw-wedding-date">
                        Saturday, October 16, 2027
                      </span>
                      <span className="tw-meta-dot" aria-hidden="true" />
                      <span className="tw-wedding-city">Jakarta, Indonesia</span>
                    </div>
                    <blockquote className="tw-hero-quote">
                      “Two souls, one heartfelt journey under eternal grace.”
                    </blockquote>
                  </div>

                  <div className="tw-hero-media">
                    <div className="tw-hero-frame">
                      <img
                        src={MAIN_HERO_PHOTO}
                        alt="Moudy and Trevin wedding portrait"
                        className="tw-hero-img"
                      />
                      <div className="tw-hero-scrim" aria-hidden="true" />
                      <div className="tw-hero-caption">
                        <span>Holy Matrimony &amp; Reception</span>
                        <span>October 2027 · Jakarta</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="tw-greeting-band">
              <div className="tw-container">
                <div className="tw-guest-greeting" data-slot="guest-greeting">
                  <div className="tw-guest-kicker">
                    <Heart className="tw-icon-xs" strokeWidth={1.75} />
                    <span>Warmly invited to celebrate with us</span>
                  </div>
                  <div className="tw-guest-name-plate">
                    <span className="tw-guest-name-label">With Love To</span>
                    <strong className="tw-guest-name-value">
                      {hasValidToken
                        ? "Bapak / Ibu Jonathan Arisandi & Partner"
                        : "Family & Dearest Friends"}
                    </strong>
                  </div>
                  <p className="tw-guest-copy">
                    We look forward to sharing this joyful chapter of prayer,
                    laughter, and celebration with you in Jakarta.
                  </p>
                  <a
                    href={navItems[2].href}
                    onClick={(e) => handleNavClick(e, "rsvp")}
                    className="tw-btn-primary tw-greeting-cta"
                  >
                    <span>Confirm Attendance</span>
                    <ArrowRight className="tw-icon-sm" strokeWidth={1.75} />
                  </a>
                </div>
              </div>
            </div>
          </section>

          {/* 2. LOVE STORY & TIMELINE */}
          <section id="tw-story" className="tw-section tw-story">
            <div className="tw-container">
              <div className="tw-section-header">
                <h2 className="tw-section-title">Love Story</h2>
                <div className="tw-section-rule" aria-hidden="true" />
              </div>

              <figure className="tw-story-quote">
                <blockquote className="tw-story-quote-text">
                  “Love is patient, love is kind. It always protects, always
                  trusts, always hopes, always perseveres. Love never fails.”
                </blockquote>
                <figcaption className="tw-story-quote-ref">
                  1 Corinthians 13:4–8
                </figcaption>
              </figure>

              <ol className="tw-story-timeline">
                {STORY_MILESTONES.map((item) => (
                  <li key={item.year} className="tw-story-item">
                    <div className="tw-story-photo-wrap">
                      <img
                        src={item.image}
                        alt={item.title}
                        className="tw-story-img"
                      />
                    </div>
                    <div className="tw-story-pin" aria-hidden="true" />
                    <div className="tw-story-card">
                      <div className="tw-story-meta">
                        <span className="tw-story-year">{item.year}</span>
                        <span className="tw-story-tag">{item.tag}</span>
                      </div>
                      <h3 className="tw-story-heading">{item.title}</h3>
                      <p className="tw-story-text">{item.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* 3. COUNTDOWN */}
          <section id="tw-countdown" className="tw-section tw-countdown">
            <div className="tw-container">
              <div className="tw-section-header">
                <h2 className="tw-section-title">Counting the Moments</h2>
                <p className="tw-section-subtitle">
                  {featuredHomeOccasion.title} ·{" "}
                  {featuredHomeOccasion.dateLabel}
                </p>
              </div>

              <div className="tw-countdown-grid">
                <div className="tw-countdown-unit">
                  <span className="tw-countdown-value">{timeLeft.days}</span>
                  <span className="tw-countdown-label">Days</span>
                </div>
                <div className="tw-countdown-unit">
                  <span className="tw-countdown-value">
                    {String(timeLeft.hours).padStart(2, "0")}
                  </span>
                  <span className="tw-countdown-label">Hours</span>
                </div>
                <div className="tw-countdown-unit">
                  <span className="tw-countdown-value">
                    {String(timeLeft.minutes).padStart(2, "0")}
                  </span>
                  <span className="tw-countdown-label">Minutes</span>
                </div>
                <div className="tw-countdown-unit">
                  <span className="tw-countdown-value">
                    {String(timeLeft.seconds).padStart(2, "0")}
                  </span>
                  <span className="tw-countdown-label">Seconds</span>
                </div>
              </div>

              <p className="tw-countdown-verse">
                “He has made everything beautiful in its time.” — Ecclesiastes
                3:11
              </p>
            </div>
          </section>

          {/* 4. HOMEPAGE FEATURED EVENT SUMMARY (Single card + OSM Map + editorial event count) */}
          <section id="tw-occasions" className="tw-section tw-occasions">
            <div className="tw-container">
              <div className="tw-section-header">
                <h2 className="tw-section-title">
                  {FEATURE_LABELS.homeEvent.displayTitle}
                </h2>
                <p className="tw-section-subtitle">
                  {FEATURE_LABELS.homeEvent.subtitle}
                </p>
                <p className="tw-home-events-count">
                  Celebrating across {eventCountLabel.toLowerCase()}
                </p>
                <div className="tw-section-rule" aria-hidden="true" />
              </div>

              <article className="tw-home-event-card">
                <div className="tw-occasion-venue-grid">
                  <div className="tw-occasion-venue-info">
                    <div className="tw-occasion-top">
                      <span className="tw-occasion-kicker">
                        {featuredHomeOccasion.badge}
                        {featuredHomeOccasion.visibility === "invite_only" &&
                          " · By Invitation"}
                      </span>
                      <span className="tw-occasion-date">
                        {featuredHomeOccasion.dateLabel}
                      </span>
                    </div>

                    <h3 className="tw-occasion-name">
                      {featuredHomeOccasion.title}
                    </h3>
                    <p className="tw-occasion-subtitle">
                      {featuredHomeOccasion.subtitle}
                    </p>

                    <div className="tw-occasion-details">
                      <div className="tw-occasion-detail-row">
                        <Clock
                          className="tw-icon-md"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <div>
                          <span className="tw-detail-label">Schedule</span>
                          <p className="tw-detail-value">
                            {featuredHomeOccasion.timeLabel}
                          </p>
                          <p className="tw-detail-note">
                            {featuredHomeOccasion.timeNote}
                          </p>
                        </div>
                      </div>
                      <div className="tw-occasion-detail-row">
                        <MapPin
                          className="tw-icon-md"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <div>
                          <span className="tw-detail-label">Venue</span>
                          <p className="tw-detail-value">
                            {featuredHomeOccasion.venueName}
                          </p>
                          <p className="tw-detail-note">
                            {featuredHomeOccasion.venueAddress}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="tw-occasion-actions">
                      <a
                        href={featuredHomeOccasion.mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="tw-btn-primary"
                      >
                        <MapPin className="tw-icon-sm" strokeWidth={1.75} />
                        <span>Open Maps</span>
                      </a>
                      <a
                        href={navItems[1].href}
                        onClick={(e) => handleNavClick(e, "events")}
                        className="tw-btn-secondary"
                      >
                        <Calendar className="tw-icon-sm" strokeWidth={1.75} />
                        <span>Add to Calendar</span>
                      </a>
                    </div>
                  </div>

                  {featuredHomeOccasion.coordinates && (
                    <div className="tw-occasion-venue-map">
                      <VenueMap
                        key={`home-map-${featuredHomeOccasion.id}`}
                        lat={featuredHomeOccasion.coordinates.lat}
                        lng={featuredHomeOccasion.coordinates.lng}
                        venueName={featuredHomeOccasion.venueName}
                        venueAddress={featuredHomeOccasion.venueAddress}
                        mapsUrl={featuredHomeOccasion.mapsUrl}
                      />
                    </div>
                  )}
                </div>

                <div className="tw-home-event-footer">
                  <div className="tw-home-event-footer-copy">
                    <strong>Full Weekend Details</strong>
                    <span>
                      Venue map, schedule, attire notes &amp; travel tips
                    </span>
                  </div>
                  <a
                    href={navItems[1].href}
                    onClick={(e) => handleNavClick(e, "events")}
                    className="tw-btn-primary tw-home-events-cta"
                  >
                    <span>
                      {visibleOccasions.length > 1
                        ? `See All ${eventCountLabel}`
                        : "See Full Details"}
                    </span>
                    <ArrowRight className="tw-icon-sm" strokeWidth={1.75} />
                  </a>
                </div>
              </article>
            </div>
          </section>

          {/* 5. PHOTO GALLERY */}
          <section id="tw-gallery" className="tw-section tw-gallery">
            <div className="tw-container">
              <div className="tw-section-header">
                <h2 className="tw-section-title">Moments Captured</h2>
                <p className="tw-section-subtitle">A few favorite moments</p>
                <div className="tw-section-rule" aria-hidden="true" />
              </div>

              <div className="tw-gallery-grid">
                {GALLERY_PHOTOS.map((photo) => (
                  <figure key={photo.title} className="tw-gallery-card">
                    <img
                      src={photo.src}
                      alt={photo.title}
                      className="tw-gallery-img"
                    />
                    <div className="tw-gallery-scrim" aria-hidden="true" />
                    <figcaption className="tw-gallery-caption">
                      <strong className="tw-gallery-title">{photo.title}</strong>
                      <span className="tw-gallery-sub">{photo.caption}</span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>

          {/* 6. WEDDING WISHES */}
          <section id="tw-wishes" className="tw-section tw-wishes">
            <div className="tw-container">
              <div className="tw-section-header">
                <h2 className="tw-section-title">Wedding Wishes</h2>
                <p className="tw-section-subtitle">
                  Leave a prayer or warm note as we begin this new chapter
                  together.
                </p>
                <div className="tw-section-rule" aria-hidden="true" />
              </div>

              <div className="tw-wishes-layout">
                <form className="tw-wishes-form" onSubmit={handleWishSubmit}>
                  <div className="tw-field">
                    <label htmlFor="tw-wish-name" className="tw-field-label">
                      Your Name
                    </label>
                    <input
                      id="tw-wish-name"
                      type="text"
                      placeholder="e.g. Nadia & Dimas"
                      value={wishName}
                      onChange={(e) => setWishName(e.target.value)}
                      className="tw-input"
                      required
                    />
                  </div>
                  <div className="tw-field">
                    <label htmlFor="tw-wish-msg" className="tw-field-label">
                      Message &amp; Blessing
                    </label>
                    <textarea
                      id="tw-wish-msg"
                      placeholder="Write your heartfelt wish for Moudy & Trevin..."
                      value={wishMessage}
                      onChange={(e) => setWishMessage(e.target.value)}
                      rows={4}
                      className="tw-textarea"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    className="tw-btn-primary tw-submit-btn"
                  >
                    <Send className="tw-icon-sm" strokeWidth={1.75} />
                    <span>Send Wish</span>
                  </button>
                </form>

                <ul className="tw-wishes-list">
                  {wishes.map((w) => (
                    <li key={w.id} className="tw-wish-card">
                      <div className="tw-wish-header">
                        <div className="tw-wish-author-wrap">
                          <strong className="tw-wish-author">{w.name}</strong>
                          <span className="tw-wish-status">
                            · {w.attendance}
                          </span>
                        </div>
                        <span className="tw-wish-time">{w.time}</span>
                      </div>
                      <p className="tw-wish-message">{w.message}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* =================================================================== */}
      {/* PAGE 2: DEDICATED EVENTS (`/the-wedding-of/[slug]/events`)          */}
      {/* =================================================================== */}
      {activePage === "events" && (
        <main className="tw-page-main">
          <SubpageEditorialHero
            pageKey="events"
            eyebrow={`Wedding Weekend · ${eventCountLabel}`}
            title={FEATURE_LABELS.events.displayTitle}
            description={FEATURE_LABELS.events.subtitle}
          />

          <section
            id="tw-occasions"
            className="tw-section tw-occasions tw-events-detail-section"
          >
            <div className="tw-container">
              <Tabs
                key={hasValidToken ? "invited" : "public"}
                defaultValue={visibleOccasions[0]?.id ?? "matrimony"}
                className="tw-occasion-tabs"
              >
                <TabsList
                  aria-label="Wedding events"
                  className="tw-occasion-tabs-list"
                >
                  {visibleOccasions.map((occ) => (
                    <TabsTab
                      key={occ.id}
                      value={occ.id}
                      className="tw-occasion-tab"
                    >
                      <span className="tw-occasion-tab-title">{occ.title}</span>
                      <span className="tw-occasion-tab-meta">
                        {occ.shortMeta}
                        {occ.visibility === "invite_only" && " · Invited"}
                      </span>
                    </TabsTab>
                  ))}
                </TabsList>

                <div className="tw-occasion-panels">
                  {visibleOccasions.map((occ) => {
                    const effectiveDressCode =
                      occ.dressCode ?? WEDDING_DEFAULT_DRESS_CODE;

                    return (
                      <TabsPanel
                        key={occ.id}
                        value={occ.id}
                        className="tw-occasion-panel"
                      >
                        <article className="tw-occasion-panel-body">
                          {/* A. VENUE & SCHEDULE + INTERACTIVE OPENSTREETMAP */}
                          <div className="tw-occasion-venue">
                            <div className="tw-occasion-venue-grid">
                              <div className="tw-occasion-venue-info">
                                <div className="tw-occasion-top">
                                  <span className="tw-occasion-kicker">
                                    {occ.badge}
                                    {occ.visibility === "invite_only" &&
                                      " · By Invitation"}
                                  </span>
                                  <span className="tw-occasion-date">
                                    {occ.dateLabel}
                                  </span>
                                </div>

                                <h2 className="tw-occasion-name">
                                  {occ.title}
                                </h2>
                                <p className="tw-occasion-subtitle">
                                  {occ.subtitle}
                                </p>

                                <div className="tw-occasion-details">
                                  <div className="tw-occasion-detail-row">
                                    <Clock
                                      className="tw-icon-md"
                                      strokeWidth={1.5}
                                      aria-hidden="true"
                                    />
                                    <div>
                                      <span className="tw-detail-label">
                                        Schedule
                                      </span>
                                      <p className="tw-detail-value">
                                        {occ.timeLabel}
                                      </p>
                                      <p className="tw-detail-note">
                                        {occ.timeNote}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="tw-occasion-detail-row">
                                    <MapPin
                                      className="tw-icon-md"
                                      strokeWidth={1.5}
                                      aria-hidden="true"
                                    />
                                    <div>
                                      <span className="tw-detail-label">
                                        {FEATURE_LABELS.occasionSubBlocks.venue}
                                      </span>
                                      <p className="tw-detail-value">
                                        {occ.venueName}
                                      </p>
                                      <p className="tw-detail-note">
                                        {occ.venueAddress}
                                      </p>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleCopy(
                                            `addr-${occ.id}`,
                                            `${occ.venueName}, ${occ.venueAddress}`
                                          )
                                        }
                                        className="tw-copy-inline-btn"
                                      >
                                        {copiedId === `addr-${occ.id}` ? (
                                          <>
                                            <Check
                                              className="tw-icon-xs"
                                              strokeWidth={2}
                                            />
                                            <span>Address Copied</span>
                                          </>
                                        ) : (
                                          <>
                                            <Copy
                                              className="tw-icon-xs"
                                              strokeWidth={1.75}
                                            />
                                            <span>Copy Address</span>
                                          </>
                                        )}
                                      </button>
                                    </div>
                                  </div>
                                </div>

                                <div className="tw-occasion-actions">
                                  <a
                                    href={occ.mapsUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="tw-btn-primary"
                                  >
                                    <MapPin
                                      className="tw-icon-sm"
                                      strokeWidth={1.75}
                                    />
                                    <span>Open Maps</span>
                                  </a>
                                  <a
                                    href={navItems[2].href}
                                    onClick={(e) => handleNavClick(e, "rsvp")}
                                    className="tw-btn-secondary"
                                  >
                                    <Calendar
                                      className="tw-icon-sm"
                                      strokeWidth={1.75}
                                    />
                                    <span>Add to Calendar</span>
                                  </a>
                                </div>
                              </div>

                              {occ.coordinates && (
                                <div className="tw-occasion-venue-map">
                                  <VenueMap
                                    lat={occ.coordinates.lat}
                                    lng={occ.coordinates.lng}
                                    venueName={occ.venueName}
                                    venueAddress={occ.venueAddress}
                                    mapsUrl={occ.mapsUrl}
                                  />
                                </div>
                              )}
                            </div>
                          </div>

                          {/* B. EXTENDED EVENT SUB-BLOCKS */}
                          <div className="tw-occasion-blocks">
                            <div className="tw-occasion-split">
                              <div className="tw-occasion-block tw-occasion-rundown">
                                <div className="tw-block-header">
                                  <ListOrdered
                                    className="tw-icon-md tw-block-icon"
                                    strokeWidth={1.5}
                                    aria-hidden="true"
                                  />
                                  <h3 className="tw-block-title">
                                    {FEATURE_LABELS.occasionSubBlocks.rundown}
                                  </h3>
                                </div>
                                <ol className="tw-rundown-list">
                                  {occ.rundown.map((step) => (
                                    <li
                                      key={step.id}
                                      className="tw-rundown-item"
                                    >
                                      <span className="tw-rundown-time">
                                        {step.time}
                                      </span>
                                      <div className="tw-rundown-content">
                                        <strong className="tw-rundown-title">
                                          {step.title}
                                        </strong>
                                        {step.description && (
                                          <p className="tw-rundown-desc">
                                            {step.description}
                                          </p>
                                        )}
                                      </div>
                                    </li>
                                  ))}
                                </ol>
                              </div>

                              <div className="tw-occasion-block tw-occasion-info">
                                <div className="tw-block-header">
                                  <Info
                                    className="tw-icon-md tw-block-icon"
                                    strokeWidth={1.5}
                                    aria-hidden="true"
                                  />
                                  <h3 className="tw-block-title">
                                    {
                                      FEATURE_LABELS.occasionSubBlocks
                                        .information
                                    }
                                  </h3>
                                </div>
                                <ul className="tw-info-list">
                                  {occ.information.map((note) => (
                                    <li key={note.id} className="tw-info-item">
                                      <strong className="tw-info-title">
                                        {note.title}
                                      </strong>
                                      <p className="tw-info-body">
                                        {note.body}
                                      </p>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </div>

                            {/* DRESS CODE (seamlessly inherits Wedding default when event has no override) */}
                            <div className="tw-occasion-block tw-occasion-dresscode">
                              <div className="tw-block-header">
                                <Shirt
                                  className="tw-icon-md tw-block-icon"
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                />
                                <h3 className="tw-block-title">
                                  {FEATURE_LABELS.occasionSubBlocks.dressCode}
                                </h3>
                              </div>

                              <p className="tw-dresscode-summary">
                                {effectiveDressCode.summary}
                              </p>

                              <div
                                className="tw-dresscode-palette"
                                aria-label="Recommended color palette"
                              >
                                {effectiveDressCode.palette.map((swatch) => (
                                  <div key={swatch.hex} className="tw-swatch">
                                    <span
                                      className="tw-swatch-chip"
                                      style={{ backgroundColor: swatch.hex }}
                                      aria-hidden="true"
                                    />
                                    <span className="tw-swatch-label">
                                      {swatch.name}
                                    </span>
                                  </div>
                                ))}
                              </div>

                              <div className="tw-dresscode-guides">
                                {effectiveDressCode.women && (
                                  <div className="tw-dresscode-guide tw-dresscode-guide--women">
                                    <h4 className="tw-dresscode-guide-title">
                                      {
                                        FEATURE_LABELS.occasionSubBlocks
                                          .forWomen
                                      }
                                    </h4>
                                    <p className="tw-dresscode-desc">
                                      {effectiveDressCode.women.description}
                                    </p>
                                    <div className="tw-dresscode-photos">
                                      {effectiveDressCode.women.photos.map(
                                        (photo) => (
                                          <figure
                                            key={photo.caption}
                                            className="tw-dresscode-photo"
                                          >
                                            <img
                                              src={photo.src}
                                              alt={photo.caption}
                                              className="tw-dresscode-img"
                                            />
                                            <figcaption className="tw-dresscode-caption">
                                              {photo.caption}
                                            </figcaption>
                                          </figure>
                                        )
                                      )}
                                    </div>
                                  </div>
                                )}

                                {effectiveDressCode.men && (
                                  <div className="tw-dresscode-guide tw-dresscode-guide--men">
                                    <h4 className="tw-dresscode-guide-title">
                                      {FEATURE_LABELS.occasionSubBlocks.forMen}
                                    </h4>
                                    <p className="tw-dresscode-desc">
                                      {effectiveDressCode.men.description}
                                    </p>
                                    <div className="tw-dresscode-photos">
                                      {effectiveDressCode.men.photos.map(
                                        (photo) => (
                                          <figure
                                            key={photo.caption}
                                            className="tw-dresscode-photo"
                                          >
                                            <img
                                              src={photo.src}
                                              alt={photo.caption}
                                              className="tw-dresscode-img"
                                            />
                                            <figcaption className="tw-dresscode-caption">
                                              {photo.caption}
                                            </figcaption>
                                          </figure>
                                        )
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* GETTING THERE */}
                            <div className="tw-occasion-block tw-occasion-travel">
                              <div className="tw-block-header">
                                <Compass
                                  className="tw-icon-md tw-block-icon"
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                />
                                <h3 className="tw-block-title">
                                  {FEATURE_LABELS.occasionSubBlocks.howToTravel}
                                </h3>
                              </div>

                              <div className="tw-travel-grid">
                                {occ.travel.map((block) => {
                                  const TravelIcon =
                                    TRAVEL_ICON[block.category];
                                  return (
                                    <article
                                      key={block.id}
                                      className="tw-travel-card"
                                    >
                                      <div className="tw-travel-category">
                                        <TravelIcon
                                          className="tw-icon-xs"
                                          strokeWidth={1.75}
                                          aria-hidden="true"
                                        />
                                        <span>{block.category}</span>
                                      </div>
                                      <h4 className="tw-travel-title">
                                        {block.title}
                                      </h4>
                                      <p className="tw-travel-desc">
                                        {block.description}
                                      </p>
                                      {block.linkUrl && (
                                        <a
                                          href={block.linkUrl}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="tw-travel-link"
                                        >
                                          <span>
                                            {block.linkLabel ?? "Learn More"}
                                          </span>
                                          <ExternalLink
                                            className="tw-icon-xs"
                                            strokeWidth={1.75}
                                          />
                                        </a>
                                      )}
                                    </article>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </article>
                      </TabsPanel>
                    );
                  })}
                </div>
              </Tabs>
            </div>
          </section>
        </main>
      )}

      {/* =================================================================== */}
      {/* PAGE 3: DEDICATED RSVP (`/the-wedding-of/[slug]/rsvp`)              */}
      {/* 2-Column Desktop Split: Editorial Hero (Left) + Form (Right)        */}
      {/* =================================================================== */}
      {activePage === "rsvp" && (
        <main className="tw-page-main">
          <section id="tw-rsvp" className="tw-section tw-rsvp tw-page-section">
            <div className="tw-container">
              <div className="tw-rsvp-split">
                <div className="tw-rsvp-hero-col">
                  <SubpageEditorialHero
                    pageKey="rsvp"
                    eyebrow={hasValidToken ? "Invited" : "By Invitation"}
                    title={FEATURE_LABELS.rsvp.displayTitle}
                    description={FEATURE_LABELS.rsvp.subtitle}
                    embedded
                  />
                </div>

                <div className="tw-rsvp-form-col">
                  {!hasValidToken ? (
                    <div className="tw-rsvp-token-notice" role="status">
                      <div className="tw-notice-icon">
                        <Mail className="tw-icon-md" strokeWidth={1.75} />
                      </div>
                      <h2 className="tw-notice-title">
                        Your Personal Invitation Link
                      </h2>
                      <p className="tw-notice-copy">
                        To share your attendance and seating details, please
                        open the personal invitation link we sent to you
                        directly. If you&apos;ve misplaced it, feel free to
                        reach out to us anytime.
                      </p>
                      <a
                        href={navItems[0].href}
                        onClick={(e) => handleNavClick(e, "home")}
                        className="tw-btn-secondary"
                      >
                        <span>Return Home</span>
                      </a>
                    </div>
                  ) : rsvpSubmitted ? (
                    <div className="tw-rsvp-confirmation" role="status">
                      <div className="tw-confirmation-icon">
                        <Check className="tw-icon-md" strokeWidth={2} />
                      </div>
                      <h2 className="tw-confirmation-title">
                        Thank you, {guestName || "Dear Guest"}
                      </h2>
                      <p className="tw-confirmation-text">
                        We&apos;ve received your reply and can&apos;t wait to
                        celebrate with you in Jakarta.
                      </p>
                      <button
                        type="button"
                        onClick={() => setRsvpSubmitted(false)}
                        className="tw-btn-secondary"
                      >
                        Update Reply
                      </button>
                    </div>
                  ) : (
                    <form
                      className="tw-rsvp-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        setRsvpSubmitted(true);
                      }}
                    >
                      <p className="tw-rsvp-salutation">
                        Responding for{" "}
                        <strong>Jonathan Arisandi &amp; Partner</strong>
                      </p>

                      <div className="tw-form-row-2">
                        <div className="tw-field">
                          <label
                            htmlFor="tw-guest-name"
                            className="tw-field-label"
                          >
                            Full Name
                          </label>
                          <input
                            id="tw-guest-name"
                            type="text"
                            value={guestName}
                            onChange={(e) => setGuestName(e.target.value)}
                            className="tw-input"
                            required
                          />
                        </div>
                        <div className="tw-field">
                          <label id="tw-meal-label" className="tw-field-label">
                            Meal Preference
                          </label>
                          <Select
                            value={mealPref}
                            onValueChange={(val) => {
                              if (val) setMealPref(val);
                            }}
                            items={MEAL_OPTIONS}
                          >
                            <SelectTrigger
                              aria-labelledby="tw-meal-label"
                              className="tw-select-trigger"
                            >
                              <SelectValue placeholder="Choose meal preference" />
                            </SelectTrigger>
                            <SelectContent
                              container={portalContainer ?? undefined}
                              alignItemWithTrigger={false}
                              sideOffset={6}
                              className="tw-select-content"
                            >
                              <SelectGroup className="tw-select-group">
                                {MEAL_OPTIONS.map((opt) => (
                                  <SelectItem
                                    key={opt.value}
                                    value={opt.value}
                                    className="tw-select-item"
                                  >
                                    {opt.label}
                                  </SelectItem>
                                ))}
                              </SelectGroup>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="tw-rsvp-occasions">
                        {visibleOccasions.map((occ) => {
                          const entry = occasionRsvp[occ.id];
                          return (
                            <div key={occ.id} className="tw-rsvp-occasion-row">
                              <div className="tw-rsvp-occ-info">
                                <span className="tw-rsvp-occ-title">
                                  {occ.title}
                                </span>
                                <span className="tw-rsvp-occ-sub">
                                  {occ.venueName} · {occ.shortMeta} · Up to{" "}
                                  {occ.maxPax} guests
                                </span>
                              </div>

                              <div className="tw-rsvp-occ-controls">
                                <div className="tw-rsvp-toggle-group">
                                  <button
                                    type="button"
                                    data-active={entry.attending === "yes"}
                                    onClick={() =>
                                      setOccasionRsvp((prev) => ({
                                        ...prev,
                                        [occ.id]: {
                                          ...prev[occ.id],
                                          attending: "yes",
                                        },
                                      }))
                                    }
                                    className="tw-toggle-btn"
                                  >
                                    Accept
                                  </button>
                                  <button
                                    type="button"
                                    data-active={entry.attending === "no"}
                                    onClick={() =>
                                      setOccasionRsvp((prev) => ({
                                        ...prev,
                                        [occ.id]: {
                                          ...prev[occ.id],
                                          attending: "no",
                                        },
                                      }))
                                    }
                                    className="tw-toggle-btn"
                                  >
                                    Decline
                                  </button>
                                </div>

                                {entry.attending === "yes" && (
                                  <div className="tw-stepper">
                                    <button
                                      type="button"
                                      aria-label={`Decrease guests for ${occ.title}`}
                                      onClick={() =>
                                        setOccasionRsvp((prev) => ({
                                          ...prev,
                                          [occ.id]: {
                                            ...prev[occ.id],
                                            pax: Math.max(
                                              1,
                                              prev[occ.id].pax - 1
                                            ),
                                          },
                                        }))
                                      }
                                      className="tw-stepper-btn"
                                    >
                                      −
                                    </button>
                                    <span className="tw-stepper-value">
                                      {entry.pax}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label={`Increase guests for ${occ.title}`}
                                      onClick={() =>
                                        setOccasionRsvp((prev) => ({
                                          ...prev,
                                          [occ.id]: {
                                            ...prev[occ.id],
                                            pax: Math.min(
                                              occ.maxPax,
                                              prev[occ.id].pax + 1
                                            ),
                                          },
                                        }))
                                      }
                                      className="tw-stepper-btn"
                                    >
                                      +
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <button
                        type="submit"
                        className="tw-btn-primary tw-submit-btn"
                      >
                        <Check className="tw-icon-sm" strokeWidth={2} />
                        <span>Send Reply</span>
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* =================================================================== */}
      {/* PAGE 4: DEDICATED GIFTS (`/the-wedding-of/[slug]/gifts`)            */}
      {/* Zero pill clutter · Warm editorial typography · 12-item Wishlist    */}
      {/* =================================================================== */}
      {activePage === "gifts" && (
        <main className="tw-page-main">
          <SubpageEditorialHero
            pageKey="gifts"
            eyebrow="Tokens of Love"
            title={FEATURE_LABELS.gifts.displayTitle}
            description={FEATURE_LABELS.gifts.introMessage}
          />

          <section
            id="tw-cash-fund"
            className="tw-section tw-cash-fund tw-page-section"
          >
            <div className="tw-container tw-gifts-chapters">
              {/* CHAPTER 1: MONETARY BLESSINGS */}
              <div className="tw-gift-chapter">
                <div className="tw-gift-chapter-head">
                  <div className="tw-block-header">
                    <Landmark
                      className="tw-icon-md tw-block-icon"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <h2 className="tw-block-title">Monetary Blessings</h2>
                  </div>
                  <p className="tw-gift-chapter-sub">
                    For guests who prefer to send a blessing digitally, we share
                    our account details and QRIS below.
                  </p>
                </div>

                <div className="tw-bank-cards-grid">
                  <article className="tw-bank-card">
                    <div className="tw-bank-card-top">
                      <span className="tw-bank-emblem" data-bank="bca">
                        BCA
                      </span>
                      <span className="tw-bank-label">Bank Central Asia</span>
                    </div>
                    <p className="tw-bank-account">8830 1928 34</p>
                    <div className="tw-bank-card-bottom">
                      <span className="tw-bank-holder">
                        a.n. Trevin Pratama
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy("bca", "8830192834")}
                        className="tw-btn-secondary tw-copy-btn"
                      >
                        {copiedId === "bca" ? (
                          <>
                            <Check className="tw-icon-xs" strokeWidth={2} />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="tw-icon-xs" strokeWidth={1.75} />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </article>

                  <article className="tw-bank-card">
                    <div className="tw-bank-card-top">
                      <span className="tw-bank-emblem" data-bank="mandiri">
                        MANDIRI
                      </span>
                      <span className="tw-bank-label">Bank Mandiri</span>
                    </div>
                    <p className="tw-bank-account">1240 0987 6543</p>
                    <div className="tw-bank-card-bottom">
                      <span className="tw-bank-holder">a.n. Moudy Kusuma</span>
                      <button
                        type="button"
                        onClick={() => handleCopy("mandiri", "124009876543")}
                        className="tw-btn-secondary tw-copy-btn"
                      >
                        {copiedId === "mandiri" ? (
                          <>
                            <Check className="tw-icon-xs" strokeWidth={2} />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="tw-icon-xs" strokeWidth={1.75} />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                </div>

                {/* Balanced Full-Width Digital QRIS Companion Card (zero pill spam) */}
                <div className="tw-qris-feature-card">
                  <div className="tw-qris-visual">
                    <div
                      className="tw-qris-code"
                      aria-label="QRIS code placeholder"
                    >
                      <svg viewBox="0 0 100 100" fill="currentColor">
                        <path d="M5,5 h30 v30 h-30 z M10,10 v20 h20 v-20 z M15,15 h10 v10 h-10 z" />
                        <path d="M65,5 h30 v30 h-30 z M70,10 v20 h20 v-20 z M75,15 h10 v10 h-10 z" />
                        <path d="M5,65 h30 v30 h-30 z M10,70 v20 h20 v-20 z M15,75 h10 v10 h-10 z" />
                        <rect x="42" y="10" width="8" height="8" />
                        <rect x="52" y="20" width="6" height="15" />
                        <rect x="42" y="40" width="16" height="8" />
                        <rect x="15" y="45" width="20" height="6" />
                        <rect x="65" y="45" width="10" height="20" />
                        <rect x="80" y="55" width="15" height="8" />
                        <rect x="45" y="65" width="12" height="12" />
                        <rect x="65" y="75" width="25" height="18" />
                      </svg>
                    </div>
                  </div>
                  <div className="tw-qris-details">
                    <span className="tw-qris-kicker">
                      <QrCode className="tw-icon-xs" aria-hidden="true" />
                      <span>QRIS · Moudy &amp; Trevin</span>
                    </span>
                    <h3 className="tw-qris-heading">
                      Scan with your banking app or e-wallet
                    </h3>
                    <p className="tw-qris-supported">
                      Works with BCA Mobile, Livin&apos; by Mandiri, GoPay, OVO,
                      and Dana.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setQrisSaved(true);
                        setTimeout(() => setQrisSaved(false), 2000);
                      }}
                      className="tw-btn-secondary tw-qris-save-btn"
                    >
                      {qrisSaved ? (
                        <>
                          <Check className="tw-icon-xs" strokeWidth={2} />
                          <span>QRIS Saved</span>
                        </>
                      ) : (
                        <>
                          <Download className="tw-icon-xs" strokeWidth={1.75} />
                          <span>Save QRIS</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* CHAPTER 2: SENDING A GIFT BY MAIL */}
              <div className="tw-delivery-strip">
                <div className="tw-delivery-icon-wrap" aria-hidden="true">
                  <Package className="tw-icon-md" strokeWidth={1.5} />
                </div>
                <div className="tw-delivery-content">
                  <span className="tw-delivery-eyebrow">
                    Sending a Gift by Mail
                  </span>
                  <strong className="tw-delivery-recipient">
                    Moudy Kusuma &amp; Trevin Pratama
                  </strong>
                  <p className="tw-delivery-address">
                    Jl. Kemang Timur Raya No. 18B, Bangka, Mampang Prapatan,
                    Jakarta Selatan 12730
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      "gift-addr",
                      "Moudy Kusuma & Trevin Pratama, Jl. Kemang Timur Raya No. 18B, Bangka, Jakarta Selatan 12730"
                    )
                  }
                  className="tw-btn-secondary tw-copy-btn"
                >
                  {copiedId === "gift-addr" ? (
                    <>
                      <Check className="tw-icon-xs" strokeWidth={2} />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="tw-icon-xs" strokeWidth={1.75} />
                      <span>Copy Address</span>
                    </>
                  )}
                </button>
              </div>

              {/* CHAPTER 3: OUR HOME WISHLIST */}
              <div className="tw-wishlist-section">
                <div className="tw-wishlist-header">
                  <div className="tw-gift-chapter-head">
                    <div className="tw-block-header">
                      <Gift
                        className="tw-icon-md tw-block-icon"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <h2 className="tw-block-title">Our Home Wishlist</h2>
                    </div>
                    <p className="tw-gift-chapter-sub">
                      A few pieces we&apos;ve picked out for our first home
                      together.
                    </p>
                  </div>

                  {/* Clean Editorial Category Filter Strip (minimal typography, no chunky pills) */}
                  <div
                    className="tw-wishlist-filters"
                    role="group"
                    aria-label="Filter wishlist by room"
                  >
                    <button
                      type="button"
                      data-active={wishlistCategory === "all"}
                      onClick={() => setWishlistCategory("all")}
                      className="tw-filter-tab"
                    >
                      <span>All</span>
                      <span className="tw-filter-count">
                        ({WISHLIST_ITEMS.length})
                      </span>
                    </button>
                    {wishlistCategories.map(([cat, count]) => {
                      const CatIcon = WISHLIST_CATEGORY_ICON[cat];
                      return (
                        <button
                          key={cat}
                          type="button"
                          data-active={wishlistCategory === cat}
                          onClick={() => setWishlistCategory(cat)}
                          className="tw-filter-tab"
                        >
                          <CatIcon
                            className="tw-icon-xs"
                            strokeWidth={1.65}
                            aria-hidden="true"
                          />
                          <span>{cat}</span>
                          <span className="tw-filter-count">({count})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="tw-wishlist-grid">
                  {displayedWishlist.map((item) => (
                    <article key={item.id} className="tw-wishlist-card">
                      <div className="tw-wishlist-media">
                        <img
                          src={item.image}
                          alt={item.title}
                          className="tw-wishlist-img"
                        />
                      </div>
                      <div className="tw-wishlist-body">
                        <div className="tw-wishlist-meta-row">
                          <span className="tw-wishlist-store">
                            {item.store}
                          </span>
                          {item.priceHint && (
                            <span className="tw-wishlist-price">
                              {item.priceHint}
                            </span>
                          )}
                        </div>
                        <h3 className="tw-wishlist-card-title">{item.title}</h3>
                        <p className="tw-wishlist-card-note">{item.note}</p>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="tw-wishlist-link"
                        >
                          <span>View Item</span>
                          <ExternalLink
                            className="tw-icon-xs"
                            strokeWidth={1.75}
                          />
                        </a>
                      </div>
                    </article>
                  ))}
                </div>

                {wishlistCategory === "all" &&
                  filteredWishlist.length > INITIAL_WISHLIST_LIMIT && (
                    <div className="tw-wishlist-more-wrap">
                      <button
                        type="button"
                        onClick={() => setShowAllWishlist((v) => !v)}
                        className="tw-btn-secondary tw-wishlist-more-btn"
                      >
                        <span>
                          {showAllWishlist
                            ? "Show Fewer"
                            : `See All ${filteredWishlist.length} Items`}
                        </span>
                      </button>
                    </div>
                  )}
              </div>
            </div>
          </section>
        </main>
      )}

      {/* =================================================================== */}
      {/* PAGE 5: DEDICATED FAQ (`/the-wedding-of/[slug]/faq`)                */}
      {/* =================================================================== */}
      {activePage === "faq" && (
        <main className="tw-page-main">
          <SubpageEditorialHero
            pageKey="faq"
            eyebrow="Guest Guide"
            title={FEATURE_LABELS.faq.displayTitle}
            description={FEATURE_LABELS.faq.subtitle}
          />

          <section id="tw-faq" className="tw-section tw-faq tw-page-section">
            <div className="tw-container">
              <div className="tw-faq-groups">
                {faqGroups.map((group) => (
                  <div key={group.category} className="tw-faq-group">
                    <div className="tw-faq-category-header">
                      <HelpCircle
                        className="tw-icon-sm tw-block-icon"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <h2 className="tw-faq-category-title">
                        {group.category}
                      </h2>
                    </div>

                    <Accordion
                      multiple
                      hiddenUntilFound
                      defaultValue={[group.items[0].id]}
                      className="tw-faq-accordion"
                    >
                      {group.items.map((item) => (
                        <AccordionItem
                          key={item.id}
                          value={item.id}
                          className="tw-faq-item"
                        >
                          <AccordionHeader className="tw-faq-header">
                            <AccordionTrigger className="tw-faq-trigger">
                              <span className="tw-faq-question-wrap">
                                {item.occasionScope && (
                                  <span className="tw-faq-scope-note">
                                    {item.occasionScope}
                                  </span>
                                )}
                                <span className="tw-faq-question">
                                  {item.question}
                                </span>
                              </span>
                              <ChevronDown
                                className="tw-icon-sm tw-faq-chevron"
                                aria-hidden="true"
                              />
                            </AccordionTrigger>
                          </AccordionHeader>
                          <AccordionPanel className="tw-faq-panel">
                            <div className="tw-faq-answer">
                              <p>{item.answer}</p>
                            </div>
                          </AccordionPanel>
                        </AccordionItem>
                      ))}
                    </Accordion>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </main>
      )}

      {/* SHARED FOOTER */}
      <footer id="tw-footer" className="tw-section tw-footer">
        <div className="tw-container tw-footer-inner">
          <WeddingLogoSlot slot="footer" mode={logoMode} />
          <h2 className="tw-footer-names">Moudy &amp; Trevin</h2>
          <p className="tw-footer-sub">Together with their families</p>
          <p className="tw-footer-date">
            Saturday, October 16, 2027 · Jakarta, Indonesia
          </p>
        </div>
      </footer>

      {/* Scoped portal target inside `.tw-invitation-root` so shadcn/ui-sdk popups inherit theme CSS */}
      <div ref={setPortalContainer} className="tw-portal-root" />
    </div>
  );
}
