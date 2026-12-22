# PROJECT BRIEF — Master Tax Service, LLC website
FROM: Agent 1 (Orchestrator) · TO: all agents · STATUS: READY

## Business facts (confirmed from the owner's own files — use exactly)
- Legal name: **Master Tax Service, LLC** (short: "Master Tax Service")
- Office: **1020 Elden St, Suite 203, Herndon, VA 20170**
- Phone: **703-657-0344** → `tel:+17036570344`
- Email: **info@imuleta.com** → `mailto:info@imuleta.com` (always pair with a warning not to email SSNs, W-2s or tax documents)
- Experience: **over 18 years** in business
- Service area: Herndon, Reston, Sterling, Chantilly, Fairfax, Fairfax County, Loudoun County, Northern Virginia, and remote clients nationwide.
- States: ASSUMPTION — federal (IRS) + Virginia primarily; other states' returns for clients who lived/earned there or are served remotely (e.g., Maryland, DC). Write "Virginia and other states" and use placeholder `[STATES_SERVED]` where a precise list is needed.
- Site URL: **https://tax.imuleta.com** (use the placeholder `[DOMAIN]` only inside canonical / og:url / JSON-LD / sitemap; write it as `https://[DOMAIN]/path/`). Note: the old domain mastertaxservice-va.com has expired — never mention it.
- Owner/CEO: Ifnan Dewo, PhD (team bios beyond him use placeholders; any sample names must be Oromo or English names, e.g. "Tolera", "Chaltu", "Sarah", "James").

## The two apps (real, live)
1. **Master Tax Service, LLC app** (client app for OUR clients). iOS: https://apps.apple.com/us/app/id6759472758 · Android package com.mastertaxservice.app → https://play.google.com/store/apps/details?id=com.mastertaxservice.app
   Features: book/manage appointments; scan tax documents with phone camera and send securely; share documents; review & sign documents sent by the office; service fee schedule & how to pay; IRS refund status tracker link; tax-law updates & reminders; quick tax estimator; document checklist; FAQs; one-tap call/email/directions; fingerprint/face unlock; delete account anytime in-app. Does NOT process payments. Free. US only.
   App privacy policy currently at https://imdewo.github.io/mastertaxservice-privacy
2. **Tax Service Office Platform** (B2B SaaS — tax offices subscribe to run their OWN branded app for their clients). iOS bundle/Android package com.mastertaxservice.platform → Android https://play.google.com/store/apps/details?id=com.mastertaxservice.platform ; iOS link = placeholder `[PLATFORM_IOS_URL]`.
   For offices: set up in minutes; office name & logo throughout the app; manage clients, appointments, documents, FAQs, tax updates, announcements; private invite codes so only your clients join; cancel anytime.
   For clients: join with office code + invite; book appointments; scan & upload documents; review & sign; read the office's updates/FAQs; Face ID / fingerprint sign-in.
   Security: each office sees only its own clients; admin accounts protected by authenticator code; in-app account deletion; no selling data, no ads.
   Pricing: **Monthly $25/month (first month $15 for first-time offices) or Yearly $260/year**; auto-renews until cancelled; payments via Stripe. Mark pricing "subject to change; see in-app Subscription screen".
   It is a technology provider: it does not prepare returns or give tax advice.
   Platform legal: Privacy https://legal.imuleta.com/privacy/ · Terms https://legal.imuleta.com/terms/ · contact info@imuleta.com
- "Client Portal" = the Master Tax Service app (page /our-apps/master-tax-service-app/). Secure document delivery today: the app's scan-and-send, or secure Dropbox/Adobe Acrobat Sign links the office sends.

