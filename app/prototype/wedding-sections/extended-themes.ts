// PROTOTYPE: Extended Base Structural CSS + 4 Studio Design Extensions
// Editorial, restraint-first styling — zero SaaS pill clutter across all 4 Studio Designs.

export const EXTENDED_BASE_CSS = `
  /* =========================================================================
   * EXTENDED BASE STRUCTURAL CSS (Owned by ThyWedding App Bundle)
   * ========================================================================= */
  .tw-invitation-root {
    position: relative;
    min-height: 100svh;
    display: flex;
    flex-direction: column;
  }
  .tw-invitation-root .tw-page-main {
    flex: 1 0 auto;
  }
  .tw-invitation-root .tw-page-section {
    min-height: 45svh;
  }
  .tw-invitation-root[data-cover-open="true"] {
    max-height: calc(100svh - 3.25rem);
    overflow: hidden;
  }

  /* 1. Opening Cover (Home-only overlay using main Hero photo full-bleed) */
  .tw-invitation-root .tw-cover {
    position: absolute;
    inset: 0;
    z-index: 35;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 2rem 1.25rem;
    text-align: center;
    overflow: hidden;
  }
  .tw-invitation-root .tw-cover-bg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    z-index: 0;
    transform: scale(1.03);
  }
  .tw-invitation-root .tw-cover-scrim {
    position: absolute;
    inset: 0;
    z-index: 1;
  }
  .tw-invitation-root .tw-cover-inner {
    position: relative;
    z-index: 2;
    width: 100%;
    max-width: 34rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1.05rem;
    padding: 2.35rem 1.75rem;
  }
  .tw-invitation-root .tw-cover-eyebrow {
    margin: 0;
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.22em;
    text-transform: uppercase;
  }
  .tw-invitation-root .tw-cover-names {
    margin: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: center;
    gap: 0.4rem 0.65rem;
    line-height: 1.05;
  }
  .tw-invitation-root .tw-cover-meta {
    margin: 0;
    font-size: 0.84rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }
  .tw-invitation-root .tw-cover-guest {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.3rem;
    margin: 0.25rem 0;
    padding: 0.9rem 1.35rem;
    width: 100%;
  }
  .tw-invitation-root .tw-cover-guest-label {
    font-size: 0.68rem;
    font-weight: 600;
    letter-spacing: 0.18em;
    text-transform: uppercase;
  }
  .tw-invitation-root .tw-cover-guest-name {
    font-size: 1.05rem;
    font-weight: 600;
  }
  .tw-invitation-root .tw-cover-cta {
    padding: 0.9rem 2rem;
  }

  /* 2. Wedding Logo Slots */
  .tw-invitation-root .tw-logo {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .tw-invitation-root .tw-logo-mask {
    display: inline-block;
    width: 100%;
    height: 100%;
    background-color: var(--tw-logo-color, currentColor);
    -webkit-mask-image: var(--tw-logo-url);
    mask-image: var(--tw-logo-url);
    -webkit-mask-repeat: no-repeat;
    mask-repeat: no-repeat;
    -webkit-mask-position: center;
    mask-position: center;
    -webkit-mask-size: contain;
    mask-size: contain;
  }
  .tw-invitation-root .tw-logo-img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .tw-invitation-root .tw-logo--cover { width: 7.5rem; height: 5rem; }
  .tw-invitation-root .tw-logo--nav { width: 3.1rem; height: 2.15rem; }
  .tw-invitation-root .tw-logo--hero { width: 6.75rem; height: 4.5rem; margin-bottom: 1.15rem; }
  .tw-invitation-root .tw-logo--footer { width: 5.25rem; height: 3.5rem; }
  .tw-invitation-root .tw-logo--nav .tw-monogram { width: 2.25rem; height: 2.25rem; margin: 0; font-size: 0.78rem; }
  .tw-invitation-root .tw-logo--hero .tw-monogram { margin: 0; }

  /* Quiet typographic kickers (replacing pill badges) */
  .tw-invitation-root .tw-guest-kicker {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.76rem;
    font-weight: 500;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    margin-bottom: 0.25rem;
  }
  .tw-invitation-root .tw-occasion-kicker {
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }
  .tw-invitation-root .tw-wish-status {
    font-size: 0.78rem;
    font-style: italic;
    opacity: 0.75;
  }

  /* 3. Shared Themeable Navigation Bar (Editorial typography, no underline, no loud pills) */
  .tw-invitation-root .tw-nav {
    position: sticky;
    top: 0;
    z-index: 30;
    width: 100%;
  }
  .tw-invitation-root .tw-nav-inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    min-height: 4rem;
    position: relative;
  }
  .tw-invitation-root .tw-nav-brand {
    display: inline-flex;
    align-items: center;
    gap: 0.65rem;
    flex-shrink: 0;
  }
  .tw-invitation-root .tw-nav-brand-text {
    font-size: 0.92rem;
    font-weight: 500;
    letter-spacing: 0.04em;
    white-space: nowrap;
  }
  .tw-invitation-root .tw-nav-landmark {
    display: flex;
    align-items: center;
  }
  .tw-invitation-root .tw-nav-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.48rem 0.85rem;
    font-size: 0.78rem;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    cursor: pointer;
    background: transparent;
  }
  .tw-invitation-root .tw-nav-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: none;
  }
  .tw-invitation-root .tw-nav-list[data-open="true"] {
    position: absolute;
    top: calc(100% + 1px);
    left: 0;
    right: 0;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    padding: 0.85rem 1.25rem 1.15rem;
    z-index: 32;
  }
  .tw-invitation-root .tw-nav-link {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 0.6rem 0.85rem;
    font-size: 0.8rem;
    font-weight: 500;
    letter-spacing: 0.11em;
    text-transform: uppercase;
    transition: color 160ms ease, background-color 160ms ease, border-color 160ms ease;
  }
  @container tw-page (min-width: 720px) {
    .tw-invitation-root .tw-nav-toggle { display: none; }
    .tw-invitation-root .tw-nav-list,
    .tw-invitation-root .tw-nav-list[data-open="true"] {
      position: static;
      display: flex;
      flex-direction: row;
      align-items: center;
      gap: 0.35rem;
      padding: 0;
      background: transparent;
      border: 0;
      box-shadow: none;
    }
    .tw-invitation-root .tw-nav-link {
      width: auto;
      padding: 0.45rem 0.85rem;
    }
  }

  /* 4. Fluid Editorial Subpage Hero */
  .tw-invitation-root .tw-page-hero {
    padding: 2.5rem 0 2.75rem;
  }
  @container tw-page (min-width: 780px) {
    .tw-invitation-root .tw-page-hero {
      padding: 3.5rem 0;
    }
  }
  .tw-invitation-root .tw-page-hero--embedded {
    padding: 0;
    background: transparent !important;
    border: 0 !important;
  }
  .tw-invitation-root .tw-page-hero-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 1.5rem;
    align-items: center;
  }
  @container tw-page (min-width: 780px) {
    .tw-invitation-root .tw-page-hero:not(.tw-page-hero--embedded) .tw-page-hero-grid {
      grid-template-columns: 1.15fr 0.85fr;
      gap: 3rem;
    }
  }
  .tw-invitation-root .tw-page-hero--embedded .tw-page-hero-grid {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 1.35rem;
  }
  .tw-invitation-root .tw-page-hero--embedded .tw-page-hero-media {
    order: -1;
  }
  .tw-invitation-root .tw-page-hero--embedded .tw-page-hero-img {
    aspect-ratio: 4 / 3;
  }
  .tw-invitation-root .tw-page-hero-copy {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    text-align: left;
  }
  .tw-invitation-root .tw-page-hero-eyebrow {
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    margin-bottom: 0.55rem;
  }
  .tw-invitation-root .tw-page-hero-rule {
    margin-top: 1rem;
    margin-bottom: 1rem;
  }
  .tw-invitation-root .tw-page-hero-desc {
    margin: 0;
    font-size: 0.98rem;
    line-height: 1.7;
    max-width: 36rem;
  }
  .tw-invitation-root .tw-page-hero-media { margin: 0; }
  .tw-invitation-root .tw-page-hero-frame { position: relative; overflow: hidden; }
  .tw-invitation-root .tw-page-hero-img { width: 100%; aspect-ratio: 16 / 10; object-fit: cover; }
  @container tw-page (min-width: 780px) {
    .tw-invitation-root .tw-page-hero-img { aspect-ratio: 4 / 3; }
  }
  .tw-invitation-root .tw-page-hero-caption {
    padding: 0.6rem 0.9rem;
    font-size: 0.74rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  /* 2-Column RSVP Split */
  .tw-invitation-root .tw-rsvp-split {
    display: grid;
    grid-template-columns: 1fr;
    gap: 2.25rem;
    align-items: start;
  }
  @container tw-page (min-width: 840px) {
    .tw-invitation-root .tw-rsvp-split {
      grid-template-columns: 0.86fr 1.14fr;
      gap: 3rem;
    }
    .tw-invitation-root .tw-rsvp-hero-col {
      position: sticky;
      top: 5.25rem;
    }
  }
  .tw-invitation-root .tw-rsvp-form-col .tw-rsvp-form,
  .tw-invitation-root .tw-rsvp-form-col .tw-rsvp-token-notice,
  .tw-invitation-root .tw-rsvp-form-col .tw-rsvp-confirmation {
    max-width: 100%;
    margin: 0;
  }
  .tw-invitation-root .tw-rsvp-salutation {
    margin: 0 0 0.35rem;
    padding-bottom: 0.9rem;
    font-size: 0.92rem;
    line-height: 1.5;
  }

  /* 5. Homepage Featured Event Card */
  .tw-invitation-root .tw-home-events-count {
    margin: 0.55rem 0 0;
    font-size: 0.76rem;
    font-weight: 600;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }
  .tw-invitation-root .tw-home-event-card {
    max-width: 64rem;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 1.35rem;
  }
  .tw-invitation-root .tw-home-event-footer {
    margin-top: 0.5rem;
    padding-top: 1.35rem;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
  }
  @container tw-page (min-width: 640px) {
    .tw-invitation-root .tw-home-event-footer {
      flex-direction: row;
      align-items: center;
    }
  }
  .tw-invitation-root .tw-home-event-footer-copy {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }
  .tw-invitation-root .tw-home-event-footer-copy strong { font-size: 0.95rem; }
  .tw-invitation-root .tw-home-event-footer-copy span { font-size: 0.82rem; }
  .tw-invitation-root .tw-home-events-cta { padding: 0.78rem 1.35rem; white-space: nowrap; }

  /* 6. Dedicated /events Page: Tabs + Venue/Leaflet Map Split + Extended Sub-Blocks */
  .tw-invitation-root .tw-events-detail-section { padding-top: 2.5rem; }
  .tw-invitation-root .tw-occasion-tabs { display: flex; flex-direction: column; gap: 1.75rem; }
  .tw-invitation-root .tw-occasion-tabs-list {
    position: relative;
    display: flex;
    flex-direction: row;
    align-items: stretch;
    gap: 0.65rem;
    overflow-x: auto;
    scrollbar-width: none;
    scroll-snap-type: inline proximity;
    padding-bottom: 0.35rem;
  }
  .tw-invitation-root .tw-occasion-tabs-list::-webkit-scrollbar { display: none; }
  @container tw-page (min-width: 720px) {
    .tw-invitation-root .tw-occasion-tabs-list { justify-content: center; gap: 0.85rem; }
  }
  .tw-invitation-root .tw-occasion-tab {
    position: relative;
    z-index: 1;
    flex: none;
    scroll-snap-align: start;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.2rem;
    padding: 0.85rem 1.25rem;
    text-align: left;
    cursor: pointer;
    background: transparent;
    transition: color 160ms ease, background-color 160ms ease, border-color 160ms ease;
  }
  .tw-invitation-root .tw-occasion-tab-title { font-size: 0.95rem; font-weight: 600; white-space: nowrap; }
  .tw-invitation-root .tw-occasion-tab-meta { font-size: 0.72rem; letter-spacing: 0.08em; text-transform: uppercase; white-space: nowrap; }
  .tw-invitation-root .tw-occasion-panels { display: grid; }
  .tw-invitation-root .tw-occasion-panel { grid-area: 1 / 1; padding: 0; border: 0; margin: 0; }
  .tw-invitation-root .tw-occasion-panel-body { display: flex; flex-direction: column; gap: 1.75rem; }
  .tw-invitation-root .tw-occasion-venue-grid { display: grid; grid-template-columns: 1fr; gap: 1.75rem; align-items: stretch; }
  @container tw-page (min-width: 820px) {
    .tw-invitation-root .tw-occasion-venue-grid { grid-template-columns: 1.05fr 0.95fr; gap: 2.25rem; }
  }
  .tw-invitation-root .tw-occasion-venue-info { display: flex; flex-direction: column; }
  .tw-invitation-root .tw-occasion-venue-map { display: flex; flex-direction: column; }

  /* Open-Source Interactive Leaflet Map */
  .tw-invitation-root .tw-venue-map {
    position: relative;
    isolation: isolate;
    z-index: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    height: 100%;
    min-height: 250px;
  }
  .tw-invitation-root .tw-venue-map-canvas { width: 100%; flex: 1 1 220px; min-height: 220px; }
  .tw-invitation-root .tw-map-pin-wrapper { background: transparent; border: 0; }
  .tw-invitation-root .tw-map-pin { display: block; width: 20px; height: 20px; border-radius: 999px; border: 3px solid #ffffff; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35); }
  .tw-invitation-root .tw-venue-map-bar { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.65rem 0.9rem; font-size: 0.78rem; }
  .tw-invitation-root .tw-venue-map-caption { display: inline-flex; align-items: center; gap: 0.4rem; font-weight: 500; overflow: hidden; }
  .tw-invitation-root .tw-venue-map-caption span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tw-invitation-root .tw-venue-map-ext { display: inline-flex; align-items: center; gap: 0.3rem; font-weight: 600; white-space: nowrap; flex-shrink: 0; }

  .tw-invitation-root .tw-occasion-subtitle { margin: 0 0 1.25rem; font-size: 0.95rem; line-height: 1.55; }
  .tw-invitation-root .tw-copy-inline-btn {
    margin-top: 0.5rem;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.25rem 0;
    font-size: 0.74rem;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    background: transparent;
    border: 0;
    text-decoration: underline;
    text-underline-offset: 4px;
    cursor: pointer;
  }

  /* Extended Event Sub-Blocks */
  .tw-invitation-root .tw-occasion-blocks { display: flex; flex-direction: column; gap: 1.5rem; }
  .tw-invitation-root .tw-occasion-split { display: grid; grid-template-columns: 1fr; gap: 1.5rem; }
  @container tw-page (min-width: 780px) {
    .tw-invitation-root .tw-occasion-split { grid-template-columns: 1.15fr 0.85fr; align-items: start; }
  }
  .tw-invitation-root .tw-occasion-block { display: flex; flex-direction: column; gap: 1.15rem; }
  .tw-invitation-root .tw-block-header { display: flex; align-items: center; gap: 0.6rem; }
  .tw-invitation-root .tw-block-title { margin: 0; }

  /* Rundown */
  .tw-invitation-root .tw-rundown-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.9rem; }
  .tw-invitation-root .tw-rundown-item { display: grid; grid-template-columns: 1fr; gap: 0.25rem 1rem; }
  @container tw-page (min-width: 520px) {
    .tw-invitation-root .tw-rundown-item { grid-template-columns: 7.75rem 1fr; align-items: baseline; }
  }
  .tw-invitation-root .tw-rundown-time { font-size: 0.78rem; font-weight: 600; font-variant-numeric: tabular-nums; letter-spacing: 0.04em; white-space: nowrap; }
  .tw-invitation-root .tw-rundown-title { display: block; font-size: 0.94rem; font-weight: 600; line-height: 1.35; }
  .tw-invitation-root .tw-rundown-desc { margin: 0.2rem 0 0; font-size: 0.85rem; line-height: 1.55; }

  /* Information Notes */
  .tw-invitation-root .tw-info-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 1rem; }
  .tw-invitation-root .tw-info-title { display: block; font-size: 0.9rem; font-weight: 600; margin-bottom: 0.2rem; }
  .tw-invitation-root .tw-info-body { margin: 0; font-size: 0.86rem; line-height: 1.6; }

  /* Dress Code */
  .tw-invitation-root .tw-dresscode-summary { margin: 0; font-size: 0.95rem; line-height: 1.6; }
  .tw-invitation-root .tw-dresscode-palette { display: flex; flex-wrap: wrap; gap: 0.75rem 1.25rem; }
  .tw-invitation-root .tw-swatch { display: inline-flex; align-items: center; gap: 0.5rem; }
  .tw-invitation-root .tw-swatch-chip { width: 1.45rem; height: 1.45rem; flex-shrink: 0; border: 1px solid rgba(0, 0, 0, 0.16); }
  .tw-invitation-root .tw-swatch-label { font-size: 0.78rem; font-weight: 500; }
  .tw-invitation-root .tw-dresscode-guides { display: grid; grid-template-columns: 1fr; gap: 1.5rem; }
  @container tw-page (min-width: 720px) {
    .tw-invitation-root .tw-dresscode-guides { grid-template-columns: 1fr 1fr; }
  }
  .tw-invitation-root .tw-dresscode-guide { display: flex; flex-direction: column; gap: 0.75rem; }
  .tw-invitation-root .tw-dresscode-guide-title { margin: 0; font-size: 0.76rem; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase; }
  .tw-invitation-root .tw-dresscode-desc { margin: 0; font-size: 0.86rem; line-height: 1.58; }
  .tw-invitation-root .tw-dresscode-photos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.6rem; margin-top: 0.25rem; }
  .tw-invitation-root .tw-dresscode-photo { margin: 0; display: flex; flex-direction: column; gap: 0.35rem; }
  .tw-invitation-root .tw-dresscode-img { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; }
  .tw-invitation-root .tw-dresscode-caption { font-size: 0.7rem; line-height: 1.3; }

  /* Getting There */
  .tw-invitation-root .tw-travel-grid { display: grid; grid-template-columns: 1fr; gap: 1rem; }
  @container tw-page (min-width: 680px) {
    .tw-invitation-root .tw-travel-grid { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
  }
  .tw-invitation-root .tw-travel-card { display: flex; flex-direction: column; gap: 0.45rem; }
  .tw-invitation-root .tw-travel-category { display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.68rem; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; }
  .tw-invitation-root .tw-travel-title { margin: 0; font-size: 0.95rem; font-weight: 600; line-height: 1.35; }
  .tw-invitation-root .tw-travel-desc { margin: 0; font-size: 0.85rem; line-height: 1.58; flex: 1 1 auto; }
  .tw-invitation-root .tw-travel-link { margin-top: 0.35rem; display: inline-flex; align-items: center; gap: 0.35rem; font-size: 0.78rem; font-weight: 600; letter-spacing: 0.06em; }

  /* 7. Gifts Page (Zero pill spam, calm typographic hierarchy) */
  .tw-invitation-root .tw-gifts-chapters { display: flex; flex-direction: column; gap: 2.75rem; }
  .tw-invitation-root .tw-gift-chapter { display: flex; flex-direction: column; gap: 1.25rem; }
  .tw-invitation-root .tw-gift-chapter-head { display: flex; flex-direction: column; gap: 0.35rem; }
  .tw-invitation-root .tw-gift-chapter-sub { margin: 0; font-size: 0.9rem; line-height: 1.55; }
  .tw-invitation-root .tw-bank-cards-grid { display: grid; grid-template-columns: 1fr; gap: 1rem; }
  @container tw-page (min-width: 680px) {
    .tw-invitation-root .tw-bank-cards-grid { grid-template-columns: 1fr 1fr; }
  }
  .tw-invitation-root .tw-bank-card { display: flex; flex-direction: column; gap: 0.95rem; padding: 1.45rem; }
  .tw-invitation-root .tw-bank-card-top { display: flex; align-items: center; gap: 0.65rem; }
  .tw-invitation-root .tw-bank-emblem { display: inline-flex; align-items: center; justify-content: center; padding: 0.22rem 0.55rem; font-size: 0.68rem; font-weight: 700; letter-spacing: 0.12em; border-radius: 3px; }
  .tw-invitation-root .tw-bank-label { font-size: 0.85rem; font-weight: 500; }
  .tw-invitation-root .tw-bank-card .tw-bank-account { margin: 0; font-size: clamp(1.35rem, 3.6cqi, 1.75rem); font-weight: 600; letter-spacing: 0.05em; }
  .tw-invitation-root .tw-bank-card-bottom { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding-top: 0.85rem; }

  /* Full-Width Balanced QRIS Companion Card */
  .tw-invitation-root .tw-qris-feature-card { display: grid; grid-template-columns: 1fr; gap: 1.5rem; align-items: center; padding: 1.5rem; }
  @container tw-page (min-width: 640px) {
    .tw-invitation-root .tw-qris-feature-card { grid-template-columns: 11.5rem 1fr; gap: 2rem; padding: 1.75rem 2rem; }
  }
  .tw-invitation-root .tw-qris-visual { display: flex; justify-content: center; }
  .tw-invitation-root .tw-qris-feature-card .tw-qris-code { width: 10.5rem; height: 10.5rem; padding: 0.75rem; background: #ffffff; color: #111111; border-radius: 0.5rem; margin: 0; }
  .tw-invitation-root .tw-qris-details { display: flex; flex-direction: column; align-items: flex-start; gap: 0.55rem; }
  .tw-invitation-root .tw-qris-kicker { display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.72rem; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; }
  .tw-invitation-root .tw-qris-heading { margin: 0; font-size: 1.15rem; font-weight: 500; line-height: 1.35; }
  .tw-invitation-root .tw-qris-supported { margin: 0; font-size: 0.86rem; line-height: 1.55; }
  .tw-invitation-root .tw-qris-save-btn { margin-top: 0.35rem; padding: 0.55rem 1.05rem; font-size: 0.8rem; }

  /* Physical Gift Delivery Strip */
  .tw-invitation-root .tw-delivery-strip { display: flex; flex-direction: column; align-items: flex-start; gap: 1rem; padding: 1.4rem 1.5rem; }
  @container tw-page (min-width: 680px) {
    .tw-invitation-root .tw-delivery-strip { flex-direction: row; align-items: center; justify-content: space-between; gap: 1.5rem; }
  }
  .tw-invitation-root .tw-delivery-icon-wrap { width: 2.75rem; height: 2.75rem; border-radius: 999px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .tw-invitation-root .tw-delivery-content { flex: 1 1 auto; display: flex; flex-direction: column; gap: 0.2rem; }
  .tw-invitation-root .tw-delivery-eyebrow { font-size: 0.68rem; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase; }
  .tw-invitation-root .tw-delivery-recipient { font-size: 0.98rem; font-weight: 600; }
  .tw-invitation-root .tw-delivery-address { margin: 0; font-size: 0.86rem; line-height: 1.55; }

  /* Our Home Wishlist — Clean Editorial Filter Strip + Crisp Photography */
  .tw-invitation-root .tw-wishlist-section { display: flex; flex-direction: column; gap: 1.35rem; }
  .tw-invitation-root .tw-wishlist-header { display: flex; flex-direction: column; gap: 1rem; }
  .tw-invitation-root .tw-wishlist-filters {
    display: flex;
    flex-wrap: nowrap;
    gap: 1.15rem;
    overflow-x: auto;
    scrollbar-width: none;
    padding-bottom: 0.55rem;
  }
  .tw-invitation-root .tw-wishlist-filters::-webkit-scrollbar { display: none; }
  @container tw-page (min-width: 720px) {
    .tw-invitation-root .tw-wishlist-filters { flex-wrap: wrap; overflow-x: visible; gap: 1.5rem; }
  }
  .tw-invitation-root .tw-filter-tab {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.35rem 0;
    font-size: 0.82rem;
    font-weight: 500;
    letter-spacing: 0.04em;
    white-space: nowrap;
    cursor: pointer;
    background: transparent;
    border: 0;
    border-bottom: 2px solid transparent;
    transition: color 150ms ease, border-color 150ms ease;
  }
  .tw-invitation-root .tw-filter-count { font-size: 0.74rem; font-variant-numeric: tabular-nums; opacity: 0.7; }

  .tw-invitation-root .tw-wishlist-grid { display: grid; grid-template-columns: 1fr; gap: 0.9rem; }
  @container tw-page (min-width: 640px) {
    .tw-invitation-root .tw-wishlist-grid { grid-template-columns: repeat(2, 1fr); gap: 1.15rem; }
  }
  @container tw-page (min-width: 920px) {
    .tw-invitation-root .tw-wishlist-grid { grid-template-columns: repeat(3, 1fr); gap: 1.25rem; }
  }
  .tw-invitation-root .tw-wishlist-card { display: grid; grid-template-columns: 6.25rem 1fr; overflow: hidden; transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1); }
  .tw-invitation-root .tw-wishlist-media { position: relative; overflow: hidden; }
  .tw-invitation-root .tw-wishlist-img { width: 100%; height: 100%; min-height: 7.5rem; object-fit: cover; }
  .tw-invitation-root .tw-wishlist-body { display: flex; flex-direction: column; gap: 0.35rem; padding: 0.85rem 1rem; }
  @container tw-page (min-width: 640px) {
    .tw-invitation-root .tw-wishlist-card { display: flex; flex-direction: column; }
    .tw-invitation-root .tw-wishlist-card:hover { transform: translateY(-2px); }
    .tw-invitation-root .tw-wishlist-img { aspect-ratio: 4 / 3; height: auto; min-height: 0; }
    .tw-invitation-root .tw-wishlist-body { flex: 1 1 auto; gap: 0.45rem; padding: 1.15rem 1.2rem 1.25rem; }
  }
  .tw-invitation-root .tw-wishlist-meta-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.35rem 0.6rem; }
  .tw-invitation-root .tw-wishlist-store { font-size: 0.68rem; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; }
  .tw-invitation-root .tw-wishlist-price { font-size: 0.76rem; font-weight: 600; font-variant-numeric: tabular-nums; }
  .tw-invitation-root .tw-wishlist-card-title { margin: 0; font-size: 0.98rem; font-weight: 600; line-height: 1.32; }
  .tw-invitation-root .tw-wishlist-card-note { margin: 0; font-size: 0.82rem; line-height: 1.5; flex: 1 1 auto; }
  .tw-invitation-root .tw-wishlist-link { margin-top: 0.35rem; display: inline-flex; align-items: center; gap: 0.35rem; font-size: 0.78rem; font-weight: 600; letter-spacing: 0.05em; }
  .tw-invitation-root .tw-wishlist-more-wrap { display: flex; justify-content: center; margin-top: 0.35rem; }
  .tw-invitation-root .tw-wishlist-more-btn { padding: 0.78rem 1.75rem; }

  /* 8. RSVP & FAQ Dedicated Subpages */
  .tw-invitation-root .tw-rsvp-token-notice { max-width: 34rem; margin: 0 auto; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 1rem; padding: 2.5rem 1.75rem; }
  .tw-invitation-root .tw-notice-icon { width: 3rem; height: 3rem; border-radius: 999px; display: flex; align-items: center; justify-content: center; }
  .tw-invitation-root .tw-notice-title { margin: 0; font-size: 1.35rem; font-weight: 500; }
  .tw-invitation-root .tw-notice-copy { margin: 0; font-size: 0.92rem; line-height: 1.65; }
  .tw-invitation-root .tw-rsvp-occ-info { display: flex; flex-direction: column; gap: 0.2rem; }
  .tw-invitation-root .tw-rsvp-occ-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; }

  /* FAQ Accordion */
  .tw-invitation-root .tw-faq-groups { max-width: 52rem; margin: 0 auto; display: flex; flex-direction: column; gap: 2.25rem; }
  .tw-invitation-root .tw-faq-group { display: flex; flex-direction: column; gap: 0.9rem; }
  .tw-invitation-root .tw-faq-category-header { display: flex; align-items: center; gap: 0.55rem; }
  .tw-invitation-root .tw-faq-category-title { margin: 0; font-size: 0.78rem; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase; }
  .tw-invitation-root .tw-faq-accordion { display: flex; flex-direction: column; gap: 0.65rem; }
  .tw-invitation-root .tw-faq-header { margin: 0; }
  .tw-invitation-root .tw-faq-trigger { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1.05rem 1.25rem; text-align: left; background: transparent; border: 0; cursor: pointer; }
  .tw-invitation-root .tw-faq-question-wrap { display: flex; flex-direction: column; align-items: flex-start; gap: 0.2rem; }
  .tw-invitation-root .tw-faq-scope-note { font-size: 0.68rem; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; opacity: 0.75; }
  .tw-invitation-root .tw-faq-question { font-size: 0.98rem; font-weight: 600; line-height: 1.4; }
  .tw-invitation-root .tw-faq-chevron { flex-shrink: 0; transition: transform 200ms cubic-bezier(0.16, 1, 0.3, 1); }
  .tw-invitation-root .tw-faq-trigger[data-open] .tw-faq-chevron { transform: rotate(180deg); }
  .tw-invitation-root .tw-faq-panel { height: var(--accordion-panel-height); overflow: hidden; transition: height 200ms cubic-bezier(0.16, 1, 0.3, 1); }
  .tw-invitation-root .tw-faq-panel[data-starting-style],
  .tw-invitation-root .tw-faq-panel[data-ending-style] { height: 0; }
  .tw-invitation-root .tw-faq-answer { padding: 0 1.25rem 1.15rem; font-size: 0.9rem; line-height: 1.65; }
  .tw-invitation-root .tw-faq-answer p { margin: 0; }
  @media (prefers-reduced-motion: reduce) {
    .tw-invitation-root .tw-faq-chevron,
    .tw-invitation-root .tw-faq-panel,
    .tw-invitation-root .tw-wishlist-card { transition: none; }
  }
`;

