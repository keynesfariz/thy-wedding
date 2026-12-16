"use client";

import { useEffect, useState } from "react";
import {
  ArrowDown,
  Calendar,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Heart,
  Landmark,
  MapPin,
  QrCode,
  Send,
  Shirt,
  Sparkles,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// PROTOTYPE: Fixed, unstyled semantic React wedding sections.
// Key architectural insight from Stitch analysis:
// Every `<section className="tw-section">` wraps an inner `.tw-container` so pure-CSS
// overrides can render full-bleed alternating tonal bands (and dark accent banners)
// while keeping content aligned. All layout reordering (split vs. centered vs. overlapping
// magazine hero; 4-col staggered story vs. alternating vertical spine; asymmetric vs.
// structured gallery) is achieved purely via CSS targeting these semantic hooks.

const STORY_MILESTONES = [
  {
    year: "2019",
    tag: "Fellowship",
    title: "The First Encounter",
    text: "Our paths crossed through mutual community and music in Central Jakarta. What began as shared rehearsals quickly grew into quiet late-night conversations about purpose, family, and home.",
    image:
      "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=800&q=80",
  },
  {
    year: "2022",
    tag: "Devotion",
    title: "A Promise Made",
    text: "Years of shared laughter, quiet walks, and learning each other’s hearts through every season. With our families’ heartfelt blessings, we chose to walk forward together.",
    image:
      "https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=800&q=80",
  },
  {
    year: "2025",
    tag: "Betrothal",
    title: "The Proposal",
    text: "At sunset overlooking the misty pine hills of Bandung, Trevin knelt with a ring engraved with our verse. Under golden skies, Moudy whispered yes with tears of gratitude.",
    image:
      "https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=800&q=80",
  },
  {
    year: "2027",
    tag: "Covenant",
    title: "Beginning of Forever",
    text: "Standing hand-in-hand before our families and dearest friends in Jakarta, sealing our sacred vows of lifelong companionship and steadfast love.",
    image:
      "https://images.unsplash.com/photo-1606800052052-a08af7148866?auto=format&fit=crop&w=800&q=80",
  },
];

const GALLERY_PHOTOS = [
  {
    src: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1000&q=80",
    title: "Under the Morning Sun",
    caption: "Jakarta Heritage Estate",
  },
  {
    src: "https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=900&q=80",
    title: "In Quiet Serenity",
    caption: "Whispers of gentle grace",
  },
  {
    src: "https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=900&q=80",
    title: "The Bandung Hills",
    caption: "Where the promise was sealed",
  },
  {
    src: "https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=900&q=80",
    title: "Eternal Grace",
    caption: "Anchored in love and truth",
  },
  {
    src: "https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=900&q=80",
    title: "Laughter & Light",
    caption: "Golden hour portraits",
  },
];

const MEAL_OPTIONS = [
  { value: "standard", label: "Indonesian Banquet Buffet" },
  { value: "halal", label: "Halal Preparation" },
  { value: "vegetarian", label: "Vegetarian Menu" },
  { value: "no-seafood", label: "No Seafood" },
];

export function WeddingSections() {
  const [portalContainer, setPortalContainer] = useState<HTMLDivElement | null>(
    null
  );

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

  // Smart RSVP state (multi-occasion + pax stepper + meal preference)
  const [guestName, setGuestName] = useState("Jonathan Arisandi");
  const [attendingCeremony, setAttendingCeremony] = useState<"yes" | "no">(
    "yes"
  );
  const [attendingReception, setAttendingReception] = useState<"yes" | "no">(
    "yes"
  );
  const [paxCount, setPaxCount] = useState(2);
  const [mealPref, setMealPref] = useState("standard");
  const [rsvpSubmitted, setRsvpSubmitted] = useState(false);

  // Cash Fund copy state
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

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

  return (
    <div className="tw-invitation-root">
      {/* 1. HERO & GUEST GREETING */}
      <header id="tw-hero" className="tw-section tw-hero">
        <div className="tw-hero-stage">
          <div className="tw-container">
            <div className="tw-hero-grid">
              <div className="tw-hero-content">
                <div className="tw-monogram" aria-hidden="true">
                  <span className="tw-monogram-inner">M&amp;T</span>
                </div>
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
                    src="https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1400&q=85"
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
              <div className="tw-guest-badge">
                <Heart className="tw-icon-sm" strokeWidth={1.75} />
                <span>Invited to Holy Matrimony &amp; Reception</span>
              </div>
              <p className="tw-guest-salutation">
                Warmest welcome to our dear guest
              </p>
              <div className="tw-guest-name-plate">
                <span className="tw-guest-name-label">Honored Guest</span>
                <strong className="tw-guest-name-value">
                  Bapak / Ibu Jonathan Arisandi &amp; Partner
                </strong>
              </div>
              <p className="tw-guest-copy">
                We look forward to sharing this sacred chapter of joy, prayer,
                and celebration with you. Kindly confirm your attendance below.
              </p>
              <a href="#tw-rsvp" className="tw-btn-primary tw-greeting-cta">
                <span>Proceed to RSVP</span>
                <ArrowDown className="tw-icon-sm" strokeWidth={1.75} />
              </a>
            </div>
          </div>
        </div>
      </header>

      {/* 2. LOVE STORY & TIMELINE */}
      <section id="tw-story" className="tw-section tw-story">
        <div className="tw-container">
          <div className="tw-section-header">
            <h2 className="tw-section-title">Love Story</h2>
            <div className="tw-section-rule" aria-hidden="true" />
          </div>

          <figure className="tw-story-quote">
            <blockquote className="tw-story-quote-text">
              “Love is patient, love is kind. It always protects, always trusts,
              always hopes, always perseveres. Love never fails.”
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
              Saturday, October 16, 2027 at 07:30 WIB
            </p>
          </div>

          <div className="tw-countdown-pill">
            <span className="tw-pulse-dot" aria-hidden="true" />
            <span>Next Occasion: Holy Matrimony (GMT+7)</span>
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
            “He has made everything beautiful in its time.” — Ecclesiastes 3:11
          </p>
        </div>
      </section>

      {/* 4. OCCASIONS & SCHEDULE */}
      <section id="tw-occasions" className="tw-section tw-occasions">
        <div className="tw-container">
          <div className="tw-section-header">
            <h2 className="tw-section-title">Event Details &amp; Schedule</h2>
            <div className="tw-section-rule" aria-hidden="true" />
          </div>

          <div className="tw-occasions-list">
            <article className="tw-occasion-card">
              <div className="tw-occasion-top">
                <span className="tw-occasion-badge">Sacred Covenant</span>
                <span className="tw-occasion-date">Sat, 16 Oct 2027</span>
              </div>
              <h3 className="tw-occasion-name">Holy Matrimony</h3>
              <p className="tw-occasion-venue-title">
                Indonesian Christian Church (GKI) Kwitang
              </p>

              <div className="tw-occasion-details">
                <div className="tw-occasion-detail-row">
                  <Clock className="tw-icon-md" strokeWidth={1.5} />
                  <div>
                    <span className="tw-detail-label">Service Time</span>
                    <p className="tw-detail-value">07:30 – 09:30 WIB</p>
                    <p className="tw-detail-note">
                      Please arrive 15 minutes early for seating
                    </p>
                  </div>
                </div>
                <div className="tw-occasion-detail-row">
                  <MapPin className="tw-icon-md" strokeWidth={1.5} />
                  <div>
                    <span className="tw-detail-label">Sanctuary Address</span>
                    <p className="tw-detail-value">
                      Jl. Kwitang No. 28, Senen, Jakarta Pusat 10420
                    </p>
                  </div>
                </div>
              </div>

              <div className="tw-occasion-actions">
                <a
                  href="https://maps.google.com/?q=GKI+Kwitang+Jakarta"
                  target="_blank"
                  rel="noreferrer"
                  className="tw-btn-primary"
                >
                  <MapPin className="tw-icon-sm" strokeWidth={1.75} />
                  <span>Open in Maps</span>
                </a>
                <a
                  href="#tw-rsvp"
                  className="tw-btn-secondary"
                >
                  <Calendar className="tw-icon-sm" strokeWidth={1.75} />
                  <span>Add to Calendar</span>
                </a>
              </div>
            </article>

            <article className="tw-occasion-card">
              <div className="tw-occasion-top">
                <span className="tw-occasion-badge">Evening Celebration</span>
                <span className="tw-occasion-date">Sat, 16 Oct 2027</span>
              </div>
              <h3 className="tw-occasion-name">Wedding Reception</h3>
              <p className="tw-occasion-venue-title">
                The Dharmawangsa Jakarta — Nusantara Ballroom
              </p>

              <div className="tw-occasion-details">
                <div className="tw-occasion-detail-row">
                  <Clock className="tw-icon-md" strokeWidth={1.5} />
                  <div>
                    <span className="tw-detail-label">Dinner &amp; Toast</span>
                    <p className="tw-detail-value">18:30 WIB – Until Finish</p>
                    <p className="tw-detail-note">
                      Seated family banquet &amp; live chamber ensemble
                    </p>
                  </div>
                </div>
                <div className="tw-occasion-detail-row">
                  <MapPin className="tw-icon-md" strokeWidth={1.5} />
                  <div>
                    <span className="tw-detail-label">Venue Address</span>
                    <p className="tw-detail-value">
                      Jl. Brawijaya Raya No. 26, Kebayoran Baru, Jakarta Selatan
                    </p>
                  </div>
                </div>
              </div>

              <div className="tw-occasion-actions">
                <a
                  href="https://maps.google.com/?q=The+Dharmawangsa+Jakarta"
                  target="_blank"
                  rel="noreferrer"
                  className="tw-btn-primary"
                >
                  <MapPin className="tw-icon-sm" strokeWidth={1.75} />
                  <span>Open in Maps</span>
                </a>
                <a
                  href="#tw-rsvp"
                  className="tw-btn-secondary"
                >
                  <Calendar className="tw-icon-sm" strokeWidth={1.75} />
                  <span>Add to Calendar</span>
                </a>
              </div>
            </article>
          </div>

          <div className="tw-occasion-notes">
            <div className="tw-note-item">
              <Shirt className="tw-icon-md" strokeWidth={1.5} />
              <div>
                <span className="tw-detail-label">Dress Code</span>
                <p className="tw-detail-note">
                  Formal, Earth Tones, or Elegant Batik. Kindly avoid stark
                  white or neon tones.
                </p>
              </div>
            </div>
            <div className="tw-note-item">
              <Sparkles className="tw-icon-md" strokeWidth={1.5} />
              <div>
                <span className="tw-detail-label">Ceremony Etiquette</span>
                <p className="tw-detail-note">
                  Kindly keep mobile devices silent during the sanctuary vows so
                  everyone stays present.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. PHOTO GALLERY */}
      <section id="tw-gallery" className="tw-section tw-gallery">
        <div className="tw-container">
          <div className="tw-section-header">
            <h2 className="tw-section-title">Moments Captured</h2>
            <p className="tw-section-subtitle">
              Curated Pre-Wedding Collection · 2026–2027
            </p>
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

      {/* 6. SMART RSVP */}
      <section id="tw-rsvp" className="tw-section tw-rsvp">
        <div className="tw-container">
          <div className="tw-section-header">
            <h2 className="tw-section-title">RSVP &amp; Attendance</h2>
            <p className="tw-section-subtitle">
              Kindly confirm by September 16, 2027 so we can reserve your seats
              (Max 2 guests).
            </p>
            <div className="tw-section-rule" aria-hidden="true" />
          </div>

          {rsvpSubmitted ? (
            <div className="tw-rsvp-confirmation" role="status">
              <div className="tw-confirmation-icon">
                <Check className="tw-icon-md" strokeWidth={2} />
              </div>
              <h3 className="tw-confirmation-title">
                Thank you, {guestName || "Dear Guest"}
              </h3>
              <p className="tw-confirmation-text">
                Your attendance response ({paxCount} guest
                {paxCount > 1 ? "s" : ""}) has been recorded. We cannot wait to
                celebrate with you.
              </p>
              <button
                type="button"
                onClick={() => setRsvpSubmitted(false)}
                className="tw-btn-secondary"
              >
                Update Response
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
              <div className="tw-form-row-2">
                <div className="tw-field">
                  <label htmlFor="tw-guest-name" className="tw-field-label">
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
                <div className="tw-rsvp-occasion-row">
                  <div>
                    <span className="tw-rsvp-occ-title">Holy Matrimony</span>
                    <span className="tw-rsvp-occ-sub">
                      GKI Kwitang · 07:30 WIB
                    </span>
                  </div>
                  <div className="tw-rsvp-toggle-group">
                    <button
                      type="button"
                      data-active={attendingCeremony === "yes"}
                      onClick={() => setAttendingCeremony("yes")}
                      className="tw-toggle-btn"
                    >
                      Joyfully Accept
                    </button>
                    <button
                      type="button"
                      data-active={attendingCeremony === "no"}
                      onClick={() => setAttendingCeremony("no")}
                      className="tw-toggle-btn"
                    >
                      Decline
                    </button>
                  </div>
                </div>

                <div className="tw-rsvp-occasion-row">
                  <div>
                    <span className="tw-rsvp-occ-title">Wedding Reception</span>
                    <span className="tw-rsvp-occ-sub">
                      The Dharmawangsa · 18:30 WIB
                    </span>
                  </div>
                  <div className="tw-rsvp-toggle-group">
                    <button
                      type="button"
                      data-active={attendingReception === "yes"}
                      onClick={() => setAttendingReception("yes")}
                      className="tw-toggle-btn"
                    >
                      Joyfully Accept
                    </button>
                    <button
                      type="button"
                      data-active={attendingReception === "no"}
                      onClick={() => setAttendingReception("no")}
                      className="tw-toggle-btn"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              </div>

              <div className="tw-rsvp-pax-row">
                <div>
                  <label htmlFor="tw-pax" className="tw-rsvp-occ-title">
                    Reserved Seats
                  </label>
                  <span className="tw-rsvp-occ-sub">
                    Your invitation allows up to 2 guests
                  </span>
                </div>
                <div className="tw-stepper">
                  <button
                    type="button"
                    aria-label="Decrease guest count"
                    onClick={() => setPaxCount((c) => Math.max(1, c - 1))}
                    className="tw-stepper-btn"
                  >
                    −
                  </button>
                  <span id="tw-pax" className="tw-stepper-value">
                    {paxCount}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase guest count"
                    onClick={() => setPaxCount((c) => Math.min(2, c + 1))}
                    className="tw-stepper-btn"
                  >
                    +
                  </button>
                </div>
              </div>

              <button type="submit" className="tw-btn-primary tw-submit-btn">
                <Check className="tw-icon-sm" strokeWidth={2} />
                <span>Confirm Attendance</span>
              </button>
            </form>
          )}
        </div>
      </section>

      {/* 7. CASH FUND & GIFT REGISTRY */}
      <section id="tw-cash-fund" className="tw-section tw-cash-fund">
        <div className="tw-container">
          <div className="tw-section-header">
            <h2 className="tw-section-title">Wedding Gift &amp; Blessings</h2>
            <p className="tw-section-subtitle">
              Your presence and prayers are the greatest gift. If you wish to
              honor us with a token of love, we share the details below.
            </p>
            <div className="tw-section-rule" aria-hidden="true" />
          </div>

          <div className="tw-gift-grid">
            <div className="tw-gift-panel">
              <div className="tw-gift-panel-header">
                <span className="tw-gift-panel-title">Direct Bank Transfer</span>
                <Landmark className="tw-icon-md" strokeWidth={1.5} />
              </div>

              <div className="tw-bank-list">
                <div className="tw-bank-row">
                  <div className="tw-bank-info">
                    <span className="tw-bank-name">
                      Bank Central Asia (BCA)
                    </span>
                    <span className="tw-bank-account">8830 1928 34</span>
                    <span className="tw-bank-holder">a.n. Trevin Pratama</span>
                  </div>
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

                <div className="tw-bank-row">
                  <div className="tw-bank-info">
                    <span className="tw-bank-name">Bank Mandiri</span>
                    <span className="tw-bank-account">1240 0987 6543</span>
                    <span className="tw-bank-holder">a.n. Moudy Kusuma</span>
                  </div>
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
              </div>
            </div>

            <div className="tw-gift-panel">
              <div className="tw-gift-panel-header">
                <span className="tw-gift-panel-title">
                  Digital QRIS &amp; Registry
                </span>
                <QrCode className="tw-icon-md" strokeWidth={1.5} />
              </div>

              <div className="tw-qris-box">
                <div className="tw-qris-code" aria-label="QRIS code placeholder">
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
                <p className="tw-qris-label">QRIS · Moudy &amp; Trevin</p>
                <p className="tw-qris-note">
                  Compatible with BCA Mobile, Livin&apos;, GoPay, OVO &amp; Dana
                </p>
              </div>

              <a
                href="#tw-cash-fund"
                onClick={(e) => e.preventDefault()}
                className="tw-wishlist-link"
              >
                <span>View Curated Home Wishlist</span>
                <ExternalLink className="tw-icon-sm" strokeWidth={1.75} />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 8. WEDDING WISHES */}
      <section id="tw-wishes" className="tw-section tw-wishes">
        <div className="tw-container">
          <div className="tw-section-header">
            <h2 className="tw-section-title">Wedding Wishes</h2>
            <p className="tw-section-subtitle">
              Leave a prayer or warm note as we begin this new chapter together.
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
              <button type="submit" className="tw-btn-primary tw-submit-btn">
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
                      <span className="tw-wish-pill">{w.attendance}</span>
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

      {/* 9. FOOTER */}
      <footer id="tw-footer" className="tw-section tw-footer">
        <div className="tw-container tw-footer-inner">
          <div className="tw-monogram tw-monogram-sm" aria-hidden="true">
            <span className="tw-monogram-inner">M&amp;T</span>
          </div>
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
