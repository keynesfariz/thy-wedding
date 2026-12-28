-- Studio v1 from prototype/multi-page-wedding (9d32bc8).
-- Shared structure and overlays stay in the application bundle.
DO $catalog$
DECLARE
  item record;
BEGIN
  FOR item IN SELECT * FROM (VALUES
    (
      '019c0000-0000-7000-8000-000000000001'::uuid,
      '019c0000-0000-7000-8000-000000000101'::uuid,
      'Botanical Sage',
      $tokens${"--tw-logo-color": "#4a5d4e", "--tw-background-color": "#f4f7f4", "--tw-color": "#243026", "--tw-font-family": "'Plus Jakarta Sans', sans-serif"}$tokens$::jsonb,
      '["Cormorant Garamond", "Plus Jakarta Sans"]'::jsonb,
      $css$
.tw-invitation-root {
  --tw-background-color: #f4f7f4;
  --tw-color: #243026;
  --tw-font-family: 'Plus Jakarta Sans', sans-serif;

  background-color: var(--tw-background-color);
  color: var(--tw-color);
  font-family: var(--tw-font-family);
}
.tw-invitation-root ::selection {
  background: #d8e3da;
  color: #162118;
}
.tw-invitation-root :focus-visible {
  outline: 2px solid #4a5d4e;
  outline-offset: 2px;
}

/* Alternating Full-Bleed Tonal Surface Bands */
.tw-invitation-root .tw-hero {
  background: radial-gradient(circle at 50% 0%, rgba(216, 227, 218, 0.55), #f4f7f4 60%);
  padding-top: 3rem;
}
.tw-invitation-root .tw-story { background-color: #edf2ed; }
.tw-invitation-root .tw-countdown { background-color: #e0e7e0; }
.tw-invitation-root .tw-occasions { background-color: #f4f7f4; }
.tw-invitation-root .tw-gallery { background-color: #edf2ed; }
.tw-invitation-root .tw-rsvp { background-color: #f4f7f4; }
.tw-invitation-root .tw-cash-fund { background-color: #edf2ed; }
.tw-invitation-root .tw-wishes { background-color: #f4f7f4; }
.tw-invitation-root .tw-footer { background-color: #e6ece6; padding: 4rem 0; }

/* Typography */
.tw-invitation-root .tw-section-title {
  font-family: 'Cormorant Garamond', serif;
  font-size: clamp(1.9rem, 5cqi, 3rem);
  font-weight: 400;
  line-height: 1.15;
  letter-spacing: -0.015em;
  color: #243026;
}
.tw-invitation-root .tw-section-subtitle { color: #455447; }
.tw-invitation-root .tw-section-rule { background-color: #c5a880; }

/* 1. Asymmetric 12-Col Split Hero */
.tw-invitation-root .tw-hero-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 2.5rem;
  align-items: center;
}
@container tw-page (min-width: 820px) {
  .tw-invitation-root .tw-hero-grid {
    grid-template-columns: 5fr 7fr;
    gap: 3.5rem;
  }
}
.tw-invitation-root .tw-hero-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
@container tw-page (min-width: 820px) {
  .tw-invitation-root .tw-hero-content {
    align-items: flex-start;
    text-align: left;
  }
}
.tw-invitation-root .tw-monogram {
  width: 4.5rem;
  height: 4.5rem;
  border-radius: 999px;
  background: #e6ece6;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(197, 168, 128, 0.55);
  margin-bottom: 1.5rem;
}
.tw-invitation-root .tw-monogram-sm {
  width: 3.25rem;
  height: 3.25rem;
  margin-bottom: 0.25rem;
}
.tw-invitation-root .tw-monogram-inner {
  font-family: 'Cormorant Garamond', serif;
  font-style: italic;
  font-size: 1.35rem;
  color: #4a5d4e;
}
.tw-invitation-root .tw-couple-names {
  margin: 0;
  font-family: 'Cormorant Garamond', serif;
  font-size: clamp(2.45rem, 7.5cqi, 4.2rem);
  font-weight: 400;
  line-height: 1.05;
  letter-spacing: -0.02em;
  color: #243026;
  overflow-wrap: break-word;
}
@container tw-page (min-width: 820px) {
  .tw-invitation-root .tw-couple-names {
    font-size: clamp(2.6rem, 4.3cqi, 4.15rem);
  }
}
.tw-invitation-root .tw-ampersand {
  font-style: italic;
  color: #4a5d4e;
  margin: 0 0.25em;
}
.tw-invitation-root .tw-wedding-meta {
  margin-top: 1.25rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  font-size: 0.78rem;
  font-weight: 500;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #455447;
}
@container tw-page (min-width: 820px) {
  .tw-invitation-root .tw-wedding-meta { justify-content: flex-start; }
}
.tw-invitation-root .tw-meta-dot {
  width: 4px;
  height: 4px;
  border-radius: 999px;
  background: #c5a880;
}
.tw-invitation-root .tw-hero-quote {
  margin: 1.5rem 0 0;
  max-width: 26rem;
  font-family: 'Cormorant Garamond', serif;
  font-size: 1.3rem;
  font-style: italic;
  line-height: 1.55;
  color: #455447;
}
@container tw-page (min-width: 820px) {
  .tw-invitation-root .tw-hero-quote {
    border-left: 2px solid #c5a880;
    padding-left: 1rem;
  }
}
.tw-invitation-root .tw-hero-frame {
  position: relative;
  padding: 0.75rem;
  border-radius: 16px;
  background: #edf2ed;
  box-shadow: 0 24px 54px -22px rgba(36, 48, 38, 0.22);
}
.tw-invitation-root .tw-hero-img {
  width: 100%;
  height: 24rem;
  object-fit: cover;
  border-radius: 10px;
}
@container tw-page (min-width: 720px) {
  .tw-invitation-root .tw-hero-img { height: 32rem; }
}
.tw-invitation-root .tw-hero-scrim {
  position: absolute;
  inset: 0.75rem;
  border-radius: 10px;
  background: linear-gradient(to top, rgba(36, 48, 38, 0.65) 0%, transparent 45%);
  pointer-events: none;
}
.tw-invitation-root .tw-hero-caption {
  position: absolute;
  left: 2rem;
  right: 2rem;
  bottom: 1.85rem;
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  font-size: 0.72rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #f4f7f4;
}

/* Guest Greeting Card */
.tw-invitation-root .tw-guest-greeting {
  margin: 3.5rem auto 0;
  max-width: 42rem;
  border-radius: 14px;
  background: #e6ece6;
  padding: 2rem 1.75rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.75rem;
}
.tw-invitation-root .tw-guest-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.35rem 0.9rem;
  border-radius: 999px;
  background: #f4f7f4;
  color: #4a5d4e;
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.tw-invitation-root .tw-guest-salutation {
  margin: 0.25rem 0 0;
  font-family: 'Cormorant Garamond', serif;
  font-size: 1.35rem;
  color: #243026;
}
.tw-invitation-root .tw-guest-name-plate {
  background: #ffffff;
  border-radius: 10px;
  padding: 0.75rem 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}
.tw-invitation-root .tw-guest-name-label {
  font-size: 0.66rem;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #5c6b5e;
}
.tw-invitation-root .tw-guest-name-value {
  font-family: 'Cormorant Garamond', serif;
  font-size: 1.5rem;
  font-weight: 500;
  color: #4a5d4e;
}
.tw-invitation-root .tw-guest-copy {
  margin: 0.25rem 0 0.5rem;
  max-width: 28rem;
  font-size: 0.875rem;
  line-height: 1.6;
  color: #455447;
}

/* Buttons */
.tw-invitation-root .tw-btn-primary {
  background: #4a5d4e;
  color: #ffffff;
  border: none;
  border-radius: 6px;
  padding: 0.75rem 1.5rem;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.tw-invitation-root .tw-btn-primary:hover { background: #3a4d3e; }
.tw-invitation-root .tw-btn-secondary {
  background: #ffffff;
  color: #243026;
  border: 1px solid #c5d1c6;
  border-radius: 6px;
  padding: 0.7rem 1.25rem;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.tw-invitation-root .tw-btn-secondary:hover { background: #e6ece6; }

/* 2. Love Story: Centered Scripture + 4-Col Horizontal Staggered Grid */
.tw-invitation-root .tw-story-quote {
  margin: 0 auto 3.5rem;
  max-width: 46rem;
  background: #f4f7f4;
  border-radius: 14px;
  padding: 2.25rem 2rem;
  text-align: center;
}
.tw-invitation-root .tw-story-quote-text {
  margin: 0;
  font-family: 'Cormorant Garamond', serif;
  font-size: 1.4rem;
  font-style: italic;
  line-height: 1.65;
  color: #243026;
}
.tw-invitation-root .tw-story-quote-ref {
  margin-top: 1rem;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #4a5d4e;
}
.tw-invitation-root .tw-story-timeline {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
  align-items: start;
}
@container tw-page (min-width: 680px) {
  .tw-invitation-root .tw-story-timeline { grid-template-columns: repeat(2, 1fr); }
}
@container tw-page (min-width: 980px) {
  .tw-invitation-root .tw-story-timeline { grid-template-columns: repeat(4, 1fr); }
  .tw-invitation-root .tw-story-item:nth-child(even) { margin-top: 2.75rem; }
}
.tw-invitation-root .tw-story-item {
  background: #f4f7f4;
  border-radius: 14px;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}
.tw-invitation-root .tw-story-pin { display: none; }
.tw-invitation-root .tw-story-img {
  width: 100%;
  height: 11rem;
  object-fit: cover;
  border-radius: 8px;
}
.tw-invitation-root .tw-story-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.tw-invitation-root .tw-story-year {
  font-family: 'Cormorant Garamond', serif;
  font-size: 1.55rem;
  color: #4a5d4e;
}
.tw-invitation-root .tw-story-tag {
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: #5c6b5e;
}
.tw-invitation-root .tw-story-heading {
  margin: 0.25rem 0 0.45rem;
  font-family: 'Cormorant Garamond', serif;
  font-size: 1.4rem;
  font-weight: 500;
  color: #243026;
}
.tw-invitation-root .tw-story-text {
  margin: 0;
  font-size: 0.86rem;
  line-height: 1.6;
  color: #455447;
}

/* 3. Clean Minimal Countdown (kept airy & refined) */
.tw-invitation-root .tw-countdown .tw-container {
  max-width: 820px;
  text-align: center;
}
.tw-invitation-root .tw-countdown-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 1rem;
  border-radius: 999px;
  background: #f4f7f4;
  color: #4a5d4e;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  margin-bottom: 1.75rem;
}
.tw-invitation-root .tw-pulse-dot { background: #4a5d4e; }
.tw-invitation-root .tw-countdown-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1rem;
}
@container tw-page (min-width: 560px) {
  .tw-invitation-root .tw-countdown-grid { grid-template-columns: repeat(4, 1fr); }
}
.tw-invitation-root .tw-countdown-unit {
  background: #f4f7f4;
  border-radius: 12px;
  padding: 1.75rem 1rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
}
.tw-invitation-root .tw-countdown-value {
  font-family: 'Cormorant Garamond', serif;
  font-size: clamp(2.25rem, 6cqi, 3.75rem);
  font-weight: 400;
  line-height: 1;
  color: #4a5d4e;
}
.tw-invitation-root .tw-countdown-label {
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #5c6b5e;
}
.tw-invitation-root .tw-countdown-verse {
  margin: 1.75rem 0 0;
  font-size: 0.875rem;
  font-style: italic;
  color: #455447;
}

/* 4. Rich Occasion Cards */
.tw-invitation-root .tw-occasions-list {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.75rem;
}
@container tw-page (min-width: 760px) {
  .tw-invitation-root .tw-occasions-list { grid-template-columns: 1fr 1fr; }
}
.tw-invitation-root .tw-occasion-card {
  background: #e6ece6;
  border-radius: 16px;
  padding: 2rem;
  display: flex;
  flex-direction: column;
}
.tw-invitation-root .tw-occasion-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
}
.tw-invitation-root .tw-occasion-badge {
  background: #d8e3da;
  color: #162118;
  padding: 0.3rem 0.7rem;
  border-radius: 4px;
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.tw-invitation-root .tw-occasion-date {
  font-size: 0.78rem;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: #4a5d4e;
}
.tw-invitation-root .tw-occasion-name {
  margin: 0;
  font-family: 'Cormorant Garamond', serif;
  font-size: 2.15rem;
  font-weight: 400;
  color: #243026;
}
.tw-invitation-root .tw-occasion-venue-title {
  margin: 0.3rem 0 1.35rem;
  font-size: 0.98rem;
  color: #455447;
}
.tw-invitation-root .tw-occasion-details {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
  flex: 1;
}
.tw-invitation-root .tw-occasion-detail-row {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  background: #f4f7f4;
  border-radius: 10px;
  padding: 0.95rem 1rem;
  color: #4a5d4e;
}
.tw-invitation-root .tw-detail-label {
  display: block;
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #5c6b5e;
}
.tw-invitation-root .tw-detail-value {
  margin: 0.2rem 0 0;
  font-size: 0.95rem;
  font-weight: 500;
  color: #243026;
}
.tw-invitation-root .tw-detail-note {
  margin: 0.2rem 0 0;
  font-size: 0.82rem;
  line-height: 1.5;
  color: #455447;
}
.tw-invitation-root .tw-occasion-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}
.tw-invitation-root .tw-occasion-notes {
  margin-top: 1.75rem;
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.25rem;
  background: #edf2ed;
  border-radius: 14px;
  padding: 1.5rem;
}
@container tw-page (min-width: 720px) {
  .tw-invitation-root .tw-occasion-notes { grid-template-columns: 1fr 1fr; }
}
.tw-invitation-root .tw-note-item {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  color: #4a5d4e;
}

/* 5. Asymmetric Editorial Mosaic Gallery */
.tw-invitation-root .tw-gallery-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.25rem;
}
@container tw-page (min-width: 640px) {
  .tw-invitation-root .tw-gallery-grid { grid-template-columns: repeat(2, 1fr); }
}
@container tw-page (min-width: 900px) {
  .tw-invitation-root .tw-gallery-grid { grid-template-columns: repeat(3, 1fr); }
  .tw-invitation-root .tw-gallery-card:first-child { grid-row: span 2; }
  .tw-invitation-root .tw-gallery-card:first-child .tw-gallery-img { height: 100%; min-height: 33rem; }
}
.tw-invitation-root .tw-gallery-card {
  position: relative;
  margin: 0;
  overflow: hidden;
  border-radius: 12px;
  background: #e6ece6;
}
.tw-invitation-root .tw-gallery-img {
  width: 100%;
  height: 16rem;
  object-fit: cover;
  transition: transform 600ms cubic-bezier(0.16, 1, 0.3, 1);
}
.tw-invitation-root .tw-gallery-card:hover .tw-gallery-img { transform: scale(1.04); }
.tw-invitation-root .tw-gallery-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(36, 48, 38, 0.72) 0%, transparent 50%);
}
.tw-invitation-root .tw-gallery-caption {
  position: absolute;
  left: 1.25rem;
  right: 1.25rem;
  bottom: 1.15rem;
  display: flex;
  flex-direction: column;
  color: #ffffff;
}
.tw-invitation-root .tw-gallery-title {
  font-family: 'Cormorant Garamond', serif;
  font-size: 1.35rem;
  font-weight: 500;
}
.tw-invitation-root .tw-gallery-sub {
  font-size: 0.76rem;
  color: #dce4dc;
}

/* 6. Smart RSVP */
.tw-invitation-root .tw-rsvp-form,
.tw-invitation-root .tw-rsvp-confirmation {
  max-width: 46rem;
  margin: 0 auto;
  background: #ffffff;
  border-radius: 16px;
  padding: 2rem;
  box-shadow: 0 14px 36px -18px rgba(36, 48, 38, 0.14);
  display: flex;
  flex-direction: column;
  gap: 1.35rem;
}
.tw-invitation-root .tw-rsvp-confirmation {
  align-items: center;
  text-align: center;
  padding: 3rem 2rem;
}
.tw-invitation-root .tw-confirmation-icon {
  width: 3rem;
  height: 3rem;
  border-radius: 999px;
  background: #d8e3da;
  color: #4a5d4e;
  display: flex;
  align-items: center;
  justify-content: center;
}
.tw-invitation-root .tw-confirmation-title {
  margin: 0;
  font-family: 'Cormorant Garamond', serif;
  font-size: 1.85rem;
}
.tw-invitation-root .tw-confirmation-text { margin: 0; color: #455447; max-width: 28rem; }
.tw-invitation-root .tw-field-label { color: #455447; }
.tw-invitation-root .tw-input,
.tw-invitation-root .tw-select,
.tw-invitation-root .tw-textarea,
.tw-invitation-root .tw-field .tw-select-trigger {
  background: #f4f7f4;
  border: 1px solid #c5d1c6;
  border-radius: 8px;
  color: #243026;
}
.tw-invitation-root .tw-input:focus,
.tw-invitation-root .tw-select:focus,
.tw-invitation-root .tw-textarea:focus,
.tw-invitation-root .tw-field .tw-select-trigger:focus-visible,
.tw-invitation-root .tw-field .tw-select-trigger[data-open] {
  border-color: #4a5d4e;
  background: #ffffff;
}
.tw-invitation-root .tw-field .tw-select-trigger svg {
  color: #4a5d4e;
}
.tw-invitation-root .tw-portal-root .tw-select-content {
  background: #ffffff;
  color: #243026;
  border: 1px solid #c5d1c6;
  border-radius: 10px;
  box-shadow: 0 16px 36px -14px rgba(36, 48, 38, 0.22);
}
.tw-invitation-root .tw-portal-root .tw-select-item {
  border-radius: 6px;
  color: #243026;
}
.tw-invitation-root .tw-portal-root .tw-select-item:hover,
.tw-invitation-root .tw-portal-root .tw-select-item:focus,
.tw-invitation-root .tw-portal-root .tw-select-item[data-highlighted] {
  background: #d8e3da;
  color: #162118;
}
.tw-invitation-root .tw-portal-root .tw-select-item:focus *,
.tw-invitation-root .tw-portal-root .tw-select-item[data-highlighted] * {
  color: #162118;
}
.tw-invitation-root .tw-portal-root .tw-select-item svg {
  color: #4a5d4e;
}
.tw-invitation-root .tw-rsvp-occasions {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.tw-invitation-root .tw-rsvp-occasion-row,
.tw-invitation-root .tw-rsvp-pax-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  background: #edf2ed;
  border-radius: 10px;
  padding: 1rem 1.25rem;
}
.tw-invitation-root .tw-rsvp-occ-title {
  display: block;
  font-weight: 600;
  font-size: 0.95rem;
  color: #243026;
}
.tw-invitation-root .tw-rsvp-occ-sub {
  display: block;
  font-size: 0.8rem;
  color: #5c6b5e;
}
.tw-invitation-root .tw-rsvp-toggle-group,
.tw-invitation-root .tw-stepper {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.tw-invitation-root .tw-toggle-btn,
.tw-invitation-root .tw-stepper-btn {
  background: #ffffff;
  color: #243026;
  border: 1px solid #c5d1c6;
  border-radius: 999px;
  padding: 0.45rem 1rem;
  font-size: 0.78rem;
  font-weight: 500;
  cursor: pointer;
}
.tw-invitation-root .tw-stepper-btn { width: 2.25rem; height: 2.25rem; padding: 0; }
.tw-invitation-root .tw-stepper-value { min-width: 1.75rem; text-align: center; font-weight: 600; }
.tw-invitation-root .tw-toggle-btn[data-active="true"] {
  background: #4a5d4e;
  color: #ffffff;
  border-color: #4a5d4e;
}

/* 7. Cash Fund & Registry */
.tw-invitation-root .tw-gift-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
  max-width: 56rem;
  margin: 0 auto;
}
@container tw-page (min-width: 760px) {
  .tw-invitation-root .tw-gift-grid { grid-template-columns: 1fr 1fr; }
}
.tw-invitation-root .tw-gift-panel {
  background: #f4f7f4;
  border-radius: 16px;
  padding: 1.75rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.tw-invitation-root .tw-gift-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #4a5d4e;
}
.tw-invitation-root .tw-gift-panel-title {
  font-size: 0.74rem;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}
.tw-invitation-root .tw-bank-list { display: flex; flex-direction: column; gap: 0.85rem; }
.tw-invitation-root .tw-bank-row {
  background: #e6ece6;
  border-radius: 12px;
  padding: 1.15rem 1.25rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}
.tw-invitation-root .tw-bank-info { display: flex; flex-direction: column; gap: 0.2rem; }
.tw-invitation-root .tw-bank-name {
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #5c6b5e;
}
.tw-invitation-root .tw-bank-account {
  font-family: 'Cormorant Garamond', serif;
  font-size: 1.6rem;
  font-weight: 600;
  color: #243026;
}
.tw-invitation-root .tw-bank-holder { font-size: 0.82rem; color: #455447; }
.tw-invitation-root .tw-copy-btn { padding: 0.45rem 0.9rem; font-size: 0.72rem; }
.tw-invitation-root .tw-qris-box {
  background: #e6ece6;
  border-radius: 12px;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.5rem;
}
.tw-invitation-root .tw-qris-code {
  width: 8.5rem;
  height: 8.5rem;
  background: #ffffff;
  padding: 0.65rem;
  border-radius: 10px;
  color: #243026;
}
.tw-invitation-root .tw-qris-label {
  margin: 0.25rem 0 0;
  font-size: 0.76rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.tw-invitation-root .tw-qris-note { margin: 0; font-size: 0.76rem; color: #455447; }
.tw-invitation-root .tw-wishlist-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #e0e7e0;
  border-radius: 10px;
  padding: 0.9rem 1.15rem;
  font-size: 0.85rem;
  font-weight: 500;
  color: #243026;
}
.tw-invitation-root .tw-wishlist-link:hover { background: #d8e3da; }

/* 8. Wishes: 2-Col Split on Desktop (Zero Wasted Space) */
.tw-invitation-root .tw-wishes-layout {
  display: grid;
  grid-template-columns: 1fr;
  gap: 2rem;
  align-items: start;
}
@container tw-page (min-width: 820px) {
  .tw-invitation-root .tw-wishes-layout { grid-template-columns: 5fr 7fr; }
}
.tw-invitation-root .tw-wishes-form {
  background: #ffffff;
  border-radius: 16px;
  padding: 1.75rem;
  box-shadow: 0 12px 32px -18px rgba(36, 48, 38, 0.14);
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}
.tw-invitation-root .tw-wishes-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.tw-invitation-root .tw-wish-card {
  background: #edf2ed;
  border-radius: 14px;
  padding: 1.35rem 1.5rem;
}
.tw-invitation-root .tw-wish-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.55rem;
}
.tw-invitation-root .tw-wish-author-wrap { display: flex; align-items: center; gap: 0.6rem; }
.tw-invitation-root .tw-wish-author { font-weight: 600; color: #243026; }
.tw-invitation-root .tw-wish-pill {
  background: #ffffff;
  color: #4a5d4e;
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 600;
}
.tw-invitation-root .tw-wish-time { font-size: 0.78rem; color: #5c6b5e; }
.tw-invitation-root .tw-wish-message { margin: 0; font-size: 0.92rem; line-height: 1.6; color: #455447; }

.tw-invitation-root .tw-footer-names {
  font-family: 'Cormorant Garamond', serif;
  font-size: 1.75rem;
  font-weight: 400;
}
.tw-invitation-root .tw-footer-sub,
.tw-invitation-root .tw-footer-date { color: #455447; }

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
$css$
    ),
    (
      '019c0000-0000-7000-8000-000000000002'::uuid,
      '019c0000-0000-7000-8000-000000000102'::uuid,
      'Warm Champagne Celebration',
      $tokens${"--tw-logo-color": "#62452d", "--tw-background-color": "#fff8f5", "--tw-color": "#201b18", "--tw-font-family": "'Plus Jakarta Sans', sans-serif"}$tokens$::jsonb,
      '["Playfair Display", "Plus Jakarta Sans"]'::jsonb,
      $css$
.tw-invitation-root {
  --tw-background-color: #fff8f5;
  --tw-color: #201b18;
  --tw-font-family: 'Plus Jakarta Sans', sans-serif;

  background-color: var(--tw-background-color);
  color: var(--tw-color);
  font-family: var(--tw-font-family);
}
.tw-invitation-root ::selection {
  background: #ffdcc3;
  color: #2c1604;
}
.tw-invitation-root :focus-visible {
  outline: 2px solid #62452d;
  outline-offset: 2px;
}

/* Warm Porcelain Alternating Full-Bleed Bands */
.tw-invitation-root .tw-hero {
  background: radial-gradient(circle at 50% 0%, rgba(255, 220, 195, 0.45), #fff8f5 55%);
  padding-top: 3rem;
}
.tw-invitation-root .tw-story { background-color: #fdf1ec; }
.tw-invitation-root .tw-countdown { background-color: #f1e6e1; }
.tw-invitation-root .tw-occasions { background-color: #fff8f5; }
.tw-invitation-root .tw-gallery { background-color: #fdf1ec; }
.tw-invitation-root .tw-rsvp { background-color: #fff8f5; }
.tw-invitation-root .tw-cash-fund { background-color: #fdf1ec; }
.tw-invitation-root .tw-wishes { background-color: #fff8f5; }
.tw-invitation-root .tw-footer { background-color: #f7ece6; padding: 4rem 0; }

.tw-invitation-root .tw-section-title {
  font-family: 'Playfair Display', serif;
  font-size: clamp(1.85rem, 5cqi, 2.85rem);
  font-weight: 400;
  line-height: 1.18;
  color: #201b18;
}
.tw-invitation-root .tw-section-subtitle { color: #4f453d; }
.tw-invitation-root .tw-section-rule { background-color: #ebc07e; }

/* 1. Centered Editorial Spread Hero (Matches Stitch Screen 2) */
.tw-invitation-root .tw-hero-grid {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2.5rem;
}
.tw-invitation-root .tw-hero-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.tw-invitation-root .tw-monogram {
  width: 4.5rem;
  height: 4.5rem;
  border-radius: 999px;
  background: #f7ece6;
  border: 1px solid rgba(235, 192, 126, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 1.25rem;
}
.tw-invitation-root .tw-monogram-sm {
  width: 3.25rem;
  height: 3.25rem;
  margin-bottom: 0.25rem;
}
.tw-invitation-root .tw-monogram-inner {
  font-family: 'Playfair Display', serif;
  font-style: italic;
  font-size: 1.3rem;
  color: #62452d;
}
.tw-invitation-root .tw-couple-names {
  margin: 0;
  font-family: 'Playfair Display', serif;
  font-size: clamp(2.35rem, 8.5cqi, 4.5rem);
  font-weight: 400;
  line-height: 1.08;
  letter-spacing: -0.02em;
  color: #201b18;
  overflow-wrap: break-word;
}
.tw-invitation-root .tw-ampersand {
  font-style: italic;
  color: #62452d;
  margin: 0 0.28em;
}
.tw-invitation-root .tw-wedding-meta {
  margin-top: 1rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  font-size: 0.78rem;
  font-weight: 500;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #4f453d;
}
.tw-invitation-root .tw-meta-dot {
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: #62452d;
}
.tw-invitation-root .tw-hero-quote {
  margin: 1rem 0 0;
  max-width: 34rem;
  font-family: 'Playfair Display', serif;
  font-size: 1.2rem;
  font-style: italic;
  color: #4f453d;
}
.tw-invitation-root .tw-hero-media {
  width: 100%;
  max-width: 58rem;
}
.tw-invitation-root .tw-hero-frame {
  position: relative;
  overflow: hidden;
  border-radius: 16px;
  box-shadow: 0 24px 56px -22px rgba(98, 69, 45, 0.28);
}
.tw-invitation-root .tw-hero-img {
  width: 100%;
  height: 22rem;
  object-fit: cover;
}
@container tw-page (min-width: 720px) {
  .tw-invitation-root .tw-hero-img { height: 30rem; }
}
.tw-invitation-root .tw-hero-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(32, 27, 24, 0.62) 0%, transparent 45%);
}
.tw-invitation-root .tw-hero-caption {
  position: absolute;
  left: 1.75rem;
  right: 1.75rem;
  bottom: 1.5rem;
  display: flex;
  justify-content: space-between;
  font-size: 0.72rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #fff8f5;
}

/* Guest Greeting Card */
.tw-invitation-root .tw-guest-greeting {
  margin: 2.75rem auto 0;
  max-width: 44rem;
  border-radius: 16px;
  background: #f7ece6;
  padding: 2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.75rem;
}
.tw-invitation-root .tw-guest-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.35rem 0.95rem;
  border-radius: 999px;
  background: #fff8f5;
  color: #62452d;
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.tw-invitation-root .tw-guest-salutation {
  margin: 0.2rem 0 0;
  font-family: 'Playfair Display', serif;
  font-size: 1.25rem;
  color: #201b18;
}
.tw-invitation-root .tw-guest-name-plate {
  background: #ffffff;
  border-radius: 10px;
  padding: 0.75rem 1.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}
.tw-invitation-root .tw-guest-name-label {
  font-size: 0.66rem;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #615e59;
}
.tw-invitation-root .tw-guest-name-value {
  font-family: 'Playfair Display', serif;
  font-size: 1.45rem;
  font-weight: 500;
  color: #62452d;
}
.tw-invitation-root .tw-guest-copy {
  margin: 0.2rem 0 0.5rem;
  max-width: 30rem;
  font-size: 0.875rem;
  color: #4f453d;
}

/* Buttons */
.tw-invitation-root .tw-btn-primary {
  background: #62452d;
  color: #ffffff;
  border: none;
  border-radius: 6px;
  padding: 0.78rem 1.6rem;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.tw-invitation-root .tw-btn-primary:hover { background: #7c5c43; }
.tw-invitation-root .tw-btn-secondary {
  background: #ffffff;
  color: #201b18;
  border: 1px solid #d3c4ba;
  border-radius: 6px;
  padding: 0.72rem 1.25rem;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.tw-invitation-root .tw-btn-secondary:hover { background: #f1e6e1; }

/* 2. Love Story: Alternating Center-Spine Vertical Timeline (Stitch Screen 2!) */
.tw-invitation-root .tw-story-quote {
  margin: 0 auto 3.5rem;
  max-width: 46rem;
  background: #fff8f5;
  border-radius: 14px;
  padding: 2.25rem 2rem;
  text-align: center;
}
.tw-invitation-root .tw-story-quote-text {
  margin: 0;
  font-family: 'Playfair Display', serif;
  font-size: 1.3rem;
  font-style: italic;
  line-height: 1.7;
  color: #201b18;
}
.tw-invitation-root .tw-story-quote-ref {
  margin-top: 1rem;
  font-size: 0.74rem;
  font-weight: 600;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #62452d;
}
.tw-invitation-root .tw-story-timeline {
  position: relative;
  list-style: none;
  margin: 0 auto;
  padding: 0;
  max-width: 58rem;
  display: flex;
  flex-direction: column;
  gap: 2.5rem;
}
.tw-invitation-root .tw-story-timeline::before {
  content: "";
  position: absolute;
  top: 0.5rem;
  bottom: 0.5rem;
  left: 0.5rem;
  width: 2px;
  background: rgba(211, 196, 186, 0.75);
}
@container tw-page (min-width: 760px) {
  .tw-invitation-root .tw-story-timeline::before {
    left: 50%;
    transform: translateX(-50%);
  }
}
.tw-invitation-root .tw-story-item {
  position: relative;
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.75rem;
  padding-left: 1.85rem;
  align-items: center;
}
@container tw-page (min-width: 760px) {
  .tw-invitation-root .tw-story-item {
    grid-template-columns: 1fr 1fr;
    gap: 3.5rem;
    padding-left: 0;
  }
  .tw-invitation-root .tw-story-item:nth-child(odd) .tw-story-card { order: 1; }
  .tw-invitation-root .tw-story-item:nth-child(odd) .tw-story-photo-wrap { order: 2; }
  .tw-invitation-root .tw-story-item:nth-child(even) .tw-story-photo-wrap { order: 1; }
  .tw-invitation-root .tw-story-item:nth-child(even) .tw-story-card { order: 2; }
}
.tw-invitation-root .tw-story-pin {
  position: absolute;
  left: 0;
  top: 1.15rem;
  width: 1.05rem;
  height: 1.05rem;
  border-radius: 999px;
  background: #fff8f5;
  border: 3px solid #62452d;
  z-index: 2;
}
@container tw-page (min-width: 760px) {
  .tw-invitation-root .tw-story-pin {
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
  }
}
.tw-invitation-root .tw-story-card {
  background: #ffffff;
  border-radius: 14px;
  padding: 1.65rem;
  box-shadow: 0 10px 28px -16px rgba(98, 69, 45, 0.14);
}
.tw-invitation-root .tw-story-img {
  width: 100%;
  height: 13.5rem;
  object-fit: cover;
  border-radius: 12px;
}
.tw-invitation-root .tw-story-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.tw-invitation-root .tw-story-year {
  font-family: 'Playfair Display', serif;
  font-size: 1.5rem;
  color: #62452d;
}
.tw-invitation-root .tw-story-tag {
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: #615e59;
}
.tw-invitation-root .tw-story-heading {
  margin: 0.3rem 0 0.5rem;
  font-family: 'Playfair Display', serif;
  font-size: 1.4rem;
  font-weight: 500;
}
.tw-invitation-root .tw-story-text {
  margin: 0;
  font-size: 0.88rem;
  line-height: 1.65;
  color: #4f453d;
}

/* 3. Countdown */
.tw-invitation-root .tw-countdown .tw-container {
  max-width: 820px;
  text-align: center;
}
.tw-invitation-root .tw-countdown-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 1rem;
  border-radius: 999px;
  background: #fff8f5;
  color: #62452d;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  margin-bottom: 1.75rem;
}
.tw-invitation-root .tw-pulse-dot { background: #62452d; }
.tw-invitation-root .tw-countdown-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1rem;
}
@container tw-page (min-width: 560px) {
  .tw-invitation-root .tw-countdown-grid { grid-template-columns: repeat(4, 1fr); }
}
.tw-invitation-root .tw-countdown-unit {
  background: #fff8f5;
  border-radius: 14px;
  padding: 1.75rem 1rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
}
.tw-invitation-root .tw-countdown-value {
  font-family: 'Playfair Display', serif;
  font-size: clamp(2.2rem, 6cqi, 3.5rem);
  line-height: 1;
  color: #62452d;
}
.tw-invitation-root .tw-countdown-label {
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #615e59;
}
.tw-invitation-root .tw-countdown-verse {
  margin: 1.75rem 0 0;
  font-size: 0.875rem;
  font-style: italic;
  color: #4f453d;
}

/* 4. Occasions */
.tw-invitation-root .tw-occasions-list {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.75rem;
}
@container tw-page (min-width: 760px) {
  .tw-invitation-root .tw-occasions-list { grid-template-columns: 1fr 1fr; }
}
.tw-invitation-root .tw-occasion-card {
  background: #f7ece6;
  border-radius: 16px;
  padding: 2rem;
  display: flex;
  flex-direction: column;
}
.tw-invitation-root .tw-occasion-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
}
.tw-invitation-root .tw-occasion-badge {
  background: #ffdcc3;
  color: #2c1604;
  padding: 0.3rem 0.7rem;
  border-radius: 4px;
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.tw-invitation-root .tw-occasion-date { font-size: 0.78rem; font-weight: 500; color: #62452d; }
.tw-invitation-root .tw-occasion-name {
  margin: 0;
  font-family: 'Playfair Display', serif;
  font-size: 2rem;
  font-weight: 400;
}
.tw-invitation-root .tw-occasion-venue-title { margin: 0.35rem 0 1.35rem; color: #4f453d; }
.tw-invitation-root .tw-occasion-details {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
  flex: 1;
}
.tw-invitation-root .tw-occasion-detail-row {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  background: #fff8f5;
  border-radius: 10px;
  padding: 0.95rem 1rem;
  color: #62452d;
}
.tw-invitation-root .tw-detail-label {
  display: block;
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #615e59;
}
.tw-invitation-root .tw-detail-value {
  margin: 0.2rem 0 0;
  font-size: 0.95rem;
  font-weight: 500;
  color: #201b18;
}
.tw-invitation-root .tw-detail-note { margin: 0.2rem 0 0; font-size: 0.82rem; color: #4f453d; }
.tw-invitation-root .tw-occasion-actions { display: flex; flex-wrap: wrap; gap: 0.75rem; }
.tw-invitation-root .tw-occasion-notes {
  margin-top: 1.75rem;
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.25rem;
  background: #fdf1ec;
  border-radius: 14px;
  padding: 1.5rem;
}
@container tw-page (min-width: 720px) {
  .tw-invitation-root .tw-occasion-notes { grid-template-columns: 1fr 1fr; }
}
.tw-invitation-root .tw-note-item { display: flex; align-items: flex-start; gap: 0.85rem; color: #62452d; }

/* 5. Gallery */
.tw-invitation-root .tw-gallery-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.25rem;
}
@container tw-page (min-width: 640px) {
  .tw-invitation-root .tw-gallery-grid { grid-template-columns: repeat(2, 1fr); }
}
@container tw-page (min-width: 900px) {
  .tw-invitation-root .tw-gallery-grid { grid-template-columns: repeat(3, 1fr); }
  .tw-invitation-root .tw-gallery-card:first-child { grid-row: span 2; }
  .tw-invitation-root .tw-gallery-card:first-child .tw-gallery-img { height: 100%; min-height: 33rem; }
}
.tw-invitation-root .tw-gallery-card {
  position: relative;
  margin: 0;
  overflow: hidden;
  border-radius: 14px;
}
.tw-invitation-root .tw-gallery-img {
  width: 100%;
  height: 16rem;
  object-fit: cover;
  transition: transform 600ms cubic-bezier(0.16, 1, 0.3, 1);
}
.tw-invitation-root .tw-gallery-card:hover .tw-gallery-img { transform: scale(1.04); }
.tw-invitation-root .tw-gallery-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(32, 27, 24, 0.72) 0%, transparent 50%);
}
.tw-invitation-root .tw-gallery-caption {
  position: absolute;
  left: 1.25rem;
  right: 1.25rem;
  bottom: 1.15rem;
  display: flex;
  flex-direction: column;
  color: #ffffff;
}
.tw-invitation-root .tw-gallery-title { font-family: 'Playfair Display', serif; font-size: 1.25rem; }
.tw-invitation-root .tw-gallery-sub { font-size: 0.76rem; color: #f1e6e1; }

/* 6. Smart RSVP */
.tw-invitation-root .tw-rsvp-form,
.tw-invitation-root .tw-rsvp-confirmation {
  max-width: 48rem;
  margin: 0 auto;
  background: #f7ece6;
  border-radius: 16px;
  padding: 2.25rem;
  display: flex;
  flex-direction: column;
  gap: 1.35rem;
}
.tw-invitation-root .tw-rsvp-confirmation { align-items: center; text-align: center; padding: 3rem 2rem; }
.tw-invitation-root .tw-confirmation-icon {
  width: 3rem; height: 3rem; border-radius: 999px; background: #ffdcc3; color: #62452d;
  display: flex; align-items: center; justify-content: center;
}
.tw-invitation-root .tw-confirmation-title { margin: 0; font-family: 'Playfair Display', serif; font-size: 1.75rem; }
.tw-invitation-root .tw-confirmation-text { margin: 0; color: #4f453d; max-width: 28rem; }
.tw-invitation-root .tw-field-label { color: #4f453d; }
.tw-invitation-root .tw-input,
.tw-invitation-root .tw-select,
.tw-invitation-root .tw-textarea,
.tw-invitation-root .tw-field .tw-select-trigger {
  background: #ffffff;
  border: 1px solid #d3c4ba;
  border-radius: 8px;
  color: #201b18;
}
.tw-invitation-root .tw-input:focus,
.tw-invitation-root .tw-select:focus,
.tw-invitation-root .tw-textarea:focus,
.tw-invitation-root .tw-field .tw-select-trigger:focus-visible,
.tw-invitation-root .tw-field .tw-select-trigger[data-open] {
  border-color: #62452d;
}
.tw-invitation-root .tw-field .tw-select-trigger svg {
  color: #62452d;
}
.tw-invitation-root .tw-portal-root .tw-select-content {
  background: #ffffff;
  color: #201b18;
  border: 1px solid #d3c4ba;
  border-radius: 10px;
  box-shadow: 0 16px 36px -14px rgba(98, 69, 45, 0.22);
}
.tw-invitation-root .tw-portal-root .tw-select-item {
  border-radius: 6px;
  color: #201b18;
}
.tw-invitation-root .tw-portal-root .tw-select-item:hover,
.tw-invitation-root .tw-portal-root .tw-select-item:focus,
.tw-invitation-root .tw-portal-root .tw-select-item[data-highlighted] {
  background: #f1e6e1;
  color: #2c1604;
}
.tw-invitation-root .tw-portal-root .tw-select-item:focus *,
.tw-invitation-root .tw-portal-root .tw-select-item[data-highlighted] * {
  color: #2c1604;
}
.tw-invitation-root .tw-portal-root .tw-select-item svg {
  color: #62452d;
}
.tw-invitation-root .tw-rsvp-occasions { display: flex; flex-direction: column; gap: 0.75rem; }
.tw-invitation-root .tw-rsvp-occasion-row,
.tw-invitation-root .tw-rsvp-pax-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  background: #fff8f5;
  border-radius: 12px;
  padding: 1rem 1.25rem;
}
.tw-invitation-root .tw-rsvp-occ-title { display: block; font-weight: 600; font-size: 0.95rem; }
.tw-invitation-root .tw-rsvp-occ-sub { display: block; font-size: 0.8rem; color: #615e59; }
.tw-invitation-root .tw-rsvp-toggle-group,
.tw-invitation-root .tw-stepper { display: flex; align-items: center; gap: 0.5rem; }
.tw-invitation-root .tw-toggle-btn,
.tw-invitation-root .tw-stepper-btn {
  background: #ffffff;
  color: #201b18;
  border: 1px solid #d3c4ba;
  border-radius: 999px;
  padding: 0.45rem 1rem;
  font-size: 0.78rem;
  font-weight: 500;
  cursor: pointer;
}
.tw-invitation-root .tw-stepper-btn { width: 2.25rem; height: 2.25rem; padding: 0; }
.tw-invitation-root .tw-stepper-value { min-width: 1.75rem; text-align: center; font-weight: 600; }
.tw-invitation-root .tw-toggle-btn[data-active="true"] {
  background: #62452d;
  color: #ffffff;
  border-color: #62452d;
}

/* 7. Cash Fund */
.tw-invitation-root .tw-gift-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
  max-width: 56rem;
  margin: 0 auto;
}
@container tw-page (min-width: 760px) {
  .tw-invitation-root .tw-gift-grid { grid-template-columns: 1fr 1fr; }
}
.tw-invitation-root .tw-gift-panel {
  background: #fff8f5;
  border-radius: 16px;
  padding: 1.75rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.tw-invitation-root .tw-gift-panel-header { display: flex; align-items: center; justify-content: space-between; color: #62452d; }
.tw-invitation-root .tw-gift-panel-title { font-size: 0.74rem; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase; }
.tw-invitation-root .tw-bank-list { display: flex; flex-direction: column; gap: 0.85rem; }
.tw-invitation-root .tw-bank-row {
  background: #f7ece6;
  border-radius: 12px;
  padding: 1.15rem 1.25rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}
.tw-invitation-root .tw-bank-info { display: flex; flex-direction: column; gap: 0.2rem; }
.tw-invitation-root .tw-bank-name { font-size: 0.7rem; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; color: #615e59; }
.tw-invitation-root .tw-bank-account { font-family: 'Playfair Display', serif; font-size: 1.5rem; font-weight: 500; color: #201b18; }
.tw-invitation-root .tw-bank-holder { font-size: 0.82rem; color: #4f453d; }
.tw-invitation-root .tw-copy-btn { padding: 0.45rem 0.9rem; font-size: 0.72rem; }
.tw-invitation-root .tw-qris-box {
  background: #f7ece6;
  border-radius: 12px;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.5rem;
}
.tw-invitation-root .tw-qris-code { width: 8.5rem; height: 8.5rem; background: #ffffff; padding: 0.65rem; border-radius: 10px; color: #201b18; }
.tw-invitation-root .tw-qris-label { margin: 0.25rem 0 0; font-size: 0.76rem; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; }
.tw-invitation-root .tw-qris-note { margin: 0; font-size: 0.76rem; color: #4f453d; }
.tw-invitation-root .tw-wishlist-link {
  display: flex; align-items: center; justify-content: space-between;
  background: #f1e6e1; border-radius: 10px; padding: 0.9rem 1.15rem; font-size: 0.85rem; font-weight: 500;
}
.tw-invitation-root .tw-wishlist-link:hover { background: #ebe0db; }

/* 8. Wishes: Balanced 2-Col Desktop Layout */
.tw-invitation-root .tw-wishes-layout {
  display: grid;
  grid-template-columns: 1fr;
  gap: 2rem;
  align-items: start;
}
@container tw-page (min-width: 820px) {
  .tw-invitation-root .tw-wishes-layout { grid-template-columns: 5fr 7fr; }
}
.tw-invitation-root .tw-wishes-form {
  background: #f7ece6;
  border-radius: 16px;
  padding: 1.75rem;
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}
.tw-invitation-root .tw-wishes-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 1rem; }
.tw-invitation-root .tw-wish-card {
  background: #fdf1ec;
  border-radius: 14px;
  padding: 1.35rem 1.5rem;
}
.tw-invitation-root .tw-wish-header { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; margin-bottom: 0.55rem; }
.tw-invitation-root .tw-wish-author-wrap { display: flex; align-items: center; gap: 0.6rem; }
.tw-invitation-root .tw-wish-author { font-weight: 600; }
.tw-invitation-root .tw-wish-pill {
  background: #ffffff; color: #62452d; padding: 0.15rem 0.55rem; border-radius: 999px; font-size: 0.68rem; font-weight: 600;
}
.tw-invitation-root .tw-wish-time { font-size: 0.78rem; color: #615e59; }
.tw-invitation-root .tw-wish-message { margin: 0; font-size: 0.92rem; line-height: 1.6; color: #4f453d; }

.tw-invitation-root .tw-footer-names { font-family: 'Playfair Display', serif; font-size: 1.7rem; font-weight: 400; }
.tw-invitation-root .tw-footer-sub, .tw-invitation-root .tw-footer-date { color: #4f453d; }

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
$css$
    ),
    (
      '019c0000-0000-7000-8000-000000000003'::uuid,
      '019c0000-0000-7000-8000-000000000103'::uuid,
      'Midnight Navy & Gold',
      $tokens${"--tw-logo-color": "#1A2639", "--tw-background-color": "#FAF8F5", "--tw-color": "#1A2639", "--tw-font-family": "'Lato', sans-serif"}$tokens$::jsonb,
      '["Lato", "Libre Baskerville"]'::jsonb,
      $css$
.tw-invitation-root {
  --tw-background-color: #FAF8F5;
  --tw-color: #1A2639;
  --tw-font-family: 'Lato', sans-serif;

  background-color: var(--tw-background-color);
  color: var(--tw-color);
  font-family: var(--tw-font-family);
}
.tw-invitation-root ::selection {
  background: #E5DFD3;
  color: #1A2639;
}
.tw-invitation-root :focus-visible {
  outline: 2px solid #B8924A;
  outline-offset: 2px;
}

/* Full-Bleed Architectural Bands */
.tw-invitation-root .tw-hero { background-color: #FAF8F5; padding-top: 2.5rem; }
.tw-invitation-root .tw-story { background-color: #F4F1EC; border-top: 1px solid rgba(184, 146, 74, 0.25); }
.tw-invitation-root .tw-countdown {
  background-color: #1A2639;
  color: #FAF8F5;
  border-top: 1px solid rgba(184, 146, 74, 0.5);
  border-bottom: 1px solid rgba(184, 146, 74, 0.5);
}
.tw-invitation-root .tw-occasions { background-color: #FAF8F5; }
.tw-invitation-root .tw-gallery { background-color: #F4F1EC; border-top: 1px solid rgba(184, 146, 74, 0.25); }
.tw-invitation-root .tw-rsvp { background-color: #FAF8F5; border-top: 1px solid rgba(184, 146, 74, 0.25); }
.tw-invitation-root .tw-cash-fund { background-color: #F4F1EC; border-top: 1px solid rgba(184, 146, 74, 0.25); }
.tw-invitation-root .tw-wishes { background-color: #FAF8F5; border-top: 1px solid rgba(184, 146, 74, 0.25); }
.tw-invitation-root .tw-footer { background-color: #1A2639; color: #FAF8F5; padding: 4rem 0; }

.tw-invitation-root .tw-section-title {
  font-family: 'Libre Baskerville', serif;
  font-size: clamp(1.7rem, 4.8cqi, 2.5rem);
  font-weight: 400;
  line-height: 1.25;
  color: #1A2639;
}
.tw-invitation-root .tw-section-subtitle { color: #4A5568; }
.tw-invitation-root .tw-section-rule { width: 4rem; background-color: #B8924A; }

/* 1. Classic Magazine Hero: Wide Photo ON TOP + Overlapping Ivory Title Card! */
.tw-invitation-root .tw-hero-grid {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.tw-invitation-root .tw-hero-media {
  order: -1;
  width: 100%;
}
.tw-invitation-root .tw-hero-frame {
  position: relative;
  overflow: hidden;
  border-radius: 10px;
  border: 1px solid rgba(184, 146, 74, 0.45);
}
.tw-invitation-root .tw-hero-img {
  width: 100%;
  height: 24rem;
  object-fit: cover;
}
@container tw-page (min-width: 720px) {
  .tw-invitation-root .tw-hero-img { height: 34rem; }
}
.tw-invitation-root .tw-hero-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(26, 38, 57, 0.55) 0%, transparent 45%);
}
.tw-invitation-root .tw-hero-caption {
  position: absolute;
  top: 1rem;
  left: 1rem;
  right: 1rem;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.5rem;
}
.tw-invitation-root .tw-hero-caption span {
  background: rgba(26, 38, 57, 0.8);
  color: #FAF8F5;
  border: 1px solid rgba(184, 146, 74, 0.45);
  padding: 0.3rem 0.65rem;
  border-radius: 4px;
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  white-space: nowrap;
}
.tw-invitation-root .tw-hero-content {
  position: relative;
  z-index: 10;
  margin-top: -4.5rem;
  width: calc(100% - 2rem);
  max-width: 46rem;
  background: #FAF8F5;
  border: 1px solid rgba(184, 146, 74, 0.55);
  border-radius: 10px;
  padding: 2.25rem 1.75rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
@container tw-page (min-width: 720px) {
  .tw-invitation-root .tw-hero-content {
    margin-top: -6.5rem;
    padding: 3rem 3.5rem;
  }
}
.tw-invitation-root .tw-monogram {
  width: 4rem;
  height: 4rem;
  border-radius: 999px;
  background: #EFECE6;
  border: 1px solid rgba(184, 146, 74, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 1.15rem;
}
.tw-invitation-root .tw-monogram-sm {
  width: 3.25rem;
  height: 3.25rem;
  background: #263650;
  margin-bottom: 0.25rem;
}
.tw-invitation-root .tw-monogram-inner {
  font-family: 'Libre Baskerville', serif;
  font-style: italic;
  font-size: 1.1rem;
  color: #1A2639;
}
.tw-invitation-root .tw-footer .tw-monogram-inner { color: #B8924A; }
.tw-invitation-root .tw-couple-names {
  margin: 0;
  font-family: 'Libre Baskerville', serif;
  font-size: clamp(2rem, 7.5cqi, 3.85rem);
  font-weight: 400;
  line-height: 1.15;
  letter-spacing: -0.015em;
  color: #1A2639;
  overflow-wrap: break-word;
}
.tw-invitation-root .tw-ampersand {
  font-style: italic;
  color: #B8924A;
  margin: 0 0.28em;
}
.tw-invitation-root .tw-wedding-meta {
  margin-top: 1.1rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #4A5568;
}
.tw-invitation-root .tw-meta-dot { width: 5px; height: 5px; border-radius: 999px; background: #B8924A; }
.tw-invitation-root .tw-hero-quote {
  margin: 1rem 0 0;
  max-width: 34rem;
  font-family: 'Libre Baskerville', serif;
  font-size: 1.05rem;
  font-style: italic;
  line-height: 1.7;
  color: #4A5568;
}

/* Guest Greeting Card */
.tw-invitation-root .tw-guest-greeting {
  margin: 2.5rem auto 0;
  max-width: 44rem;
  border-radius: 10px;
  background: #EFECE6;
  border: 1px solid rgba(184, 146, 74, 0.45);
  padding: 2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.75rem;
}
.tw-invitation-root .tw-guest-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.35rem 0.9rem;
  border-radius: 999px;
  background: #FAF8F5;
  border: 1px solid rgba(184, 146, 74, 0.45);
  color: #1A2639;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.tw-invitation-root .tw-guest-badge svg { color: #B8924A; }
.tw-invitation-root .tw-guest-salutation {
  margin: 0.2rem 0 0;
  font-family: 'Libre Baskerville', serif;
  font-size: 1.1rem;
  color: #1A2639;
}
.tw-invitation-root .tw-guest-name-plate {
  background: #FAF8F5;
  border: 1px solid rgba(184, 146, 74, 0.4);
  border-radius: 6px;
  padding: 0.75rem 1.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}
.tw-invitation-root .tw-guest-name-label {
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #5C6470;
}
.tw-invitation-root .tw-guest-name-value {
  font-family: 'Libre Baskerville', serif;
  font-size: 1.25rem;
  font-weight: 400;
  color: #1A2639;
}
.tw-invitation-root .tw-guest-copy { margin: 0.2rem 0 0.5rem; max-width: 30rem; font-size: 0.88rem; color: #4A5568; }

/* Buttons */
.tw-invitation-root .tw-btn-primary {
  background: #1A2639;
  color: #FAF8F5;
  border: 1px solid #1A2639;
  border-radius: 4px;
  padding: 0.78rem 1.6rem;
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.15em;
  text-transform: uppercase;
}
.tw-invitation-root .tw-btn-primary:hover { background: #263650; }
.tw-invitation-root .tw-btn-secondary {
  background: #FAF8F5;
  color: #1A2639;
  border: 1px solid rgba(184, 146, 74, 0.6);
  border-radius: 4px;
  padding: 0.72rem 1.25rem;
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.tw-invitation-root .tw-btn-secondary:hover { background: #EFECE6; }

/* 2. Love Story: Alternating Center-Spine Timeline with Gold Rings */
.tw-invitation-root .tw-story-quote {
  margin: 0 auto 3.5rem;
  max-width: 46rem;
  background: #FAF8F5;
  border: 1px solid rgba(184, 146, 74, 0.45);
  border-radius: 10px;
  padding: 2.25rem 2rem;
  text-align: center;
}
.tw-invitation-root .tw-story-quote-text {
  margin: 0;
  font-family: 'Libre Baskerville', serif;
  font-size: 1.15rem;
  font-style: italic;
  line-height: 1.8;
  color: #1A2639;
}
.tw-invitation-root .tw-story-quote-ref {
  margin-top: 1rem;
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #B8924A;
}
.tw-invitation-root .tw-story-timeline {
  position: relative;
  list-style: none;
  margin: 0 auto;
  padding: 0;
  max-width: 58rem;
  display: flex;
  flex-direction: column;
  gap: 2.5rem;
}
.tw-invitation-root .tw-story-timeline::before {
  content: "";
  position: absolute;
  top: 0.5rem;
  bottom: 0.5rem;
  left: 0.5rem;
  width: 1px;
  background: rgba(184, 146, 74, 0.55);
}
@container tw-page (min-width: 760px) {
  .tw-invitation-root .tw-story-timeline::before { left: 50%; transform: translateX(-50%); }
}
.tw-invitation-root .tw-story-item {
  position: relative;
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.75rem;
  padding-left: 1.85rem;
  align-items: center;
}
@container tw-page (min-width: 760px) {
  .tw-invitation-root .tw-story-item {
    grid-template-columns: 1fr 1fr;
    gap: 3.5rem;
    padding-left: 0;
  }
  .tw-invitation-root .tw-story-item:nth-child(odd) .tw-story-card { order: 1; }
  .tw-invitation-root .tw-story-item:nth-child(odd) .tw-story-photo-wrap { order: 2; }
  .tw-invitation-root .tw-story-item:nth-child(even) .tw-story-photo-wrap { order: 1; }
  .tw-invitation-root .tw-story-item:nth-child(even) .tw-story-card { order: 2; }
}
.tw-invitation-root .tw-story-pin {
  position: absolute;
  left: 0;
  top: 1.15rem;
  width: 1.05rem;
  height: 1.05rem;
  border-radius: 999px;
  background: #FAF8F5;
  border: 3px solid #B8924A;
  z-index: 2;
}
@container tw-page (min-width: 760px) {
  .tw-invitation-root .tw-story-pin { left: 50%; top: 50%; transform: translate(-50%, -50%); }
}
.tw-invitation-root .tw-story-card {
  background: #FAF8F5;
  border: 1px solid rgba(184, 146, 74, 0.4);
  border-radius: 8px;
  padding: 1.65rem;
}
.tw-invitation-root .tw-story-img {
  width: 100%;
  height: 13.5rem;
  object-fit: cover;
  border-radius: 6px;
  border: 1px solid rgba(184, 146, 74, 0.4);
}
.tw-invitation-root .tw-story-meta { display: flex; align-items: baseline; justify-content: space-between; }
.tw-invitation-root .tw-story-year { font-family: 'Libre Baskerville', serif; font-size: 1.35rem; color: #1A2639; }
.tw-invitation-root .tw-story-tag { font-size: 0.68rem; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #B8924A; }
.tw-invitation-root .tw-story-heading { margin: 0.35rem 0 0.5rem; font-family: 'Libre Baskerville', serif; font-size: 1.2rem; font-weight: 400; color: #1A2639; }
.tw-invitation-root .tw-story-text { margin: 0; font-size: 0.88rem; line-height: 1.65; color: #4A5568; }

/* 3. Full-Bleed Dark Midnight Navy Countdown Banner with Gold Vertical Dividers! */
.tw-invitation-root .tw-countdown .tw-container { max-width: 900px; text-align: center; }
.tw-invitation-root .tw-countdown .tw-section-title { color: #FAF8F5; }
.tw-invitation-root .tw-countdown .tw-section-subtitle { color: #CBD5E1; }
.tw-invitation-root .tw-countdown-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 1.05rem;
  border-radius: 999px;
  background: #263650;
  border: 1px solid rgba(184, 146, 74, 0.5);
  color: #FAF8F5;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  margin-bottom: 2.25rem;
}
.tw-invitation-root .tw-pulse-dot { background: #B8924A; }
.tw-invitation-root .tw-countdown-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  border-top: 1px solid rgba(184, 146, 74, 0.35);
  border-bottom: 1px solid rgba(184, 146, 74, 0.35);
}
@container tw-page (min-width: 600px) {
  .tw-invitation-root .tw-countdown-grid { grid-template-columns: repeat(4, 1fr); }
}
.tw-invitation-root .tw-countdown-unit {
  padding: 1.5rem 0.75rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.45rem;
}
@container tw-page (max-width: 599px) {
  .tw-invitation-root .tw-countdown-unit:nth-child(odd) {
    border-right: 1px solid rgba(184, 146, 74, 0.28);
  }
  .tw-invitation-root .tw-countdown-unit:nth-child(-n+2) {
    border-bottom: 1px solid rgba(184, 146, 74, 0.28);
  }
}
@container tw-page (min-width: 600px) {
  .tw-invitation-root .tw-countdown-unit {
    padding: 2rem 1rem;
    border-right: 1px solid rgba(184, 146, 74, 0.28);
  }
  .tw-invitation-root .tw-countdown-unit:last-child { border-right: none; }
}
.tw-invitation-root .tw-countdown-value {
  font-family: 'Libre Baskerville', serif;
  font-size: clamp(2rem, 5.5cqi, 3.25rem);
  line-height: 1;
  color: #FAF8F5;
}
.tw-invitation-root .tw-countdown-label {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #B8924A;
}
.tw-invitation-root .tw-countdown-verse {
  margin: 2rem 0 0;
  font-size: 0.88rem;
  font-style: italic;
  color: #CBD5E1;
}

/* 4. Architectural Occasions */
.tw-invitation-root .tw-occasions-list { display: grid; grid-template-columns: 1fr; gap: 1.75rem; }
@container tw-page (min-width: 760px) {
  .tw-invitation-root .tw-occasions-list { grid-template-columns: 1fr 1fr; }
}
.tw-invitation-root .tw-occasion-card {
  background: #ffffff;
  border: 1px solid rgba(184, 146, 74, 0.45);
  border-radius: 10px;
  padding: 2rem;
  display: flex;
  flex-direction: column;
}
.tw-invitation-root .tw-occasion-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem; }
.tw-invitation-root .tw-occasion-badge {
  background: #E5DFD3;
  color: #1A2639;
  border: 1px solid rgba(184, 146, 74, 0.4);
  padding: 0.3rem 0.7rem;
  border-radius: 4px;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.tw-invitation-root .tw-occasion-date { font-size: 0.78rem; font-weight: 700; color: #B8924A; }
.tw-invitation-root .tw-occasion-name { margin: 0; font-family: 'Libre Baskerville', serif; font-size: 1.7rem; font-weight: 400; color: #1A2639; }
.tw-invitation-root .tw-occasion-venue-title { margin: 0.4rem 0 1.35rem; color: #4A5568; }
.tw-invitation-root .tw-occasion-details { display: flex; flex-direction: column; gap: 0.75rem; margin-bottom: 1.5rem; flex: 1; }
.tw-invitation-root .tw-occasion-detail-row {
  display: flex; align-items: flex-start; gap: 0.85rem;
  background: #F4F1EC; border-radius: 6px; padding: 0.95rem 1rem; color: #B8924A;
}
.tw-invitation-root .tw-detail-label { display: block; font-size: 0.66rem; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #5C6470; }
.tw-invitation-root .tw-detail-value { margin: 0.2rem 0 0; font-size: 0.95rem; font-weight: 700; color: #1A2639; }
.tw-invitation-root .tw-detail-note { margin: 0.2rem 0 0; font-size: 0.82rem; color: #4A5568; }
.tw-invitation-root .tw-occasion-actions { display: flex; flex-wrap: wrap; gap: 0.75rem; }
.tw-invitation-root .tw-occasion-notes {
  margin-top: 1.75rem;
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.25rem;
  background: #EFECE6;
  border: 1px solid rgba(184, 146, 74, 0.35);
  border-radius: 10px;
  padding: 1.5rem;
}
@container tw-page (min-width: 720px) {
  .tw-invitation-root .tw-occasion-notes { grid-template-columns: 1fr 1fr; }
}
.tw-invitation-root .tw-note-item { display: flex; align-items: flex-start; gap: 0.85rem; color: #B8924A; }

/* 5. Structured Uniform 3-Column Editorial Gallery (Stitch Screen 3!) */
.tw-invitation-root .tw-gallery-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.25rem;
}
@container tw-page (min-width: 640px) {
  .tw-invitation-root .tw-gallery-grid { grid-template-columns: repeat(2, 1fr); }
}
@container tw-page (min-width: 900px) {
  .tw-invitation-root .tw-gallery-grid { grid-template-columns: repeat(3, 1fr); }
  .tw-invitation-root .tw-gallery-card:nth-child(4) { grid-column: span 2; }
}
.tw-invitation-root .tw-gallery-card {
  position: relative;
  margin: 0;
  overflow: hidden;
  border-radius: 8px;
  border: 1px solid rgba(184, 146, 74, 0.4);
}
.tw-invitation-root .tw-gallery-img {
  width: 100%;
  height: 17.5rem;
  object-fit: cover;
  transition: transform 600ms cubic-bezier(0.16, 1, 0.3, 1);
}
.tw-invitation-root .tw-gallery-card:hover .tw-gallery-img { transform: scale(1.04); }
.tw-invitation-root .tw-gallery-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(26, 38, 57, 0.78) 0%, transparent 50%);
}
.tw-invitation-root .tw-gallery-caption {
  position: absolute;
  left: 1.25rem;
  right: 1.25rem;
  bottom: 1.15rem;
  display: flex;
  flex-direction: column;
  color: #FAF8F5;
}
.tw-invitation-root .tw-gallery-title { font-family: 'Libre Baskerville', serif; font-size: 1.1rem; }
.tw-invitation-root .tw-gallery-sub { font-size: 0.75rem; color: #F3E5C8; }

/* 6. Smart RSVP */
.tw-invitation-root .tw-rsvp-form,
.tw-invitation-root .tw-rsvp-confirmation {
  max-width: 48rem;
  margin: 0 auto;
  background: #EFECE6;
  border: 1px solid rgba(184, 146, 74, 0.45);
  border-radius: 10px;
  padding: 2.25rem;
  display: flex;
  flex-direction: column;
  gap: 1.35rem;
}
.tw-invitation-root .tw-rsvp-confirmation { align-items: center; text-align: center; padding: 3rem 2rem; }
.tw-invitation-root .tw-confirmation-icon {
  width: 3rem; height: 3rem; border-radius: 999px; background: #1A2639; color: #B8924A;
  display: flex; align-items: center; justify-content: center;
}
.tw-invitation-root .tw-confirmation-title { margin: 0; font-family: 'Libre Baskerville', serif; font-size: 1.55rem; }
.tw-invitation-root .tw-confirmation-text { margin: 0; color: #4A5568; max-width: 28rem; }
.tw-invitation-root .tw-field-label { color: #1A2639; }
.tw-invitation-root .tw-input,
.tw-invitation-root .tw-select,
.tw-invitation-root .tw-textarea,
.tw-invitation-root .tw-field .tw-select-trigger {
  background: #ffffff;
  border: 1px solid rgba(184, 146, 74, 0.45);
  border-radius: 6px;
  color: #1A2639;
}
.tw-invitation-root .tw-input:focus,
.tw-invitation-root .tw-select:focus,
.tw-invitation-root .tw-textarea:focus,
.tw-invitation-root .tw-field .tw-select-trigger:focus-visible,
.tw-invitation-root .tw-field .tw-select-trigger[data-open] {
  border-color: #1A2639;
}
.tw-invitation-root .tw-field .tw-select-trigger svg {
  color: #B8924A;
}
.tw-invitation-root .tw-portal-root .tw-select-content {
  background: #FAF8F5;
  color: #1A2639;
  border: 1px solid rgba(184, 146, 74, 0.55);
  border-radius: 8px;
  box-shadow: 0 16px 36px -14px rgba(26, 38, 57, 0.25);
}
.tw-invitation-root .tw-portal-root .tw-select-item {
  border-radius: 4px;
  color: #1A2639;
}
.tw-invitation-root .tw-portal-root .tw-select-item:hover,
.tw-invitation-root .tw-portal-root .tw-select-item:focus,
.tw-invitation-root .tw-portal-root .tw-select-item[data-highlighted] {
  background: #E5DFD3;
  color: #1A2639;
}
.tw-invitation-root .tw-portal-root .tw-select-item:focus *,
.tw-invitation-root .tw-portal-root .tw-select-item[data-highlighted] * {
  color: #1A2639;
}
.tw-invitation-root .tw-portal-root .tw-select-item svg {
  color: #B8924A;
}
.tw-invitation-root .tw-rsvp-occasions { display: flex; flex-direction: column; gap: 0.75rem; }
.tw-invitation-root .tw-rsvp-occasion-row,
.tw-invitation-root .tw-rsvp-pax-row {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem;
  background: #FAF8F5; border: 1px solid rgba(184, 146, 74, 0.3); border-radius: 6px; padding: 1rem 1.25rem;
}
.tw-invitation-root .tw-rsvp-occ-title { display: block; font-weight: 700; font-size: 0.92rem; color: #1A2639; }
.tw-invitation-root .tw-rsvp-occ-sub { display: block; font-size: 0.8rem; color: #5C6470; }
.tw-invitation-root .tw-rsvp-toggle-group,
.tw-invitation-root .tw-stepper { display: flex; align-items: center; gap: 0.5rem; }
.tw-invitation-root .tw-toggle-btn,
.tw-invitation-root .tw-stepper-btn {
  background: #ffffff;
  color: #1A2639;
  border: 1px solid rgba(184, 146, 74, 0.55);
  border-radius: 4px;
  padding: 0.45rem 0.95rem;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}
.tw-invitation-root .tw-stepper-btn { width: 2.25rem; height: 2.25rem; padding: 0; }
.tw-invitation-root .tw-stepper-value { min-width: 1.75rem; text-align: center; font-weight: 700; }
.tw-invitation-root .tw-toggle-btn[data-active="true"] {
  background: #1A2639;
  color: #FAF8F5;
  border-color: #1A2639;
}

/* 7. Cash Fund */
.tw-invitation-root .tw-gift-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
  max-width: 56rem;
  margin: 0 auto;
}
@container tw-page (min-width: 760px) {
  .tw-invitation-root .tw-gift-grid { grid-template-columns: 1fr 1fr; }
}
.tw-invitation-root .tw-gift-panel {
  background: #FAF8F5;
  border: 1px solid rgba(184, 146, 74, 0.45);
  border-radius: 10px;
  padding: 1.75rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.tw-invitation-root .tw-gift-panel-header { display: flex; align-items: center; justify-content: space-between; color: #B8924A; }
.tw-invitation-root .tw-gift-panel-title { font-size: 0.72rem; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #1A2639; }
.tw-invitation-root .tw-bank-list { display: flex; flex-direction: column; gap: 0.85rem; }
.tw-invitation-root .tw-bank-row {
  background: #EFECE6;
  border: 1px solid rgba(184, 146, 74, 0.3);
  border-radius: 6px;
  padding: 1.15rem 1.25rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}
.tw-invitation-root .tw-bank-info { display: flex; flex-direction: column; gap: 0.2rem; }
.tw-invitation-root .tw-bank-name { font-size: 0.68rem; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #5C6470; }
.tw-invitation-root .tw-bank-account { font-family: 'Libre Baskerville', serif; font-size: 1.3rem; color: #1A2639; }
.tw-invitation-root .tw-bank-holder { font-size: 0.82rem; color: #4A5568; }
.tw-invitation-root .tw-copy-btn { padding: 0.45rem 0.9rem; font-size: 0.72rem; }
.tw-invitation-root .tw-qris-box {
  background: #EFECE6;
  border: 1px solid rgba(184, 146, 74, 0.3);
  border-radius: 6px;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.5rem;
}
.tw-invitation-root .tw-qris-code { width: 8.5rem; height: 8.5rem; background: #ffffff; padding: 0.65rem; border-radius: 6px; color: #1A2639; }
.tw-invitation-root .tw-qris-label { margin: 0.25rem 0 0; font-size: 0.74rem; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #1A2639; }
.tw-invitation-root .tw-qris-note { margin: 0; font-size: 0.76rem; color: #4A5568; }
.tw-invitation-root .tw-wishlist-link {
  display: flex; align-items: center; justify-content: space-between;
  background: #EFECE6; border: 1px solid rgba(184, 146, 74, 0.4); border-radius: 6px;
  padding: 0.9rem 1.15rem; font-size: 0.85rem; font-weight: 700; color: #1A2639;
}
.tw-invitation-root .tw-wishlist-link:hover { background: #E5DFD3; }

/* 8. Wishes */
.tw-invitation-root .tw-wishes-layout { display: grid; grid-template-columns: 1fr; gap: 2rem; align-items: start; }
@container tw-page (min-width: 820px) {
  .tw-invitation-root .tw-wishes-layout { grid-template-columns: 5fr 7fr; }
}
.tw-invitation-root .tw-wishes-form {
  background: #EFECE6;
  border: 1px solid rgba(184, 146, 74, 0.45);
  border-radius: 10px;
  padding: 1.75rem;
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}
.tw-invitation-root .tw-wishes-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 1rem; }
.tw-invitation-root .tw-wish-card {
  background: #ffffff;
  border: 1px solid rgba(184, 146, 74, 0.35);
  border-radius: 8px;
  padding: 1.35rem 1.5rem;
}
.tw-invitation-root .tw-wish-header { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; margin-bottom: 0.55rem; }
.tw-invitation-root .tw-wish-author-wrap { display: flex; align-items: center; gap: 0.6rem; }
.tw-invitation-root .tw-wish-author { font-weight: 700; color: #1A2639; }
.tw-invitation-root .tw-wish-pill {
  background: #E5DFD3; color: #1A2639; padding: 0.15rem 0.55rem; border-radius: 4px; font-size: 0.68rem; font-weight: 700;
}
.tw-invitation-root .tw-wish-time { font-size: 0.78rem; color: #5C6470; }
.tw-invitation-root .tw-wish-message { margin: 0; font-size: 0.92rem; line-height: 1.65; color: #4A5568; }

.tw-invitation-root .tw-footer-names { font-family: 'Libre Baskerville', serif; font-size: 1.5rem; font-weight: 400; color: #FAF8F5; }
.tw-invitation-root .tw-footer-sub { color: #CBD5E1; }
.tw-invitation-root .tw-footer-date { color: #B8924A; }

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
$css$
    ),
    (
      '019c0000-0000-7000-8000-000000000004'::uuid,
      '019c0000-0000-7000-8000-000000000104'::uuid,
      'Vintage Sepia Film',
      $tokens${"--tw-logo-color": "#3d3228", "--tw-background-color": "#ece5db", "--tw-color": "#261e17", "--tw-font-family": "'Lora', Georgia, serif"}$tokens$::jsonb,
      '["Cormorant Garamond", "Lora", "Pinyon Script"]'::jsonb,
      $css$
.tw-invitation-root {
  --tw-background-color: #ece5db;
  --tw-color: #261e17;
  --tw-font-family: 'Lora', Georgia, serif;

  background-color: var(--tw-background-color);
  color: var(--tw-color);
  font-family: var(--tw-font-family);
}
.tw-invitation-root ::selection {
  background: #574e45;
  color: #f5efe6;
}
.tw-invitation-root :focus-visible {
  outline: 2px solid #574e45;
  outline-offset: 2px;
}

/* Full-bleed vintage tonal bands */
.tw-invitation-root .tw-hero {
  padding: 0;
  background-color: #261e17;
}
.tw-invitation-root .tw-story { background-color: #ece5db; }
.tw-invitation-root .tw-countdown {
  background-color: #261e17;
  color: #f5efe6;
  padding: 4.25rem 0;
}
.tw-invitation-root .tw-occasions { background-color: #e4dcd0; }
.tw-invitation-root .tw-gallery { background-color: #ece5db; }
.tw-invitation-root .tw-rsvp { background-color: #e4dcd0; }
.tw-invitation-root .tw-cash-fund { background-color: #ece5db; }
.tw-invitation-root .tw-wishes { background-color: #e4dcd0; }
.tw-invitation-root .tw-footer {
  background: linear-gradient(180deg, #2d241c 0%, #1c1611 100%);
  color: #f5efe6;
  padding: 4.5rem 0;
}

/* Section Headings in Delicate Calligraphy Script */
.tw-invitation-root .tw-section-title {
  font-family: 'Pinyon Script', cursive;
  font-size: clamp(2.65rem, 7cqi, 4.1rem);
  font-weight: 400;
  line-height: 1.15;
  letter-spacing: 0.01em;
  color: #261e17;
}
.tw-invitation-root .tw-section-subtitle {
  color: #574e45;
  font-style: italic;
  font-size: 0.92rem;
}
.tw-invitation-root .tw-section-rule {
  width: 3.5rem;
  height: 1px;
  background-color: rgba(87, 78, 69, 0.45);
}

/* 1. FULL-BLEED MOODY SEPIA PHOTO HERO */
.tw-invitation-root .tw-hero-stage {
  position: relative;
  min-height: 31rem;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  padding: 5.5rem 0 6.5rem;
}
@container tw-page (min-width: 720px) {
  .tw-invitation-root .tw-hero-stage {
    min-height: 41rem;
    padding: 7rem 0 8rem;
  }
}
.tw-invitation-root .tw-hero-grid {
  position: static;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.tw-invitation-root .tw-hero-media {
  position: absolute;
  inset: 0;
  z-index: 0;
}
.tw-invitation-root .tw-hero-frame {
  position: relative;
  width: 100%;
  height: 100%;
}
.tw-invitation-root .tw-hero-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 35%;
  filter: sepia(46%) saturate(62%) contrast(94%) brightness(62%);
}
.tw-invitation-root .tw-hero-scrim {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 45%, rgba(38, 30, 23, 0.25), rgba(28, 22, 17, 0.65));
}
.tw-invitation-root .tw-hero-caption {
  position: absolute;
  left: 1.5rem;
  right: 1.5rem;
  bottom: 1.5rem;
  z-index: 3;
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  font-family: 'Cormorant Garamond', serif;
  font-size: 0.78rem;
  font-weight: 500;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: rgba(245, 239, 230, 0.88);
}
@container tw-page (min-width: 720px) {
  .tw-invitation-root .tw-hero-caption {
    left: 3rem;
    right: 3rem;
    bottom: 2.25rem;
  }
}
.tw-invitation-root .tw-hero-content {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  color: #f8f3eb;
}
/* Tall Oval Vintage Crest Monogram */
.tw-invitation-root .tw-monogram {
  width: 3.1rem;
  height: 4.2rem;
  border-radius: 999px;
  border: 1px solid rgba(245, 239, 230, 0.72);
  outline: 1px solid rgba(245, 239, 230, 0.28);
  outline-offset: 3px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 2rem;
  background: rgba(38, 30, 23, 0.22);
}
.tw-invitation-root .tw-monogram-sm {
  width: 2.8rem;
  height: 3.8rem;
  margin-bottom: 0.75rem;
}
.tw-invitation-root .tw-monogram-inner {
  font-family: 'Pinyon Script', cursive;
  font-size: 1.35rem;
  color: #f8f3eb;
}
.tw-invitation-root .tw-couple-names {
  margin: 0;
  font-family: 'Pinyon Script', cursive;
  font-size: clamp(3.35rem, 11cqi, 6rem);
  font-weight: 400;
  line-height: 1.05;
  color: #faf5ec;
  text-shadow: 0 2px 24px rgba(24, 18, 12, 0.45);
}
.tw-invitation-root .tw-ampersand {
  font-size: 0.85em;
  margin: 0 0.16em;
  color: #e6d7c3;
}
.tw-invitation-root .tw-wedding-meta {
  margin-top: 1.15rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  font-family: 'Cormorant Garamond', serif;
  font-size: 0.85rem;
  font-weight: 500;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: rgba(245, 239, 230, 0.92);
}
.tw-invitation-root .tw-meta-dot {
  width: 4px;
  height: 4px;
  border-radius: 999px;
  background: rgba(245, 239, 230, 0.7);
}
.tw-invitation-root .tw-hero-quote {
  margin: 1.25rem 0 0;
  max-width: 30rem;
  font-family: 'Cormorant Garamond', serif;
  font-size: 1.15rem;
  font-style: italic;
  color: rgba(245, 239, 230, 0.85);
}

/* 2. FULL-BLEED DARK TAUPE-UMBER GUEST GREETING BAND */
.tw-invitation-root .tw-greeting-band {
  width: 100%;
  background-color: #574e45;
  color: #f5efe6;
  padding: 4rem 0;
}
.tw-invitation-root .tw-guest-greeting {
  margin: 0 auto;
  max-width: 38rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.85rem;
  background: transparent;
  padding: 0;
}
.tw-invitation-root .tw-guest-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-family: 'Cormorant Garamond', serif;
  font-size: 0.78rem;
  font-weight: 500;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #e6dbcd;
}
.tw-invitation-root .tw-guest-salutation {
  margin: 0;
  font-family: 'Cormorant Garamond', serif;
  font-size: 1.45rem;
  font-style: italic;
  color: #faf5ec;
}
.tw-invitation-root .tw-guest-name-plate {
  border-top: 1px solid rgba(245, 239, 230, 0.28);
  border-bottom: 1px solid rgba(245, 239, 230, 0.28);
  padding: 0.85rem 1.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.tw-invitation-root .tw-guest-name-label {
  font-family: 'Cormorant Garamond', serif;
  font-size: 0.72rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #dfd4c5;
}
.tw-invitation-root .tw-guest-name-value {
  font-family: 'Pinyon Script', cursive;
  font-size: clamp(1.75rem, 5cqi, 2.35rem);
  font-weight: 400;
  color: #faf5ec;
}
.tw-invitation-root .tw-guest-copy {
  margin: 0.25rem 0 0.75rem;
  max-width: 30rem;
  font-size: 0.9rem;
  line-height: 1.75;
  color: #e8dfd3;
}
.tw-invitation-root .tw-greeting-cta {
  background: transparent;
  color: #faf5ec;
  border: 1px solid rgba(245, 239, 230, 0.65);
  border-radius: 3px;
  padding: 0.72rem 1.75rem;
}
.tw-invitation-root .tw-greeting-cta:hover {
  background: #faf5ec;
  color: #261e17;
}

/* Global Buttons */
.tw-invitation-root .tw-btn-primary {
  background: #261e17;
  color: #f5efe6;
  border: 1px solid #261e17;
  border-radius: 4px;
  padding: 0.78rem 1.6rem;
  font-family: 'Cormorant Garamond', serif;
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}
.tw-invitation-root .tw-btn-primary:hover { background: #3e3329; }
.tw-invitation-root .tw-btn-secondary {
  background: #f7f2eb;
  color: #261e17;
  border: 1px solid rgba(38, 30, 23, 0.3);
  border-radius: 4px;
  padding: 0.72rem 1.25rem;
  font-family: 'Cormorant Garamond', serif;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.15em;
  text-transform: uppercase;
}
.tw-invitation-root .tw-btn-secondary:hover { background: #e4dcd0; }

/* 3. MEMORY LANE: DASHED CENTER SPINE + POLAROID PHOTO FRAMES */
.tw-invitation-root .tw-story-quote {
  margin: 0 auto 3.5rem;
  max-width: 40rem;
  padding: 1.75rem 1.5rem;
  text-align: center;
  border-top: 1px solid rgba(38, 30, 23, 0.18);
  border-bottom: 1px solid rgba(38, 30, 23, 0.18);
}
.tw-invitation-root .tw-story-quote-text {
  margin: 0;
  font-family: 'Cormorant Garamond', serif;
  font-size: 1.35rem;
  font-style: italic;
  line-height: 1.65;
  color: #261e17;
}
.tw-invitation-root .tw-story-quote-ref {
  margin-top: 0.85rem;
  font-family: 'Cormorant Garamond', serif;
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #574e45;
}
.tw-invitation-root .tw-story-timeline {
  position: relative;
  list-style: none;
  margin: 0 auto;
  padding: 1rem 0;
  max-width: 54rem;
  display: flex;
  flex-direction: column;
  gap: 3rem;
}
/* Vintage Dashed Vertical Spine */
.tw-invitation-root .tw-story-timeline::before {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0.5rem;
  border-left: 1.5px dashed rgba(87, 78, 69, 0.6);
}
@container tw-page (min-width: 740px) {
  .tw-invitation-root .tw-story-timeline::before {
    left: 50%;
    transform: translateX(-50%);
  }
}
.tw-invitation-root .tw-story-item {
  position: relative;
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.15rem;
  padding-left: 1.85rem;
  align-items: center;
}
@container tw-page (min-width: 740px) {
  .tw-invitation-root .tw-story-item {
    grid-template-columns: 1fr 1fr;
    gap: 4.5rem;
    padding-left: 0;
  }
  .tw-invitation-root .tw-story-item:nth-child(odd) .tw-story-card {
    order: 1;
    text-align: right;
  }
  .tw-invitation-root .tw-story-item:nth-child(odd) .tw-story-meta {
    justify-content: flex-end;
    gap: 0.85rem;
  }
  .tw-invitation-root .tw-story-item:nth-child(odd) .tw-story-photo-wrap {
    order: 2;
    transform: rotate(1.1deg);
  }
  .tw-invitation-root .tw-story-item:nth-child(even) .tw-story-photo-wrap {
    order: 1;
    justify-self: end;
    transform: rotate(-1.2deg);
  }
  .tw-invitation-root .tw-story-item:nth-child(even) .tw-story-card {
    order: 2;
    text-align: left;
  }
}
.tw-invitation-root .tw-story-pin {
  position: absolute;
  left: 0.12rem;
  top: 1.25rem;
  width: 0.8rem;
  height: 0.8rem;
  border-radius: 999px;
  background: #574e45;
  border: 2px solid #ece5db;
  z-index: 2;
}
@container tw-page (min-width: 740px) {
  .tw-invitation-root .tw-story-pin {
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
  }
}
/* Polaroid Photo Frame */
.tw-invitation-root .tw-story-photo-wrap {
  width: 100%;
  max-width: 17.5rem;
  background: #fcfaf6;
  padding: 0.65rem 0.65rem 2.35rem;
  box-shadow: 0 14px 28px -12px rgba(38, 30, 23, 0.24);
  transition: transform 280ms cubic-bezier(0.16, 1, 0.3, 1);
}
.tw-invitation-root .tw-story-photo-wrap:hover {
  transform: rotate(0deg) translateY(-2px);
}
.tw-invitation-root .tw-story-img {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  filter: sepia(22%) contrast(96%);
}
/* Borderless Editorial Text Opposite Polaroid */
.tw-invitation-root .tw-story-card {
  background: transparent;
  padding: 0.25rem 0;
}
.tw-invitation-root .tw-story-meta {
  display: flex;
  align-items: baseline;
  gap: 0.75rem;
}
.tw-invitation-root .tw-story-year {
  font-family: 'Pinyon Script', cursive;
  font-size: 2rem;
  line-height: 1;
  color: #574e45;
}
.tw-invitation-root .tw-story-tag {
  font-family: 'Cormorant Garamond', serif;
  font-size: 0.76rem;
  font-weight: 600;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #70655a;
}
.tw-invitation-root .tw-story-heading {
  margin: 0.3rem 0 0.5rem;
  font-family: 'Cormorant Garamond', serif;
  font-size: 1.55rem;
  font-weight: 500;
  color: #261e17;
}
.tw-invitation-root .tw-story-text {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.7;
  color: #4a4037;
}

/* 4. DEEP ESPRESSO SINGLE-CAPSULE COLON COUNTDOWN */
.tw-invitation-root .tw-countdown .tw-container {
  max-width: 720px;
  text-align: center;
}
.tw-invitation-root .tw-countdown .tw-section-title {
  color: #f5efe6;
}
.tw-invitation-root .tw-countdown .tw-section-subtitle {
  color: #d6cbbd;
}
.tw-invitation-root .tw-countdown-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 0.95rem;
  border-radius: 999px;
  background: rgba(245, 239, 230, 0.1);
  border: 1px solid rgba(245, 239, 230, 0.2);
  color: #e8dfd3;
  font-family: 'Cormorant Garamond', serif;
  font-size: 0.76rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  margin-bottom: 1.75rem;
}
.tw-invitation-root .tw-pulse-dot { background: #d8c3a5; }
.tw-invitation-root .tw-countdown-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  max-width: 31rem;
  margin: 0 auto;
  background: rgba(255, 248, 238, 0.14);
  border: 1px solid rgba(245, 239, 230, 0.16);
  border-radius: 10px;
  padding: 1.35rem 0.75rem;
}
.tw-invitation-root .tw-countdown-unit {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
  padding: 0.25rem 0.25rem;
}
.tw-invitation-root .tw-countdown-unit:not(:last-child)::after {
  content: ":";
  position: absolute;
  right: -0.15rem;
  top: 0.1rem;
  font-family: 'Cormorant Garamond', serif;
  font-size: clamp(1.5rem, 4.5cqi, 2.3rem);
  color: rgba(245, 239, 230, 0.65);
}
.tw-invitation-root .tw-countdown-value {
  font-family: 'Cormorant Garamond', serif;
  font-size: clamp(1.75rem, 5cqi, 2.75rem);
  font-weight: 500;
  line-height: 1;
  color: #faf5ec;
}
.tw-invitation-root .tw-countdown-label {
  font-family: 'Cormorant Garamond', serif;
  font-size: 0.66rem;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #d6cbbd;
}
.tw-invitation-root .tw-countdown-verse {
  margin: 1.85rem 0 0;
  font-size: 0.88rem;
  font-style: italic;
  color: #d6cbbd;
}

/* 5. OCCASIONS — VINTAGE STATIONERY CARDS */
.tw-invitation-root .tw-occasions-list {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.75rem;
}
@container tw-page (min-width: 760px) {
  .tw-invitation-root .tw-occasions-list { grid-template-columns: 1fr 1fr; }
}
.tw-invitation-root .tw-occasion-card {
  background: #f5efe6;
  border: 1px solid rgba(38, 30, 23, 0.18);
  border-radius: 6px;
  padding: 2rem;
  display: flex;
  flex-direction: column;
}
.tw-invitation-root .tw-occasion-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
}
.tw-invitation-root .tw-occasion-badge {
  background: #e4dcd0;
  color: #261e17;
  padding: 0.28rem 0.7rem;
  border-radius: 3px;
  font-family: 'Cormorant Garamond', serif;
  font-size: 0.74rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.tw-invitation-root .tw-occasion-date {
  font-family: 'Cormorant Garamond', serif;
  font-size: 0.85rem;
  font-weight: 600;
  color: #574e45;
}
.tw-invitation-root .tw-occasion-name {
  margin: 0;
  font-family: 'Cormorant Garamond', serif;
  font-size: 2rem;
  font-weight: 500;
  color: #261e17;
}
.tw-invitation-root .tw-occasion-venue-title {
  margin: 0.35rem 0 1.35rem;
  font-style: italic;
  color: #574e45;
}
.tw-invitation-root .tw-occasion-details {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
  flex: 1;
}
.tw-invitation-root .tw-occasion-detail-row {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  background: #ece5db;
  border-radius: 4px;
  padding: 0.95rem 1rem;
  color: #574e45;
}
.tw-invitation-root .tw-detail-label {
  display: block;
  font-family: 'Cormorant Garamond', serif;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #574e45;
}
.tw-invitation-root .tw-detail-value {
  margin: 0.2rem 0 0;
  font-size: 0.92rem;
  font-weight: 500;
  color: #261e17;
}
.tw-invitation-root .tw-detail-note { margin: 0.2rem 0 0; font-size: 0.82rem; color: #574e45; }
.tw-invitation-root .tw-occasion-actions { display: flex; flex-wrap: wrap; gap: 0.75rem; }
.tw-invitation-root .tw-occasion-notes {
  margin-top: 1.75rem;
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.25rem;
  background: #ece5db;
  border: 1px solid rgba(38, 30, 23, 0.14);
  border-radius: 6px;
  padding: 1.5rem;
}
@container tw-page (min-width: 720px) {
  .tw-invitation-root .tw-occasion-notes { grid-template-columns: 1fr 1fr; }
}
.tw-invitation-root .tw-note-item { display: flex; align-items: flex-start; gap: 0.85rem; color: #574e45; }

/* 6. GALLERY — POLAROID MATTE MUSEUM FRAMES */
.tw-invitation-root .tw-gallery-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
}
@container tw-page (min-width: 640px) {
  .tw-invitation-root .tw-gallery-grid { grid-template-columns: repeat(2, 1fr); }
}
@container tw-page (min-width: 900px) {
  .tw-invitation-root .tw-gallery-grid { grid-template-columns: repeat(3, 1fr); }
  .tw-invitation-root .tw-gallery-card:first-child { grid-row: span 2; }
  .tw-invitation-root .tw-gallery-card:first-child .tw-gallery-img { height: calc(100% - 3.25rem); min-height: 30rem; }
}
.tw-invitation-root .tw-gallery-card {
  position: relative;
  margin: 0;
  background: #fcfaf6;
  padding: 0.7rem 0.7rem 0.9rem;
  box-shadow: 0 12px 26px -14px rgba(38, 30, 23, 0.24);
  display: flex;
  flex-direction: column;
}
.tw-invitation-root .tw-gallery-img {
  width: 100%;
  height: 15.5rem;
  object-fit: cover;
  filter: sepia(26%) contrast(96%);
  transition: filter 450ms ease, transform 500ms cubic-bezier(0.16, 1, 0.3, 1);
}
.tw-invitation-root .tw-gallery-card:hover .tw-gallery-img {
  filter: sepia(0%) contrast(100%);
}
.tw-invitation-root .tw-gallery-scrim { display: none; }
.tw-invitation-root .tw-gallery-caption {
  padding-top: 0.75rem;
  display: flex;
  flex-direction: column;
  text-align: center;
  color: #261e17;
}
.tw-invitation-root .tw-gallery-title {
  font-family: 'Cormorant Garamond', serif;
  font-size: 1.25rem;
  font-weight: 500;
}
.tw-invitation-root .tw-gallery-sub {
  font-size: 0.76rem;
  font-style: italic;
  color: #574e45;
}

/* 7. SMART RSVP */
.tw-invitation-root .tw-rsvp-form,
.tw-invitation-root .tw-rsvp-confirmation {
  max-width: 46rem;
  margin: 0 auto;
  background: #f5efe6;
  border: 1px solid rgba(38, 30, 23, 0.18);
  border-radius: 6px;
  padding: 2.25rem;
  display: flex;
  flex-direction: column;
  gap: 1.35rem;
}
.tw-invitation-root .tw-rsvp-confirmation { align-items: center; text-align: center; padding: 3rem 2rem; }
.tw-invitation-root .tw-confirmation-icon {
  width: 3rem; height: 3rem; border-radius: 999px; background: #261e17; color: #f5efe6;
  display: flex; align-items: center; justify-content: center;
}
.tw-invitation-root .tw-confirmation-title { margin: 0; font-family: 'Cormorant Garamond', serif; font-size: 1.85rem; }
.tw-invitation-root .tw-confirmation-text { margin: 0; color: #574e45; max-width: 28rem; }
.tw-invitation-root .tw-field-label {
  font-family: 'Cormorant Garamond', serif;
  font-size: 0.76rem;
  letter-spacing: 0.16em;
  color: #574e45;
}
.tw-invitation-root .tw-input,
.tw-invitation-root .tw-select,
.tw-invitation-root .tw-textarea,
.tw-invitation-root .tw-field .tw-select-trigger {
  background: #fcfaf6;
  border: 1px solid rgba(38, 30, 23, 0.25);
  border-radius: 4px;
  color: #261e17;
}
.tw-invitation-root .tw-input:focus,
.tw-invitation-root .tw-select:focus,
.tw-invitation-root .tw-textarea:focus,
.tw-invitation-root .tw-field .tw-select-trigger:focus-visible,
.tw-invitation-root .tw-field .tw-select-trigger[data-open] {
  border-color: #261e17;
}
.tw-invitation-root .tw-field .tw-select-trigger svg { color: #574e45; }
.tw-invitation-root .tw-portal-root .tw-select-content {
  background: #fcfaf6;
  color: #261e17;
  border: 1px solid rgba(38, 30, 23, 0.25);
  border-radius: 6px;
  box-shadow: 0 16px 36px -14px rgba(38, 30, 23, 0.26);
}
.tw-invitation-root .tw-portal-root .tw-select-item {
  border-radius: 4px;
  color: #261e17;
}
.tw-invitation-root .tw-portal-root .tw-select-item:hover,
.tw-invitation-root .tw-portal-root .tw-select-item:focus,
.tw-invitation-root .tw-portal-root .tw-select-item[data-highlighted] {
  background: #e4dcd0;
  color: #261e17;
}
.tw-invitation-root .tw-portal-root .tw-select-item:focus *,
.tw-invitation-root .tw-portal-root .tw-select-item[data-highlighted] * {
  color: #261e17;
}
.tw-invitation-root .tw-portal-root .tw-select-item svg { color: #574e45; }
.tw-invitation-root .tw-rsvp-occasions { display: flex; flex-direction: column; gap: 0.75rem; }
.tw-invitation-root .tw-rsvp-occasion-row,
.tw-invitation-root .tw-rsvp-pax-row {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem;
  background: #ece5db; border-radius: 4px; padding: 1rem 1.25rem;
}
.tw-invitation-root .tw-rsvp-occ-title { display: block; font-weight: 600; font-size: 0.92rem; color: #261e17; }
.tw-invitation-root .tw-rsvp-occ-sub { display: block; font-size: 0.8rem; font-style: italic; color: #574e45; }
.tw-invitation-root .tw-rsvp-toggle-group,
.tw-invitation-root .tw-stepper { display: flex; align-items: center; gap: 0.5rem; }
.tw-invitation-root .tw-toggle-btn,
.tw-invitation-root .tw-stepper-btn {
  background: #fcfaf6;
  color: #261e17;
  border: 1px solid rgba(38, 30, 23, 0.3);
  border-radius: 4px;
  padding: 0.45rem 0.95rem;
  font-size: 0.78rem;
  cursor: pointer;
}
.tw-invitation-root .tw-stepper-btn { width: 2.25rem; height: 2.25rem; padding: 0; }
.tw-invitation-root .tw-stepper-value { min-width: 1.75rem; text-align: center; font-weight: 600; }
.tw-invitation-root .tw-toggle-btn[data-active="true"] {
  background: #261e17;
  color: #f5efe6;
  border-color: #261e17;
}

/* 8. CASH FUND & REGISTRY */
.tw-invitation-root .tw-gift-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
  max-width: 56rem;
  margin: 0 auto;
}
@container tw-page (min-width: 760px) {
  .tw-invitation-root .tw-gift-grid { grid-template-columns: 1fr 1fr; }
}
.tw-invitation-root .tw-gift-panel {
  background: #f5efe6;
  border: 1px solid rgba(38, 30, 23, 0.18);
  border-radius: 6px;
  padding: 1.75rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.tw-invitation-root .tw-gift-panel-header { display: flex; align-items: center; justify-content: space-between; color: #574e45; }
.tw-invitation-root .tw-gift-panel-title {
  font-family: 'Cormorant Garamond', serif;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #261e17;
}
.tw-invitation-root .tw-bank-list { display: flex; flex-direction: column; gap: 0.85rem; }
.tw-invitation-root .tw-bank-row {
  background: #ece5db;
  border-radius: 4px;
  padding: 1.15rem 1.25rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}
.tw-invitation-root .tw-bank-info { display: flex; flex-direction: column; gap: 0.2rem; }
.tw-invitation-root .tw-bank-name {
  font-family: 'Cormorant Garamond', serif;
  font-size: 0.74rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #574e45;
}
.tw-invitation-root .tw-bank-account { font-family: 'Cormorant Garamond', serif; font-size: 1.55rem; font-weight: 600; color: #261e17; }
.tw-invitation-root .tw-bank-holder { font-size: 0.82rem; font-style: italic; color: #574e45; }
.tw-invitation-root .tw-copy-btn { padding: 0.45rem 0.9rem; font-size: 0.74rem; }
.tw-invitation-root .tw-qris-box {
  background: #ece5db;
  border-radius: 4px;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.5rem;
}
.tw-invitation-root .tw-qris-code { width: 8.5rem; height: 8.5rem; background: #fcfaf6; padding: 0.65rem; border-radius: 4px; color: #261e17; }
.tw-invitation-root .tw-qris-label { margin: 0.25rem 0 0; font-family: 'Cormorant Garamond', serif; font-size: 0.8rem; font-weight: 600; letter-spacing: 0.15em; text-transform: uppercase; }
.tw-invitation-root .tw-qris-note { margin: 0; font-size: 0.76rem; color: #574e45; }
.tw-invitation-root .tw-wishlist-link {
  display: flex; align-items: center; justify-content: space-between;
  background: #e4dcd0; border-radius: 4px; padding: 0.9rem 1.15rem; font-size: 0.88rem; color: #261e17;
}
.tw-invitation-root .tw-wishlist-link:hover { background: #dad0c2; }

/* 9. WISHES */
.tw-invitation-root .tw-wishes-layout { display: grid; grid-template-columns: 1fr; gap: 2rem; align-items: start; }
@container tw-page (min-width: 820px) {
  .tw-invitation-root .tw-wishes-layout { grid-template-columns: 5fr 7fr; }
}
.tw-invitation-root .tw-wishes-form {
  background: #f5efe6;
  border: 1px solid rgba(38, 30, 23, 0.18);
  border-radius: 6px;
  padding: 1.75rem;
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}
.tw-invitation-root .tw-wishes-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 1rem; }
.tw-invitation-root .tw-wish-card {
  background: #f5efe6;
  border: 1px solid rgba(38, 30, 23, 0.14);
  border-radius: 6px;
  padding: 1.35rem 1.5rem;
}
.tw-invitation-root .tw-wish-header { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; margin-bottom: 0.55rem; }
.tw-invitation-root .tw-wish-author-wrap { display: flex; align-items: center; gap: 0.6rem; }
.tw-invitation-root .tw-wish-author { font-weight: 600; color: #261e17; }
.tw-invitation-root .tw-wish-pill {
  background: #e4dcd0; color: #261e17; padding: 0.15rem 0.55rem; border-radius: 3px; font-size: 0.68rem; font-weight: 600;
}
.tw-invitation-root .tw-wish-time { font-size: 0.78rem; font-style: italic; color: #574e45; }
.tw-invitation-root .tw-wish-message { margin: 0; font-size: 0.9rem; line-height: 1.7; color: #4a4037; }

.tw-invitation-root .tw-footer-names { font-family: 'Pinyon Script', cursive; font-size: 2.35rem; font-weight: 400; color: #faf5ec; }
.tw-invitation-root .tw-footer-sub { color: #d6cbbd; }
.tw-invitation-root .tw-footer-date { color: #c7b8a3; }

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
$css$
    )
  ) AS catalog(design_id, version_id, name, tokens, fonts, css)
  LOOP
    INSERT INTO public.designs (id, kind, name, studio_published)
    VALUES (item.design_id, 'studio', item.name, true)
    ON CONFLICT (id) DO NOTHING;

    -- BEFORE INSERT checks monotonicity even on conflict.
    INSERT INTO public.design_versions (
      id, design_id, version_number, source, tokens_json, google_fonts_json,
      sanitized_css, sanitizer_version
    )
    SELECT item.version_id, item.design_id, 1, 'studio_seed', item.tokens, item.fonts, item.css, '1'
    WHERE NOT EXISTS (SELECT FROM public.design_versions WHERE id = item.version_id);

    UPDATE public.designs
    SET
      current_version_id = COALESCE(current_version_id, item.version_id),
      studio_published_version_id = CASE
        WHEN studio_published AND studio_published_version_id IS NULL THEN item.version_id
        ELSE studio_published_version_id
      END
    WHERE id = item.design_id
      AND (
        current_version_id IS NULL
        OR (studio_published AND studio_published_version_id IS NULL)
      );
  END LOOP;
END
$catalog$;