/* =========================================================================
 * VARIANT A EXTENSION: BOTANICAL SAGE
 * ========================================================================= */
export const EXTENDED_THEME_A = `
  .tw-invitation-root { --tw-logo-color: #4a5d4e; }
  .tw-invitation-root .tw-cover { --tw-logo-color: #f4f7f4; }
  .tw-invitation-root .tw-guest-kicker { color: #4a5d4e; }
  .tw-invitation-root .tw-occasion-kicker { color: #4a5d4e; }

  /* Photographic Opening Cover */
  .tw-invitation-root .tw-cover-scrim { background: linear-gradient(180deg, rgba(24, 34, 26, 0.52) 0%, rgba(24, 34, 26, 0.72) 100%); backdrop-filter: blur(2px); }
  .tw-invitation-root .tw-cover-inner { background: rgba(24, 34, 26, 0.42); border: 1px solid rgba(216, 227, 218, 0.35); border-radius: 1.5rem; backdrop-filter: blur(10px); color: #f4f7f4; }
  .tw-invitation-root .tw-cover-eyebrow { color: #d8e3da; }
  .tw-invitation-root .tw-cover-names { font-family: 'Cormorant Garamond', serif; font-size: clamp(2.5rem, 8cqi, 3.8rem); font-weight: 400; color: #ffffff; }
  .tw-invitation-root .tw-cover-names .tw-ampersand { color: #c5a880; }
  .tw-invitation-root .tw-cover-meta { color: #d8e3da; }
  .tw-invitation-root .tw-cover-guest { background: rgba(255, 255, 255, 0.12); border-radius: 0.85rem; border: 1px solid rgba(216, 227, 218, 0.25); }
  .tw-invitation-root .tw-cover-guest-label { color: #d8e3da; }
  .tw-invitation-root .tw-cover-guest-name { font-family: 'Cormorant Garamond', serif; font-size: 1.25rem; color: #ffffff; }
  .tw-invitation-root .tw-cover-cta { background: #f4f7f4; color: #243026; border-color: #f4f7f4; }

  /* Shared Navbar */
  .tw-invitation-root .tw-nav { background: rgba(244, 247, 244, 0.94); backdrop-filter: blur(10px); border-bottom: 1px solid rgba(74, 93, 78, 0.14); }
  .tw-invitation-root .tw-nav-brand-text { font-family: 'Cormorant Garamond', serif; font-size: 1.15rem; font-weight: 600; color: #243026; }
  .tw-invitation-root .tw-nav-toggle { border: 1px solid rgba(74, 93, 78, 0.28); border-radius: 6px; color: #243026; }
  .tw-invitation-root .tw-nav-list[data-open="true"] { background: #f4f7f4; border-bottom: 1px solid rgba(74, 93, 78, 0.16); box-shadow: 0 14px 32px -12px rgba(36, 48, 38, 0.14); }
  .tw-invitation-root .tw-nav-link { color: #5c6b5e; border-radius: 6px; }
  .tw-invitation-root .tw-nav-link:hover { color: #243026; background: rgba(74, 93, 78, 0.06); }
  .tw-invitation-root .tw-nav-link[aria-current="page"] { color: #1d281f; font-weight: 700; background: rgba(74, 93, 78, 0.12); }
  @container tw-page (min-width: 720px) {
    .tw-invitation-root .tw-nav-link--cta { border: 1px solid rgba(74, 93, 78, 0.35); color: #243026; }
    .tw-invitation-root .tw-nav-link--cta[aria-current="page"] { background: #4a5d4e; color: #ffffff; border-color: #4a5d4e; }
  }

  /* Subpage Editorial Hero */
  .tw-invitation-root .tw-page-hero { background: linear-gradient(180deg, #e9f0e9 0%, #f4f7f4 100%); border-bottom: 1px solid rgba(74, 93, 78, 0.12); }
  .tw-invitation-root .tw-page-hero-eyebrow { color: #4a5d4e; }
  .tw-invitation-root .tw-page-hero-desc { color: #455447; }
  .tw-invitation-root .tw-page-hero-frame { border-radius: 1.25rem; border: 1px solid rgba(74, 93, 78, 0.16); background: #ffffff; box-shadow: 0 18px 42px -22px rgba(36, 48, 38, 0.22); }
  .tw-invitation-root .tw-page-hero-caption { background: #ffffff; color: #5c6b5e; }

  /* Homepage Event Card */
  .tw-invitation-root .tw-home-events-count { color: #4a5d4e; }
  .tw-invitation-root .tw-home-event-card { background: #ffffff; border: 1px solid rgba(74, 93, 78, 0.14); border-radius: 1.35rem; padding: 2rem; box-shadow: 0 16px 38px -22px rgba(36, 48, 38, 0.16); }
  .tw-invitation-root .tw-home-event-footer { border-top: 1px dashed rgba(74, 93, 78, 0.22); }
  .tw-invitation-root .tw-home-event-footer-copy strong { color: #243026; }
  .tw-invitation-root .tw-home-event-footer-copy span { color: #5c6b5e; }

  /* Events Page */
  .tw-invitation-root .tw-occasion-tabs-list { border-bottom: 1px solid rgba(74, 93, 78, 0.16); padding-bottom: 0.65rem; }
  .tw-invitation-root .tw-occasion-tab { border: 1px solid rgba(74, 93, 78, 0.16); border-radius: 0.85rem; background: #ffffff; color: #455447; }
  .tw-invitation-root .tw-occasion-tab[data-selected] { background: #4a5d4e; border-color: #4a5d4e; color: #ffffff; }
  .tw-invitation-root .tw-occasion-tab-title { font-family: 'Cormorant Garamond', serif; font-size: 1.12rem; font-weight: 600; }
  .tw-invitation-root .tw-occasion-tab-meta { color: #5c6b5e; }
  .tw-invitation-root .tw-occasion-tab[data-selected] .tw-occasion-tab-meta { color: #d8e3da; }
  .tw-invitation-root .tw-occasion-venue { background: #ffffff; border: 1px solid rgba(74, 93, 78, 0.14); border-radius: 1.25rem; padding: 1.85rem; box-shadow: 0 12px 32px -18px rgba(36, 48, 38, 0.12); }
  .tw-invitation-root .tw-venue-map { border-radius: 1rem; border: 1px solid rgba(74, 93, 78, 0.18); background: #edf2ed; }
  .tw-invitation-root .tw-venue-map-canvas .leaflet-tile-pane { filter: saturate(0.82) contrast(0.96); }
  .tw-invitation-root .tw-map-pin { background: #4a5d4e; }
  .tw-invitation-root .tw-venue-map-bar { background: #f4f7f4; border-top: 1px solid rgba(74, 93, 78, 0.14); color: #243026; }
  .tw-invitation-root .tw-venue-map-ext { color: #4a5d4e; }
  .tw-invitation-root .tw-occasion-subtitle { color: #455447; }
  .tw-invitation-root .tw-copy-inline-btn { color: #4a5d4e; }
  .tw-invitation-root .tw-occasion-block { background: #ffffff; border: 1px solid rgba(74, 93, 78, 0.12); border-radius: 1.15rem; padding: 1.65rem; }
  .tw-invitation-root .tw-block-icon { color: #4a5d4e; }
  .tw-invitation-root .tw-block-title { font-family: 'Cormorant Garamond', serif; font-size: 1.5rem; font-weight: 500; color: #243026; }
  .tw-invitation-root .tw-rundown-item { padding-bottom: 0.85rem; border-bottom: 1px dashed rgba(74, 93, 78, 0.16); }
  .tw-invitation-root .tw-rundown-item:last-child { padding-bottom: 0; border-bottom: 0; }
  .tw-invitation-root .tw-rundown-time { color: #4a5d4e; }
  .tw-invitation-root .tw-rundown-title { color: #243026; }
  .tw-invitation-root .tw-rundown-desc { color: #5c6b5e; }
  .tw-invitation-root .tw-info-item { background: #f4f7f4; border-radius: 0.85rem; padding: 0.95rem 1.05rem; }
  .tw-invitation-root .tw-info-title { color: #243026; }
  .tw-invitation-root .tw-info-body { color: #455447; }
  .tw-invitation-root .tw-dresscode-summary { color: #455447; }
  .tw-invitation-root .tw-swatch-chip { border-radius: 999px; }
  .tw-invitation-root .tw-swatch-label { color: #455447; }
  .tw-invitation-root .tw-dresscode-guide { background: #f4f7f4; border-radius: 0.95rem; padding: 1.25rem; }
  .tw-invitation-root .tw-dresscode-guide-title { color: #4a5d4e; }
  .tw-invitation-root .tw-dresscode-desc { color: #455447; }
  .tw-invitation-root .tw-dresscode-img { border-radius: 0.65rem; }
  .tw-invitation-root .tw-dresscode-caption { color: #5c6b5e; }
  .tw-invitation-root .tw-travel-card { background: #f4f7f4; border: 1px solid rgba(74, 93, 78, 0.12); border-radius: 0.95rem; padding: 1.15rem; }
  .tw-invitation-root .tw-travel-category { color: #4a5d4e; }
  .tw-invitation-root .tw-travel-title { color: #243026; }
  .tw-invitation-root .tw-travel-desc { color: #455447; }
  .tw-invitation-root .tw-travel-link { color: #4a5d4e; text-decoration: underline; text-underline-offset: 3px; }

  /* Gifts Page */
  .tw-invitation-root .tw-gift-chapter-sub { color: #5c6b5e; }
  .tw-invitation-root .tw-bank-card { background: #ffffff; border: 1px solid rgba(74, 93, 78, 0.15); border-radius: 1.15rem; box-shadow: 0 10px 26px -18px rgba(36, 48, 38, 0.14); }
  .tw-invitation-root .tw-bank-emblem { background: #4a5d4e; color: #ffffff; }
  .tw-invitation-root .tw-bank-label { color: #5c6b5e; }
  .tw-invitation-root .tw-bank-card-bottom { border-top: 1px dashed rgba(74, 93, 78, 0.16); }
  .tw-invitation-root .tw-qris-feature-card { background: #ffffff; border: 1px solid rgba(74, 93, 78, 0.15); border-radius: 1.2rem; }
  .tw-invitation-root .tw-qris-kicker { color: #4a5d4e; }
  .tw-invitation-root .tw-qris-heading { font-family: 'Cormorant Garamond', serif; font-size: 1.45rem; color: #243026; }
  .tw-invitation-root .tw-qris-supported { color: #5c6b5e; }
  .tw-invitation-root .tw-delivery-strip { background: #ffffff; border: 1px solid rgba(74, 93, 78, 0.15); border-radius: 1.15rem; }
  .tw-invitation-root .tw-delivery-icon-wrap { background: #edf2ed; color: #4a5d4e; }
  .tw-invitation-root .tw-delivery-eyebrow { color: #4a5d4e; }
  .tw-invitation-root .tw-delivery-recipient { color: #243026; }
  .tw-invitation-root .tw-delivery-address { color: #455447; }
  .tw-invitation-root .tw-wishlist-filters { border-bottom: 1px solid rgba(74, 93, 78, 0.16); }
  .tw-invitation-root .tw-filter-tab { color: #5c6b5e; }
  .tw-invitation-root .tw-filter-tab:hover { color: #243026; }
  .tw-invitation-root .tw-filter-tab[data-active="true"] { color: #243026; font-weight: 600; border-bottom-color: #4a5d4e; }
  .tw-invitation-root .tw-wishlist-card { background: #ffffff; border: 1px solid rgba(74, 93, 78, 0.14); border-radius: 1.05rem; box-shadow: 0 10px 24px -18px rgba(36, 48, 38, 0.15); }
  .tw-invitation-root .tw-wishlist-store { color: #4a5d4e; }
  .tw-invitation-root .tw-wishlist-price { color: #243026; }
  .tw-invitation-root .tw-wishlist-card-title { font-family: 'Cormorant Garamond', serif; font-size: 1.2rem; color: #243026; }
  .tw-invitation-root .tw-wishlist-card-note { color: #5c6b5e; }
  .tw-invitation-root .tw-wishlist-link { color: #4a5d4e; }

  /* RSVP & FAQ */
  .tw-invitation-root .tw-rsvp-salutation { color: #455447; border-bottom: 1px dashed rgba(74, 93, 78, 0.18); }
  .tw-invitation-root .tw-rsvp-salutation strong { color: #243026; }
  .tw-invitation-root .tw-rsvp-token-notice { background: #ffffff; border: 1px solid rgba(74, 93, 78, 0.16); border-radius: 1.25rem; }
  .tw-invitation-root .tw-notice-icon { background: #edf2ed; color: #4a5d4e; }
  .tw-invitation-root .tw-notice-title { font-family: 'Cormorant Garamond', serif; font-size: 1.65rem; color: #243026; }
  .tw-invitation-root .tw-notice-copy { color: #455447; }
  .tw-invitation-root .tw-faq { background-color: #f4f7f4; }
  .tw-invitation-root .tw-faq-category-title { color: #4a5d4e; }
  .tw-invitation-root .tw-faq-item { background: #ffffff; border: 1px solid rgba(74, 93, 78, 0.14); border-radius: 0.95rem; overflow: hidden; }
  .tw-invitation-root .tw-faq-scope-note { color: #4a5d4e; }
  .tw-invitation-root .tw-faq-question { color: #243026; }
  .tw-invitation-root .tw-faq-chevron { color: #4a5d4e; }
  .tw-invitation-root .tw-faq-answer { color: #455447; }
`;