## Sitemap (root-absolute links, trailing slash; each page = folder/index.html in src/)
/ · /services/tax-preparation/ · /services/efiling/ · /services/tax-consultancy/ · /services/other-services/ · /general-information/ (anchors #deadlines #checklists #faq #security) · /tax-laws-update/ · /our-apps/ · /our-apps/master-tax-service-app/ · /our-apps/tax-office-platform/ · /about-us/ (anchors #story #team #contact #directions #appointment) · /support/ · /privacy-policy/ · /terms-of-use/ · /404.html

## How to write a page (MANDATORY template)
```html
<!DOCTYPE html>
<html lang="en">
<head>
<!--#include head-common-->
<title>… | Master Tax Service, LLC — Herndon, VA</title>   (≤ 60–65 chars ideal)
<meta name="description" content="…">                    (140–160 chars, mention Herndon/Northern Virginia where natural)
<link rel="canonical" href="https://[DOMAIN]/path/">
<meta property="og:type" content="website"><meta property="og:title" content="…"><meta property="og:description" content="…"><meta property="og:url" content="https://[DOMAIN]/path/"><meta property="og:image" content="https://[DOMAIN]/assets/img/og-image.png">
(+ optional JSON-LD: BreadcrumbList, FAQPage, Service, SoftwareApplication, Article)
</head>
<body>
<!--#include header-->
<main id="main">
  <section class="page-hero"><div class="container">
    <nav class="breadcrumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li aria-current="page">…</li></ol></nav>
    <span class="eyebrow">…</span><h1>…</h1><p class="lead">…</p>
  </div></section>
  … sections …
</main>
<!--#include footer-->
</body></html>
```
Exactly ONE h1 per page, logical h2/h3 order. Do NOT write your own header/footer/nav. Do NOT add scripts (main.js is included); if a page truly needs behavior, report it instead.

## Design system — use ONLY these classes (see src/assets/css/styles.css)
Layout: `container`, `narrow`, `section`, `section-sm`, `section-alt` (cream band), `band-dark`, `section-head` (+`center`), `grid grid-2|grid-3|grid-4`, `split` (+`split-wide`).
Components: `card` (+`card-accent`), `icon-badge` (holds a 24×24 inline stroke SVG icon, `aria-hidden="true"`), `card-link`, `check-list`, `steps` (ol with li>h3+p), `notice notice-info|notice-secure|notice-warn` (with `<strong>` title), `disclaimer`, `faq` (wrapper) > `details` > `summary` + `div.faq-body`, `table-wrap` > `table`, `btn btn-primary|btn-navy|btn-outline|btn-light|btn-ghost-light` (+`btn-sm`), `btn-row`, `cta-band`, `pill-list`, `anchor-nav`, `tag`/`tag-navy`, `store-badges` > `a.store-badge` (svg + `<span>Download on the<strong>App Store</strong></span>`), `article-card` + `.meta`, `filter-bar[data-filter-bar]` > `button[data-filter="all|federal|virginia|business|nonprofit"][aria-pressed]` and items with `data-category="…"` (JS handles filtering), `prose`, `muted`, `text-center`, `mt-2`, `mb-2`.
Forms: `form.form[data-validate][action="[FORM_ENDPOINT_URL]"][method="post"][novalidate]` with `.field` > label + input + `.hint` + `<p class="error-msg" id="…-err" aria-live="polite"></p>`, `.form-row`, `.checkbox`, honeypot `<div class="hp-field" aria-hidden="true"><label>Leave blank<input class="hp-input" name="_gotcha" tabindex="-1" autocomplete="off"></label></div>`, `<div class="form-status" role="status" tabindex="-1"></div>`.
Placeholders: wrap any owner-editable value visible on page in `<span class="ph">[PLACEHOLDER_NAME]</span>`. Placeholder names are UPPER_SNAKE in square brackets. Inside attributes just use the raw bracket text.
Approved placeholders: [OFFICE_HOURS] [YEAR_FOUNDED] [DOMAIN] [FORM_ENDPOINT_URL] [GOOGLE_MAPS_EMBED_URL] [GOOGLE_MAPS_DIRECTIONS_LINK] [PARKING_AND_DIRECTIONS_NOTE] [CREDENTIALS] [PTIN_NOTE] [EFILE_PROVIDER_STATUS] [STATES_SERVED] [PLATFORM_IOS_URL] [TEAM_MEMBER_NAME] [TEAM_MEMBER_BIO] [OWNER_BIO] [PRICING_DETAILS] [BOOKING_URL] [CLIENT_REVIEW] [ARTICLE_DATE] [SOCIAL_LINKS] [EFFECTIVE_DATE]. Need a new one? Use the same style and list it in your report.

## Copy rules (Agent 3 standards)
- Plain English, reassuring, authoritative, short paragraphs. Emphasize 18+ years, accuracy, confidentiality, personal care, year-round availability.
- NEVER: "guaranteed maximum refund", "guaranteed", "audit-proof", "fastest", invented statistics, invented reviews/testimonials, specific credential claims (EA/CPA/IRS Authorized e-file Provider) — use [CREDENTIALS] / [EFILE_PROVIDER_STATUS] instead.
- NEVER state specific current-year tax figures (brackets, standard deduction amounts, contribution limits, mileage rates) or specific law details as fact. Dates: only long-standing general deadlines, phrased "typically April 15 (or the next business day)", and always add "verify current deadlines at IRS.gov and tax.virginia.gov".
- Every page that discusses tax matters ends with a `.disclaimer` line (general information only, not advice until an engagement letter is signed).
- Security: never ask for SSN/ITIN/EIN/bank numbers in forms; repeatedly point people to the app's secure scan-and-send or secure links from the office.
- Accessibility: alt text on meaningful images; decorative SVG `aria-hidden="true"`; descriptive link text (no "click here"); external links that open new tabs must say so (`<span class="visually-hidden">(opens in a new tab)</span>`) and use rel="noopener".

## Reporting format (end of your work)
FROM: / TO: Agent 1 / STATUS: READY / DELIVERABLE: files created / ASSUMPTIONS & PLACEHOLDERS: list
