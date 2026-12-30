// Direct targets count towards coverage. Shared containers, conditional rules and
// descendant selectors are available for details, but cannot stand in for a page.
export const hooks = {
  Shell: `.tw-invitation-root .tw-page-main .tw-monogram .tw-monogram-inner .tw-logo .tw-logo-img .tw-logo-mask
    .tw-page-hero .tw-page-hero-title .tw-page-hero-eyebrow .tw-page-hero-desc .tw-page-hero-rule .tw-page-hero-frame .tw-page-hero-copy .tw-page-hero-img .tw-page-hero-media
    #tw-footer .tw-footer .tw-footer-inner .tw-footer-names .tw-footer-date .tw-footer-sub
    #tw-cover .tw-cover .tw-cover-inner .tw-cover-bg .tw-cover-scrim .tw-cover-meta .tw-cover-eyebrow .tw-cover-names .tw-cover-guest .tw-cover-guest-name .tw-cover-guest-label`,
  Navigation: `#tw-nav .tw-nav .tw-nav-inner .tw-nav-landmark .tw-nav-brand .tw-nav-brand-text .tw-nav-list .tw-nav-item .tw-nav-link .tw-nav-link--cta .tw-nav-toggle .tw-monogram-nav`,
  Home: `#tw-hero .tw-hero .tw-hero-stage .tw-hero-grid .tw-hero-frame .tw-hero-media .tw-hero-img .tw-hero-content .tw-hero-quote .tw-hero-scrim .tw-couple-names .tw-ampersand .tw-wedding-date .tw-wedding-meta
    .tw-guest-greeting .tw-greeting-band .tw-guest-copy .tw-guest-name-plate .tw-guest-name-label .tw-guest-name-value
    #tw-couple .tw-partner-name .tw-portraits #tw-entourage #tw-countdown .tw-countdown-grid .tw-countdown-unit .tw-countdown-value .tw-countdown-label
    #tw-story #tw-quote .tw-story-timeline .tw-story-item .tw-story-meta .tw-story-pin .tw-story-year .tw-story-card .tw-story-heading .tw-story-photo-wrap .tw-story-img .tw-story-text .tw-story-quote .tw-story-quote-text .tw-story-quote-ref
    .tw-home-event-card .tw-home-event-footer .tw-home-events-count .tw-home-events-cta
    #tw-gallery .tw-gallery-grid .tw-gallery-card .tw-gallery-caption .tw-gallery-img .tw-lightbox .tw-lightbox-close #tw-video .tw-video-frame .tw-video-preview
    #tw-wishes .tw-wishes-wrap .tw-wishes-form .tw-wishes-list .tw-wishes-feedback .tw-wishes-author-note .tw-wishes-token-notice .tw-wishes-more-btn .tw-wish-card .tw-wish-header .tw-wish-author .tw-wish-date .tw-wish-message .tw-wish-reply .tw-wish-reply-label .tw-wish-badge`,
  Events: `#tw-occasions .tw-occasions .tw-events-detail-section .tw-occasion-tabs .tw-occasion-tabs-list .tw-occasion-tab .tw-occasion-tab-title .tw-occasion-tab-meta .tw-occasion-panels .tw-occasion-panel .tw-occasion-panel-body .tw-occasion-blocks .tw-occasion-block .tw-occasion-split .tw-block-header .tw-block-title
    .tw-occasion-venue .tw-occasion-venue-grid .tw-occasion-venue-info .tw-occasion-venue-map .tw-venue-map .tw-occasion-name .tw-occasion-date .tw-occasion-subtitle .tw-occasion-details .tw-occasion-detail-row .tw-detail-label .tw-detail-value .tw-detail-note .tw-occasion-actions
    .tw-occasion-rundown .tw-rundown-list .tw-rundown-item .tw-rundown-time .tw-rundown-content .tw-rundown-title .tw-rundown-desc .tw-occasion-dresscode .tw-dresscode-summary .tw-dresscode-guide .tw-dresscode-palette .tw-swatch .tw-swatch-chip .tw-swatch-label
    .tw-occasion-travel .tw-travel-grid .tw-travel-card .tw-travel-title .tw-travel-category .tw-travel-desc .tw-travel-link .tw-occasion-info .tw-info-list .tw-info-item .tw-info-title .tw-info-body`,
  RSVP: `#tw-rsvp .tw-rsvp .tw-rsvp-split .tw-rsvp-hero-col .tw-rsvp-form-col .tw-rsvp-form .tw-rsvp-deadline .tw-rsvp-salutation .tw-rsvp-occasions .tw-rsvp-occasion-card .tw-rsvp-occasion-row .tw-rsvp-occ-info .tw-rsvp-occ-title .tw-rsvp-occ-sub .tw-rsvp-toggle-group .tw-rsvp-attending-details .tw-rsvp-pax-row
    .tw-rsvp-meals .tw-rsvp-meal-list .tw-rsvp-meal-radio .tw-rsvp-meal-hint .tw-rsvp-meal-copy .tw-rsvp-meal-status .tw-rsvp-notes-field .tw-rsvp-char-count .tw-rsvp-token-notice .tw-rsvp-feedback .tw-rsvp-feedback--error .tw-rsvp-feedback--success`,
  Gifts: `#tw-gifts #tw-cash-fund .tw-gifts .tw-gifts-chapters .tw-gift-chapter .tw-bank-cards-grid .tw-bank-card .tw-bank-card-top .tw-bank-card-bottom .tw-bank-account .tw-bank-label .tw-bank-holder .tw-copy-inline-btn
    .tw-qris-feature-card .tw-qris-heading .tw-qris-visual .tw-qris-code .tw-qris-details .tw-qris-kicker .tw-delivery-strip .tw-delivery-content .tw-delivery-eyebrow .tw-delivery-recipient .tw-delivery-address
    .tw-wishlist-section .tw-wishlist-filters .tw-filter-tab .tw-wishlist-grid .tw-wishlist-card .tw-wishlist-card-title .tw-wishlist-card-note .tw-wishlist-img .tw-wishlist-link .tw-wishlist-price .tw-wishlist-store`,
  FAQ: `#tw-faq .tw-faq .tw-faq-groups .tw-faq-group .tw-faq-category-header .tw-faq-category-title .tw-faq-accordion .tw-faq-item .tw-faq-header .tw-faq-trigger .tw-faq-question-wrap .tw-faq-question .tw-faq-scope-note .tw-faq-chevron .tw-faq-panel .tw-faq-answer`,
  Controls: `.tw-field .tw-field-label .tw-input .tw-textarea .tw-toggle-btn .tw-stepper .tw-stepper-btn .tw-stepper-value .tw-rsvp-radio-control .tw-rsvp-radio-dot .tw-btn-primary .tw-btn-secondary .tw-submit-btn .tw-cover-cta`,
  States: `.tw-nav-link[aria-current="page"] .tw-nav-toggle[aria-expanded="true"] .tw-occasion-tab[aria-selected="true"] .tw-toggle-btn[data-active="true"] .tw-rsvp-radio-control[aria-checked="true"] .tw-faq-trigger[aria-expanded="true"] .tw-filter-tab[data-active="true"] .tw-btn-primary:hover .tw-btn-secondary:hover .tw-btn-primary:focus-visible .tw-input:focus-visible .tw-textarea:focus-visible .tw-submit-btn:disabled`,
};
export const sharedHooks =
  '.tw-portal-root .tw-container .tw-section .tw-section-header .tw-section-title .tw-section-subtitle .tw-section-rule .tw-invite-notice';
export const hookSelectors = [...Object.values(hooks), sharedHooks]
  .join(' ')
  .split(/\s+/);
export const sections = hookSelectors.filter((key) => key.startsWith('#'));
export const slots = [
  'guest-greeting',
  'button',
  'accordion',
  'accordion-item',
  'accordion-header',
  'accordion-trigger',
  'accordion-panel',
  'tabs',
  'tabs-list',
  'tabs-tab',
  'tabs-panel',
  'toggle-group',
  'toggle',
  'radio-group',
  'radio',
  'radio-indicator',
];
export const KEYFRAMES_SELECTOR = '@keyframes';
export const UNSUPPORTED_SELECTOR = 'unsupported selector';
export const directSelectors: ReadonlySet<string> = new Set([
  ...hookSelectors,
  ...slots.map((slot) => `[data-slot="${slot}"]`),
]);
export const knownViolationSelectors: ReadonlySet<string> = new Set([
  ...directSelectors,
  KEYFRAMES_SELECTOR,
  UNSUPPORTED_SELECTOR,
]);