/* =========================================================================
 * VARIANT B EXTENSION: WARM CHAMPAGNE CELEBRATION
 * ========================================================================= */
export const EXTENDED_THEME_B = `
  .tw-invitation-root { --tw-logo-color: #62452d; }
  .tw-invitation-root .tw-cover { --tw-logo-color: #fff8f5; }
  .tw-invitation-root .tw-guest-kicker { color: #9c7248; }
  .tw-invitation-root .tw-occasion-kicker { color: #9c7248; }

  /* Photographic Opening Cover */
  .tw-invitation-root .tw-cover-scrim { background: linear-gradient(180deg, rgba(44, 28, 16, 0.48) 0%, rgba(32, 20, 12, 0.74) 100%); backdrop-filter: blur(2px); }
  .tw-invitation-root .tw-cover-inner { background: rgba(44, 28, 16, 0.44); border: 1px solid rgba(235, 192, 126, 0.55); border-radius: 1.5rem; backdrop-filter: blur(10px); color: #fff8f5; }
  .tw-invitation-root .tw-cover-eyebrow { color: #ffdcc3; }
  .tw-invitation-root .tw-cover-names { font-family: 'Playfair Display', serif; font-size: clamp(2.35rem, 7.5cqi, 3.5rem); font-weight: 400; color: #ffffff; }
  .tw-invitation-root .tw-cover-names .tw-ampersand { color: #ebc07e; }
  .tw-invitation-root .tw-cover-meta { color: #ffdcc3; }
  .tw-invitation-root .tw-cover-guest { background: rgba(255, 248, 245, 0.12); border-radius: 1rem; border: 1px solid rgba(235, 192, 126, 0.4); }
  .tw-invitation-root .tw-cover-guest-label { color: #ffdcc3; }
  .tw-invitation-root .tw-cover-guest-name { font-family: 'Playfair Display', serif; font-size: 1.2rem; color: #ffffff; }
  .tw-invitation-root .tw-cover-cta { background: #fff8f5; color: #201b18; border-color: #fff8f5; }

  /* Shared Navbar */
  .tw-invitation-root .tw-nav { background: rgba(255, 248, 245, 0.94); backdrop-filter: blur(10px); border-bottom: 1px solid rgba(235, 192, 126, 0.45); }
  .tw-invitation-root .tw-nav-brand-text { font-family: 'Playfair Display', serif; font-size: 1.05rem; color: #201b18; }
  .tw-invitation-root .tw-nav-toggle { border: 1px solid rgba(98, 69, 45, 0.3); border-radius: 6px; color: #62452d; }
  .tw-invitation-root .tw-nav-list[data-open="true"] { background: #fff8f5; border-bottom: 1px solid rgba(235, 192, 126, 0.55); box-shadow: 0 18px 36px -14px rgba(98, 69, 45, 0.16); }
  .tw-invitation-root .tw-nav-link { color: #7a5c44; border-radius: 6px; }
  .tw-invitation-root .tw-nav-link:hover { background: #fdf1ec; color: #201b18; }
  .tw-invitation-root .tw-nav-link[aria-current="page"] { color: #201b18; font-weight: 700; background: #f3e4d8; }
  @container tw-page (min-width: 720px) {
    .tw-invitation-root .tw-nav-link--cta { border: 1px solid #ebc07e; color: #62452d; }
    .tw-invitation-root .tw-nav-link--cta[aria-current="page"] { background: #62452d; color: #fff8f5; border-color: #62452d; }
  }

  /* Subpage Editorial Hero — Centered Vertical Photo-First Spread */
  .tw-invitation-root .tw-page-hero { background: linear-gradient(180deg, #fbeee7 0%, #fff8f5 100%); border-bottom: 1px solid rgba(235, 192, 126, 0.38); }
  .tw-invitation-root .tw-page-hero:not(.tw-page-hero--embedded) .tw-page-hero-grid { display: flex; flex-direction: column; align-items: center; gap: 1.75rem; max-width: 46rem; margin: 0 auto; }
  .tw-invitation-root .tw-page-hero:not(.tw-page-hero--embedded) .tw-page-hero-media { order: -1; width: 100%; }
  .tw-invitation-root .tw-page-hero:not(.tw-page-hero--embedded) .tw-page-hero-img { aspect-ratio: 16 / 9; }
  .tw-invitation-root .tw-page-hero:not(.tw-page-hero--embedded) .tw-page-hero-copy { align-items: center; text-align: center; }
  .tw-invitation-root .tw-page-hero-eyebrow { color: #9c7248; }
  .tw-invitation-root .tw-page-hero-desc { color: #4f453d; }
  .tw-invitation-root .tw-page-hero-frame { border-radius: 1.35rem; border: 1px solid rgba(235, 192, 126, 0.65); background: #ffffff; box-shadow: 0 20px 44px -24px rgba(98, 69, 45, 0.24); }
  .tw-invitation-root .tw-page-hero-caption { background: #ffffff; color: #7a5c44; }

  /* Homepage Event Card */
  .tw-invitation-root .tw-home-events-count { color: #9c7248; }
  .tw-invitation-root .tw-home-event-card { background: #ffffff; border: 1px solid rgba(235, 192, 126, 0.55); border-radius: 1.35rem; padding: 2rem; box-shadow: 0 16px 40px -22px rgba(98, 69, 45, 0.16); }
  .tw-invitation-root .tw-home-event-footer { border-top: 1px solid rgba(235, 192, 126, 0.4); }
  .tw-invitation-root .tw-home-event-footer-copy strong { color: #201b18; }
  .tw-invitation-root .tw-home-event-footer-copy span { color: #615e59; }

  /* Events Page */
  .tw-invitation-root .tw-occasion-tabs-list { border-bottom: 1px solid rgba(235, 192, 126, 0.45); padding-bottom: 0.65rem; }
  .tw-invitation-root .tw-occasion-tab { border: 1px solid rgba(235, 192, 126, 0.55); border-radius: 0.9rem; background: #ffffff; color: #4f453d; }
  .tw-invitation-root .tw-occasion-tab[data-selected] { background: #62452d; border-color: #62452d; color: #fff8f5; }
  .tw-invitation-root .tw-occasion-tab-title { font-family: 'Playfair Display', serif; font-size: 1.05rem; }
  .tw-invitation-root .tw-occasion-tab-meta { color: #7a5c44; }
  .tw-invitation-root .tw-occasion-tab[data-selected] .tw-occasion-tab-meta { color: #ffdcc3; }
  .tw-invitation-root .tw-occasion-venue { background: #ffffff; border: 1px solid rgba(235, 192, 126, 0.55); border-radius: 1.35rem; padding: 1.85rem; }
  .tw-invitation-root .tw-venue-map { border-radius: 1rem; border: 1px solid rgba(235, 192, 126, 0.55); background: #fdf1ec; }
  .tw-invitation-root .tw-venue-map-canvas .leaflet-tile-pane { filter: sepia(0.12) saturate(0.9); }
  .tw-invitation-root .tw-map-pin { background: #62452d; }
  .tw-invitation-root .tw-venue-map-bar { background: #fdf1ec; border-top: 1px solid rgba(235, 192, 126, 0.45); color: #201b18; }
  .tw-invitation-root .tw-venue-map-ext { color: #62452d; }
  .tw-invitation-root .tw-occasion-subtitle { color: #4f453d; font-style: italic; }
  .tw-invitation-root .tw-copy-inline-btn { color: #62452d; }
  .tw-invitation-root .tw-occasion-block { background: #ffffff; border: 1px solid rgba(235, 192, 126, 0.48); border-radius: 1.2rem; padding: 1.65rem; }
  .tw-invitation-root .tw-block-icon { color: #9c7248; }
  .tw-invitation-root .tw-block-title { font-family: 'Playfair Display', serif; font-size: 1.4rem; font-weight: 400; color: #201b18; }
  .tw-invitation-root .tw-rundown-item { padding-bottom: 0.85rem; border-bottom: 1px solid rgba(235, 192, 126, 0.3); }
  .tw-invitation-root .tw-rundown-item:last-child { padding-bottom: 0; border-bottom: 0; }
  .tw-invitation-root .tw-rundown-time { color: #9c7248; }
  .tw-invitation-root .tw-rundown-title { color: #201b18; }
  .tw-invitation-root .tw-rundown-desc { color: #615e59; }
  .tw-invitation-root .tw-info-item { background: #fdf1ec; border-radius: 0.9rem; padding: 1rem 1.1rem; }
  .tw-invitation-root .tw-info-title { color: #201b18; }
  .tw-invitation-root .tw-info-body { color: #4f453d; }
  .tw-invitation-root .tw-dresscode-summary { color: #4f453d; }
  .tw-invitation-root .tw-swatch-chip { border-radius: 999px; box-shadow: inset 0 0 0 2px #ffffff; }
  .tw-invitation-root .tw-swatch-label { color: #4f453d; }
  .tw-invitation-root .tw-dresscode-guide { background: #fdf1ec; border-radius: 1rem; padding: 1.25rem; }
  .tw-invitation-root .tw-dresscode-guide-title { color: #62452d; }
  .tw-invitation-root .tw-dresscode-desc { color: #4f453d; }
  .tw-invitation-root .tw-dresscode-img { border-radius: 0.75rem; }
  .tw-invitation-root .tw-dresscode-caption { color: #7a5c44; }
  .tw-invitation-root .tw-travel-card { background: #fdf1ec; border: 1px solid rgba(235, 192, 126, 0.45); border-radius: 1rem; padding: 1.15rem; }
  .tw-invitation-root .tw-travel-category { color: #9c7248; }
  .tw-invitation-root .tw-travel-title { color: #201b18; }
  .tw-invitation-root .tw-travel-desc { color: #4f453d; }
  .tw-invitation-root .tw-travel-link { color: #62452d; text-decoration: underline; text-underline-offset: 3px; }

  /* Gifts Page */
  .tw-invitation-root .tw-gift-chapter-sub { color: #615e59; }
  .tw-invitation-root .tw-bank-card { background: #ffffff; border: 1px solid rgba(235, 192, 126, 0.55); border-radius: 1.2rem; }
  .tw-invitation-root .tw-bank-emblem { background: #62452d; color: #fff8f5; }
  .tw-invitation-root .tw-bank-label { color: #7a5c44; }
  .tw-invitation-root .tw-bank-card-bottom { border-top: 1px solid rgba(235, 192, 126, 0.35); }
  .tw-invitation-root .tw-qris-feature-card { background: #ffffff; border: 1px solid rgba(235, 192, 126, 0.55); border-radius: 1.25rem; }
  .tw-invitation-root .tw-qris-kicker { color: #9c7248; }
  .tw-invitation-root .tw-qris-heading { font-family: 'Playfair Display', serif; font-size: 1.3rem; color: #201b18; }
  .tw-invitation-root .tw-qris-supported { color: #615e59; }
  .tw-invitation-root .tw-delivery-strip { background: #ffffff; border: 1px solid rgba(235, 192, 126, 0.55); border-radius: 1.2rem; }
  .tw-invitation-root .tw-delivery-icon-wrap { background: #fdf1ec; color: #62452d; }
  .tw-invitation-root .tw-delivery-eyebrow { color: #9c7248; }
  .tw-invitation-root .tw-delivery-recipient { color: #201b18; }
  .tw-invitation-root .tw-delivery-address { color: #4f453d; }
  .tw-invitation-root .tw-wishlist-filters { border-bottom: 1px solid rgba(235, 192, 126, 0.45); }
  .tw-invitation-root .tw-filter-tab { color: #7a5c44; }
  .tw-invitation-root .tw-filter-tab:hover { color: #201b18; }
  .tw-invitation-root .tw-filter-tab[data-active="true"] { color: #201b18; font-weight: 600; border-bottom-color: #62452d; }
  .tw-invitation-root .tw-wishlist-card { background: #ffffff; border: 1px solid rgba(235, 192, 126, 0.55); border-radius: 1.15rem; }
  .tw-invitation-root .tw-wishlist-store { color: #9c7248; }
  .tw-invitation-root .tw-wishlist-price { color: #201b18; }
  .tw-invitation-root .tw-wishlist-card-title { font-family: 'Playfair Display', serif; font-size: 1.12rem; color: #201b18; }
  .tw-invitation-root .tw-wishlist-card-note { color: #615e59; }
  .tw-invitation-root .tw-wishlist-link { color: #62452d; }

  /* RSVP & FAQ */
  .tw-invitation-root .tw-rsvp-salutation { color: #4f453d; border-bottom: 1px solid rgba(235, 192, 126, 0.35); }
  .tw-invitation-root .tw-rsvp-salutation strong { color: #201b18; }
  .tw-invitation-root .tw-rsvp-token-notice { background: #ffffff; border: 1px solid rgba(235, 192, 126, 0.55); border-radius: 1.35rem; }
  .tw-invitation-root .tw-notice-icon { background: #fdf1ec; color: #62452d; }
  .tw-invitation-root .tw-notice-title { font-family: 'Playfair Display', serif; font-size: 1.55rem; color: #201b18; }
  .tw-invitation-root .tw-notice-copy { color: #4f453d; }
  .tw-invitation-root .tw-faq { background-color: #fff8f5; }
  .tw-invitation-root .tw-faq-category-title { color: #62452d; }
  .tw-invitation-root .tw-faq-item { background: #ffffff; border: 1px solid rgba(235, 192, 126, 0.55); border-radius: 1rem; overflow: hidden; }
  .tw-invitation-root .tw-faq-scope-note { color: #9c7248; }
  .tw-invitation-root .tw-faq-question { color: #201b18; }
  .tw-invitation-root .tw-faq-chevron { color: #9c7248; }
  .tw-invitation-root .tw-faq-answer { color: #4f453d; }
`;

