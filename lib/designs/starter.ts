export const starterCss = `
:root { background:var(--tw-bg); color:var(--tw-ink); font-family:var(--tw-font-body); line-height:1.6 }
#tw-hero { padding-block:clamp(3rem,10cqi,8rem); text-align:center }
.tw-hero-img { width:100%; max-height:60vh; object-fit:cover; border-radius:var(--tw-radius) }
.tw-couple-names,.tw-cover-names { font-family:var(--tw-font-display); font-size:clamp(2rem,8cqi,6rem); line-height:1.1 }
.tw-ampersand { font-family:var(--tw-font-script); color:var(--tw-accent) }
.tw-section-title { font-family:var(--tw-font-display); font-size:clamp(2rem,5cqi,4rem) }
.tw-section-subtitle,.tw-wedding-date { color:var(--tw-ink-muted) }
.tw-section-rule { background:var(--tw-accent) }
.tw-nav,.tw-story-card { background:var(--tw-surface); border-bottom:1px solid var(--tw-border) }
.tw-cover-cta { border-radius:var(--tw-radius); padding:1rem 2rem; background:var(--tw-accent); color:var(--tw-accent-ink) }
.tw-story-quote { text-align:center; font-family:var(--tw-font-display); font-size:1.6rem }
.tw-footer-names { font-family:var(--tw-font-script); font-size:2.5rem }
`.trim();