/* =========================================================================
 * VARIANT C EXTENSION: MIDNIGHT NAVY & GOLD
 * ========================================================================= */
export const EXTENDED_THEME_C = `
  .tw-invitation-root { --tw-logo-color: #1A2639; }
  .tw-invitation-root .tw-nav,
  .tw-invitation-root .tw-cover,
  .tw-invitation-root .tw-footer { --tw-logo-color: #D4B26E; }
  .tw-invitation-root .tw-guest-kicker { color: #B8924A; }
  .tw-invitation-root .tw-occasion-kicker { color: #B8924A; }

  /* Photographic Opening Cover */
  .tw-invitation-root .tw-cover-scrim { background: linear-gradient(180deg, rgba(16, 25, 39, 0.62) 0%, rgba(12, 19, 30, 0.82) 100%); backdrop-filter: blur(2px); }
  .tw-invitation-root .tw-cover-inner { background: rgba(20, 30, 46, 0.68); border: 1px solid rgba(184, 146, 74, 0.65); border-radius: 6px; backdrop-filter: blur(8px); color: #FAF8F5; }
  .tw-invitation-root .tw-cover-eyebrow { color: #D4B26E; }
  .tw-invitation-root .tw-cover-names { font-family: 'Libre Baskerville', serif; font-size: clamp(2rem, 6.5cqi, 3.1rem); font-weight: 400; color: #FAF8F5; }
  .tw-invitation-root .tw-cover-names .tw-ampersand { color: #D4B26E; }
  .tw-invitation-root .tw-cover-meta { color: #CBD5E1; }
  .tw-invitation-root .tw-cover-guest { background: rgba(250, 248, 245, 0.08); border: 1px solid rgba(184, 146, 74, 0.45); border-radius: 4px; }
  .tw-invitation-root .tw-cover-guest-label { color: #D4B26E; }
  .tw-invitation-root .tw-cover-guest-name { font-family: 'Libre Baskerville', serif; font-size: 1.05rem; color: #FAF8F5; }
  .tw-invitation-root .tw-cover-cta { background: #B8924A; color: #141e2e; border-color: #B8924A; }

  /* Shared Dark Navy Navbar */
  .tw-invitation-root .tw-nav { background: #1A2639; color: #FAF8F5; border-bottom: 1px solid rgba(184, 146, 74, 0.55); }
  .tw-invitation-root .tw-nav-brand-text { font-family: 'Libre Baskerville', serif; font-size: 0.95rem; color: #FAF8F5; }
  .tw-invitation-root .tw-nav-toggle { border: 1px solid rgba(184, 146, 74, 0.55); border-radius: 4px; color: #FAF8F5; }
  .tw-invitation-root .tw-nav-list[data-open="true"] { background: #1A2639; border-bottom: 1px solid rgba(184, 146, 74, 0.55); box-shadow: 0 20px 40px -12px rgba(0, 0, 0, 0.4); }
  .tw-invitation-root .tw-nav-link { color: #CBD5E1; border-radius: 4px; }
  .tw-invitation-root .tw-nav-link:hover { color: #FAF8F5; background: rgba(255, 255, 255, 0.07); }
  .tw-invitation-root .tw-nav-link[aria-current="page"] { color: #D4B26E; font-weight: 700; background: rgba(184, 146, 74, 0.14); }
  @container tw-page (min-width: 720px) {
    .tw-invitation-root .tw-nav-link--cta { border: 1px solid rgba(184, 146, 74, 0.55); color: #D4B26E; }
    .tw-invitation-root .tw-nav-link--cta[aria-current="page"] { background: #B8924A; color: #141e2e; border-color: #B8924A; }
  }

  /* Subpage Editorial Hero — Wide Photo + Overlapping Ivory Card */
  .tw-invitation-root .tw-page-hero { background: #F4F1EC; border-bottom: 1px solid rgba(184, 146, 74, 0.35); }
  .tw-invitation-root .tw-page-hero:not(.tw-page-hero--embedded) .tw-page-hero-grid { display: flex; flex-direction: column; align-items: center; gap: 0; }
  .tw-invitation-root .tw-page-hero:not(.tw-page-hero--embedded) .tw-page-hero-media { order: -1; width: 100%; }
  .tw-invitation-root .tw-page-hero:not(.tw-page-hero--embedded) .tw-page-hero-img { aspect-ratio: 21 / 9; min-height: 12rem; }
  .tw-invitation-root .tw-page-hero:not(.tw-page-hero--embedded) .tw-page-hero-copy {
    position: relative;
    z-index: 2;
    margin-top: -2.75rem;
    background: #FAF8F5;
    border: 1px solid rgba(184, 146, 74, 0.5);
    border-radius: 6px;
    padding: 1.75rem 2rem;
    max-width: 44rem;
    width: calc(100% - 1.5rem);
    align-items: center;
    text-align: center;
    box-shadow: 0 18px 36px -22px rgba(26, 38, 57, 0.25);
  }
  .tw-invitation-root .tw-page-hero-eyebrow { color: #B8924A; }
  .tw-invitation-root .tw-page-hero-desc { color: #4A5568; }
  .tw-invitation-root .tw-page-hero-frame { border-radius: 6px; border: 1px solid rgba(184, 146, 74, 0.55); background: #FFFFFF; }
  .tw-invitation-root .tw-page-hero-caption { background: #1A2639; color: #D4B26E; }
  .tw-invitation-root .tw-page-hero:not(.tw-page-hero--embedded) .tw-page-hero-caption { display: none; }

  /* Homepage Event Card */
  .tw-invitation-root .tw-home-events-count { color: #B8924A; }
  .tw-invitation-root .tw-home-event-card { background: #FFFFFF; border: 1px solid rgba(184, 146, 74, 0.45); border-radius: 6px; padding: 2rem; }
  .tw-invitation-root .tw-home-event-footer { border-top: 1px solid rgba(184, 146, 74, 0.35); }
  .tw-invitation-root .tw-home-event-footer-copy strong { color: #1A2639; }
  .tw-invitation-root .tw-home-event-footer-copy span { color: #4A5568; }

  /* Events Page */
  .tw-invitation-root .tw-occasion-tabs-list { border-bottom: 1px solid rgba(184, 146, 74, 0.35); padding-bottom: 0.6rem; }
  .tw-invitation-root .tw-occasion-tab { border: 1px solid rgba(184, 146, 74, 0.35); border-radius: 4px; background: #FFFFFF; color: #4A5568; }
  .tw-invitation-root .tw-occasion-tab[data-selected] { background: #1A2639; border-color: #1A2639; color: #FAF8F5; }
  .tw-invitation-root .tw-occasion-tab-title { font-family: 'Libre Baskerville', serif; font-size: 0.92rem; }
  .tw-invitation-root .tw-occasion-tab-meta { color: #5C6470; }
  .tw-invitation-root .tw-occasion-tab[data-selected] .tw-occasion-tab-meta { color: #D4B26E; }
  .tw-invitation-root .tw-occasion-venue { background: #FFFFFF; border: 1px solid rgba(184, 146, 74, 0.45); border-radius: 6px; padding: 1.85rem; }
  .tw-invitation-root .tw-venue-map { border-radius: 4px; border: 1px solid rgba(184, 146, 74, 0.48); background: #F4F1EC; }
  .tw-invitation-root .tw-map-pin { background: #1A2639; border-color: #D4B26E; }
  .tw-invitation-root .tw-venue-map-bar { background: #1A2639; color: #FAF8F5; }
  .tw-invitation-root .tw-venue-map-ext { color: #D4B26E; }
  .tw-invitation-root .tw-occasion-subtitle { color: #4A5568; }
  .tw-invitation-root .tw-copy-inline-btn { color: #1A2639; }
  .tw-invitation-root .tw-occasion-block { background: #FFFFFF; border: 1px solid rgba(184, 146, 74, 0.35); border-radius: 6px; padding: 1.65rem; }
  .tw-invitation-root .tw-block-icon { color: #B8924A; }
  .tw-invitation-root .tw-block-title { font-family: 'Libre Baskerville', serif; font-size: 1.2rem; font-weight: 400; color: #1A2639; }
  .tw-invitation-root .tw-rundown-item { padding-bottom: 0.85rem; border-bottom: 1px solid rgba(184, 146, 74, 0.22); }
  .tw-invitation-root .tw-rundown-item:last-child { padding-bottom: 0; border-bottom: 0; }
  .tw-invitation-root .tw-rundown-time { color: #B8924A; }
  .tw-invitation-root .tw-rundown-title { color: #1A2639; }
  .tw-invitation-root .tw-rundown-desc { color: #4A5568; }
  .tw-invitation-root .tw-info-item { background: #FAF8F5; border-left: 3px solid #B8924A; padding: 0.9rem 1rem; }
  .tw-invitation-root .tw-info-title { color: #1A2639; }
  .tw-invitation-root .tw-info-body { color: #4A5568; }
  .tw-invitation-root .tw-dresscode-summary { color: #4A5568; }
  .tw-invitation-root .tw-swatch-chip { border-radius: 3px; }
  .tw-invitation-root .tw-swatch-label { color: #1A2639; }
  .tw-invitation-root .tw-dresscode-guide { background: #FAF8F5; border: 1px solid rgba(184, 146, 74, 0.28); border-radius: 4px; padding: 1.2rem; }
  .tw-invitation-root .tw-dresscode-guide-title { color: #B8924A; }
  .tw-invitation-root .tw-dresscode-desc { color: #4A5568; }
  .tw-invitation-root .tw-dresscode-img { border-radius: 4px; border: 1px solid rgba(184, 146, 74, 0.35); }
  .tw-invitation-root .tw-dresscode-caption { color: #5C6470; }
  .tw-invitation-root .tw-travel-card { background: #FAF8F5; border: 1px solid rgba(184, 146, 74, 0.32); border-radius: 4px; padding: 1.15rem; }
  .tw-invitation-root .tw-travel-category { color: #B8924A; }
  .tw-invitation-root .tw-travel-title { color: #1A2639; }
  .tw-invitation-root .tw-travel-desc { color: #4A5568; }
  .tw-invitation-root .tw-travel-link { color: #1A2639; text-decoration: underline; text-decoration-color: #B8924A; text-underline-offset: 4px; }

  /* Gifts Page */
  .tw-invitation-root .tw-gift-chapter-sub { color: #4A5568; }
  .tw-invitation-root .tw-bank-card { background: #FFFFFF; border: 1px solid rgba(184, 146, 74, 0.45); border-radius: 6px; }
  .tw-invitation-root .tw-bank-emblem { background: #1A2639; color: #D4B26E; }
  .tw-invitation-root .tw-bank-label { color: #5C6470; }
  .tw-invitation-root .tw-bank-card-bottom { border-top: 1px solid rgba(184, 146, 74, 0.25); }
  .tw-invitation-root .tw-qris-feature-card { background: #1A2639; color: #FAF8F5; border: 1px solid rgba(184, 146, 74, 0.6); border-radius: 6px; }
  .tw-invitation-root .tw-qris-kicker { color: #D4B26E; }
  .tw-invitation-root .tw-qris-heading { font-family: 'Libre Baskerville', serif; font-size: 1.2rem; color: #FAF8F5; }
  .tw-invitation-root .tw-qris-supported { color: #CBD5E1; }
  .tw-invitation-root .tw-qris-save-btn { background: transparent; color: #D4B26E; border-color: rgba(184, 146, 74, 0.65); }
  .tw-invitation-root .tw-delivery-strip { background: #FFFFFF; border: 1px solid rgba(184, 146, 74, 0.42); border-radius: 6px; }
  .tw-invitation-root .tw-delivery-icon-wrap { background: #1A2639; color: #D4B26E; }
  .tw-invitation-root .tw-delivery-eyebrow { color: #B8924A; }
  .tw-invitation-root .tw-delivery-recipient { color: #1A2639; }
  .tw-invitation-root .tw-delivery-address { color: #4A5568; }
  .tw-invitation-root .tw-wishlist-filters { border-bottom: 1px solid rgba(184, 146, 74, 0.35); }
  .tw-invitation-root .tw-filter-tab { color: #5C6470; }
  .tw-invitation-root .tw-filter-tab:hover { color: #1A2639; }
  .tw-invitation-root .tw-filter-tab[data-active="true"] { color: #1A2639; font-weight: 700; border-bottom-color: #B8924A; }
  .tw-invitation-root .tw-wishlist-card { background: #FFFFFF; border: 1px solid rgba(184, 146, 74, 0.4); border-radius: 6px; }
  .tw-invitation-root .tw-wishlist-store { color: #B8924A; }
  .tw-invitation-root .tw-wishlist-price { color: #1A2639; }
  .tw-invitation-root .tw-wishlist-card-title { font-family: 'Libre Baskerville', serif; font-size: 0.98rem; color: #1A2639; }
  .tw-invitation-root .tw-wishlist-card-note { color: #5C6470; }
  .tw-invitation-root .tw-wishlist-link { color: #1A2639; }

  /* RSVP & FAQ */
  .tw-invitation-root .tw-rsvp-salutation { color: #4A5568; border-bottom: 1px solid rgba(184, 146, 74, 0.3); }
  .tw-invitation-root .tw-rsvp-salutation strong { color: #1A2639; }
  .tw-invitation-root .tw-rsvp-token-notice { background: #FFFFFF; border: 1px solid rgba(184, 146, 74, 0.45); border-radius: 6px; }
  .tw-invitation-root .tw-notice-icon { background: #1A2639; color: #D4B26E; }
  .tw-invitation-root .tw-notice-title { font-family: 'Libre Baskerville', serif; font-size: 1.35rem; color: #1A2639; }
  .tw-invitation-root .tw-notice-copy { color: #4A5568; }
  .tw-invitation-root .tw-faq { background-color: #FAF8F5; }
  .tw-invitation-root .tw-faq-category-title { color: #B8924A; }
  .tw-invitation-root .tw-faq-item { background: #FFFFFF; border: 1px solid rgba(184, 146, 74, 0.38); border-radius: 4px; overflow: hidden; }
  .tw-invitation-root .tw-faq-scope-note { color: #B8924A; }
  .tw-invitation-root .tw-faq-question { color: #1A2639; }
  .tw-invitation-root .tw-faq-chevron { color: #B8924A; }
  .tw-invitation-root .tw-faq-answer { color: #4A5568; }
`;

/* =========================================================================
 * VARIANT D EXTENSION: VINTAGE SEPIA FILM
 * ========================================================================= */
export const EXTENDED_THEME_D = `
  .tw-invitation-root { --tw-logo-color: #3d3228; }
  .tw-invitation-root .tw-hero-stage,
  .tw-invitation-root .tw-cover,
  .tw-invitation-root .tw-footer { --tw-logo-color: #f5efe6; }
  .tw-invitation-root .tw-guest-kicker { color: #d6cbbd; }
  .tw-invitation-root .tw-occasion-kicker { color: #574e45; }

  /* Photographic Sepia Opening Cover */
  .tw-invitation-root .tw-cover-bg { filter: sepia(0.35) contrast(0.95) brightness(0.82); }
  .tw-invitation-root .tw-cover-scrim { background: linear-gradient(180deg, rgba(38, 30, 23, 0.56) 0%, rgba(28, 22, 17, 0.78) 100%); }
  .tw-invitation-root .tw-cover-inner { background: rgba(38, 30, 23, 0.62); border: 1px solid rgba(214, 203, 189, 0.45); outline: 1px solid rgba(214, 203, 189, 0.2); outline-offset: -8px; border-radius: 4px; backdrop-filter: blur(6px); color: #f5efe6; }
  .tw-invitation-root .tw-cover-eyebrow { font-style: italic; letter-spacing: 0.14em; color: #d6cbbd; }
  .tw-invitation-root .tw-cover-names { font-family: 'Pinyon Script', cursive; font-size: clamp(3rem, 9cqi, 4.4rem); font-weight: 400; color: #faf5ec; }
  .tw-invitation-root .tw-cover-meta { color: #c7b8a3; }
  .tw-invitation-root .tw-cover-guest { border-top: 1px dashed rgba(214, 203, 189, 0.35); border-bottom: 1px dashed rgba(214, 203, 189, 0.35); }
  .tw-invitation-root .tw-cover-guest-label { color: #c7b8a3; }
  .tw-invitation-root .tw-cover-guest-name { font-family: 'Cormorant Garamond', serif; font-size: 1.3rem; color: #faf5ec; }
  .tw-invitation-root .tw-cover-cta { background: #f5efe6; color: #261e17; border-color: #f5efe6; }

  /* Shared Vintage Parchment Navbar */
  .tw-invitation-root .tw-nav { background: rgba(236, 229, 219, 0.95); backdrop-filter: blur(8px); border-bottom: 3px double rgba(38, 30, 23, 0.28); }
  .tw-invitation-root .tw-nav-brand-text { font-family: 'Pinyon Script', cursive; font-size: 1.65rem; font-weight: 400; color: #261e17; line-height: 1; }
  .tw-invitation-root .tw-nav-toggle { border: 1px solid rgba(38, 30, 23, 0.35); border-radius: 3px; color: #261e17; }
  .tw-invitation-root .tw-nav-list[data-open="true"] { background: #ece5db; border-bottom: 3px double rgba(38, 30, 23, 0.28); box-shadow: 0 16px 32px -12px rgba(38, 30, 23, 0.2); }
  .tw-invitation-root .tw-nav-link { color: #574e45; border-radius: 3px; }
  .tw-invitation-root .tw-nav-link:hover { color: #261e17; background: rgba(38, 30, 23, 0.06); }
  .tw-invitation-root .tw-nav-link[aria-current="page"] { color: #f5efe6; font-weight: 600; background: #261e17; }
  @container tw-page (min-width: 720px) {
    .tw-invitation-root .tw-nav-link--cta { border: 1px solid rgba(38, 30, 23, 0.4); }
    .tw-invitation-root .tw-nav-link--cta[aria-current="page"] { background: #261e17; color: #f5efe6; border-color: #261e17; }
  }

  /* Subpage Editorial Hero — Photo-First Vertical Heirloom Spread */
  .tw-invitation-root .tw-page-hero { background: #e4dcd0; border-bottom: 3px double rgba(38, 30, 23, 0.22); }
  .tw-invitation-root .tw-page-hero:not(.tw-page-hero--embedded) .tw-page-hero-grid { display: flex; flex-direction: column; align-items: center; gap: 1.5rem; max-width: 44rem; margin: 0 auto; }
  .tw-invitation-root .tw-page-hero:not(.tw-page-hero--embedded) .tw-page-hero-media { order: -1; width: 100%; }
  .tw-invitation-root .tw-page-hero:not(.tw-page-hero--embedded) .tw-page-hero-img { aspect-ratio: 16 / 9; }
  .tw-invitation-root .tw-page-hero:not(.tw-page-hero--embedded) .tw-page-hero-copy { align-items: center; text-align: center; }
  .tw-invitation-root .tw-page-hero-eyebrow { color: #574e45; font-style: italic; }
  .tw-invitation-root .tw-page-hero-desc { color: #4a4037; font-style: italic; }
  .tw-invitation-root .tw-page-hero-frame { background: #faf5ec; padding: 0.45rem 0.45rem 0; border: 1px solid rgba(38, 30, 23, 0.22); box-shadow: 0 14px 30px -16px rgba(38, 30, 23, 0.3); }
  .tw-invitation-root .tw-page-hero-img { filter: sepia(0.25) contrast(0.95); }
  .tw-invitation-root .tw-page-hero-caption { background: #faf5ec; color: #574e45; font-style: italic; text-align: center; }

  /* Homepage Event Card */
  .tw-invitation-root .tw-home-events-count { color: #574e45; font-style: italic; }
  .tw-invitation-root .tw-home-event-card { background: #f5efe6; border: 3px double rgba(38, 30, 23, 0.32); border-radius: 6px; padding: 2rem; }
  .tw-invitation-root .tw-home-event-footer { border-top: 1px dashed rgba(38, 30, 23, 0.3); }
  .tw-invitation-root .tw-home-event-footer-copy strong { color: #261e17; }
  .tw-invitation-root .tw-home-event-footer-copy span { color: #574e45; font-style: italic; }

  /* Events Page */
  .tw-invitation-root .tw-occasion-tabs-list { border-bottom: 1px dashed rgba(38, 30, 23, 0.3); padding-bottom: 0.65rem; }
  .tw-invitation-root .tw-occasion-tab { border: 1px solid rgba(38, 30, 23, 0.22); border-radius: 4px; background: #f5efe6; color: #574e45; }
  .tw-invitation-root .tw-occasion-tab[data-selected] { background: #261e17; border-color: #261e17; color: #f5efe6; }
  .tw-invitation-root .tw-occasion-tab-title { font-family: 'Cormorant Garamond', serif; font-size: 1.15rem; font-weight: 600; }
  .tw-invitation-root .tw-occasion-tab-meta { color: #574e45; font-style: italic; }
  .tw-invitation-root .tw-occasion-tab[data-selected] .tw-occasion-tab-meta { color: #d6cbbd; }
  .tw-invitation-root .tw-occasion-venue { background: #f5efe6; border: 3px double rgba(38, 30, 23, 0.32); border-radius: 6px; padding: 1.85rem; }
  .tw-invitation-root .tw-venue-map { border-radius: 4px; border: 1px solid rgba(38, 30, 23, 0.28); background: #ece5db; }
  .tw-invitation-root .tw-venue-map-canvas .leaflet-tile-pane { filter: sepia(0.38) contrast(0.94); }
  .tw-invitation-root .tw-map-pin { background: #261e17; border-color: #f5efe6; }
  .tw-invitation-root .tw-venue-map-bar { background: #ece5db; border-top: 1px dashed rgba(38, 30, 23, 0.25); color: #261e17; }
  .tw-invitation-root .tw-venue-map-ext { color: #261e17; }
  .tw-invitation-root .tw-occasion-subtitle { color: #574e45; font-style: italic; }
  .tw-invitation-root .tw-copy-inline-btn { color: #261e17; }
  .tw-invitation-root .tw-occasion-block { background: #f5efe6; border: 1px solid rgba(38, 30, 23, 0.18); border-radius: 6px; padding: 1.65rem; }
  .tw-invitation-root .tw-block-icon { color: #574e45; }
  .tw-invitation-root .tw-block-title { font-family: 'Cormorant Garamond', serif; font-size: 1.55rem; font-weight: 500; color: #261e17; }
  .tw-invitation-root .tw-rundown-item { padding-bottom: 0.85rem; border-bottom: 1px dotted rgba(38, 30, 23, 0.28); }
  .tw-invitation-root .tw-rundown-item:last-child { padding-bottom: 0; border-bottom: 0; }
  .tw-invitation-root .tw-rundown-time { color: #574e45; font-style: italic; }
  .tw-invitation-root .tw-rundown-title { color: #261e17; }
  .tw-invitation-root .tw-rundown-desc { color: #574e45; }
  .tw-invitation-root .tw-info-item { background: #ece5db; border: 1px dashed rgba(38, 30, 23, 0.25); border-radius: 4px; padding: 0.95rem 1rem; }
  .tw-invitation-root .tw-info-title { color: #261e17; }
  .tw-invitation-root .tw-info-body { color: #4a4037; }
  .tw-invitation-root .tw-dresscode-summary { color: #4a4037; font-style: italic; }
  .tw-invitation-root .tw-swatch-chip { border-radius: 2px; box-shadow: 0 2px 5px rgba(38, 30, 23, 0.15); }
  .tw-invitation-root .tw-swatch-label { color: #261e17; }
  .tw-invitation-root .tw-dresscode-guide { background: #ece5db; border: 1px solid rgba(38, 30, 23, 0.14); border-radius: 4px; padding: 1.2rem; }
  .tw-invitation-root .tw-dresscode-guide-title { color: #261e17; }
  .tw-invitation-root .tw-dresscode-desc { color: #4a4037; }
  .tw-invitation-root .tw-dresscode-photo { background: #faf5ec; padding: 0.3rem 0.3rem 0.55rem; box-shadow: 0 4px 12px -4px rgba(38, 30, 23, 0.22); }
  .tw-invitation-root .tw-dresscode-img { filter: sepia(0.22) contrast(0.96); }
  .tw-invitation-root .tw-dresscode-caption { color: #574e45; font-style: italic; text-align: center; }
  .tw-invitation-root .tw-travel-card { background: #ece5db; border: 1px solid rgba(38, 30, 23, 0.18); border-radius: 4px; padding: 1.15rem; }
  .tw-invitation-root .tw-travel-category { color: #574e45; }
  .tw-invitation-root .tw-travel-title { color: #261e17; }
  .tw-invitation-root .tw-travel-desc { color: #4a4037; }
  .tw-invitation-root .tw-travel-link { color: #261e17; text-decoration: underline; text-underline-offset: 4px; }

  /* Gifts Page */
  .tw-invitation-root .tw-gift-chapter-sub { color: #574e45; font-style: italic; }
  .tw-invitation-root .tw-bank-card { background: #f5efe6; border: 1px solid rgba(38, 30, 23, 0.22); border-radius: 4px; }
  .tw-invitation-root .tw-bank-emblem { background: #261e17; color: #f5efe6; }
  .tw-invitation-root .tw-bank-label { color: #574e45; }
  .tw-invitation-root .tw-bank-card-bottom { border-top: 1px dashed rgba(38, 30, 23, 0.25); }
  .tw-invitation-root .tw-qris-feature-card { background: #f5efe6; border: 3px double rgba(38, 30, 23, 0.28); border-radius: 6px; }
  .tw-invitation-root .tw-qris-kicker { color: #574e45; }
  .tw-invitation-root .tw-qris-heading { font-family: 'Cormorant Garamond', serif; font-size: 1.4rem; color: #261e17; }
  .tw-invitation-root .tw-qris-supported { color: #574e45; font-style: italic; }
  .tw-invitation-root .tw-delivery-strip { background: #f5efe6; border: 1px dashed rgba(38, 30, 23, 0.32); border-radius: 4px; }
  .tw-invitation-root .tw-delivery-icon-wrap { background: #261e17; color: #f5efe6; }
  .tw-invitation-root .tw-delivery-eyebrow { color: #574e45; }
  .tw-invitation-root .tw-delivery-recipient { color: #261e17; }
  .tw-invitation-root .tw-delivery-address { color: #4a4037; }
  .tw-invitation-root .tw-wishlist-filters { border-bottom: 1px dashed rgba(38, 30, 23, 0.28); }
  .tw-invitation-root .tw-filter-tab { color: #574e45; }
  .tw-invitation-root .tw-filter-tab:hover { color: #261e17; }
  .tw-invitation-root .tw-filter-tab[data-active="true"] { color: #261e17; font-weight: 600; border-bottom-color: #261e17; }
  .tw-invitation-root .tw-wishlist-card { background: #f5efe6; border: 1px solid rgba(38, 30, 23, 0.2); border-radius: 4px; }
  .tw-invitation-root .tw-wishlist-img { filter: sepia(0.2) contrast(0.96); }
  .tw-invitation-root .tw-wishlist-store { color: #574e45; font-style: italic; }
  .tw-invitation-root .tw-wishlist-price { color: #261e17; }
  .tw-invitation-root .tw-wishlist-card-title { font-family: 'Cormorant Garamond', serif; font-size: 1.2rem; color: #261e17; }
  .tw-invitation-root .tw-wishlist-card-note { color: #574e45; }
  .tw-invitation-root .tw-wishlist-link { color: #261e17; }

  /* RSVP & FAQ */
  .tw-invitation-root .tw-rsvp-salutation { color: #574e45; font-style: italic; border-bottom: 1px dashed rgba(38, 30, 23, 0.28); }
  .tw-invitation-root .tw-rsvp-salutation strong { color: #261e17; font-style: normal; }
  .tw-invitation-root .tw-rsvp-token-notice { background: #f5efe6; border: 3px double rgba(38, 30, 23, 0.3); border-radius: 6px; }
  .tw-invitation-root .tw-notice-icon { background: #261e17; color: #f5efe6; }
  .tw-invitation-root .tw-notice-title { font-family: 'Cormorant Garamond', serif; font-size: 1.65rem; color: #261e17; }
  .tw-invitation-root .tw-notice-copy { color: #4a4037; }
  .tw-invitation-root .tw-faq { background-color: #ece5db; }
  .tw-invitation-root .tw-faq-category-title { color: #574e45; }
  .tw-invitation-root .tw-faq-item { background: #f5efe6; border: 1px solid rgba(38, 30, 23, 0.2); border-radius: 4px; overflow: hidden; }
  .tw-invitation-root .tw-faq-scope-note { color: #574e45; font-style: italic; }
  .tw-invitation-root .tw-faq-question { color: #261e17; }
  .tw-invitation-root .tw-faq-chevron { color: #574e45; }
  .tw-invitation-root .tw-faq-answer { color: #4a4037; }
`;
