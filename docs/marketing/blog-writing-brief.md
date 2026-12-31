# Tagioo blog writing brief

Source of truth for anyone (human or AI) writing a Tagioo blog post. Posts live as Markdown in
`docs/marketing/blog/<slug>.md` and are built to `public/blog/<slug>.html` by
`node scripts/build-blog.mjs`, which also rebuilds the blog index and `public/sitemap.xml`.

## File format

```markdown
---
title: What Is Server-Side Tracking? A Plain-English Guide for 2026
seoTitle: What Is Server-Side Tracking? Complete Guide (2026)   # optional, <= 60 chars, " | Tagioo" is NOT added automatically when seoTitle is set
description: 140-160 char meta description containing the primary keyword.
category: Getting started   # one of: Getting started, Ecommerce, Meta, Google, TikTok, Privacy, Comparisons, Troubleshooting, Lead generation
art: flow | Your website = page_view | track.yourstore.com = server container | Google Ads = conversion   # optional, see below
keyword: server side tracking
published: 2026-10-20
updated: 2026-10-20
summary: One-sentence card teaser for the blog index (<= 140 chars).
related: slug-one, slug-two, slug-three
featured: false
---
# H1 (same as or close to title; contains the primary keyword)

Opening paragraph...
```

Supported Markdown: `##` (becomes table of contents), `###`, paragraphs, `-` and `1.` lists,
pipe tables with a header row, `> ` callouts, fenced code blocks, `**bold**`, `*italic*`,
`` `code` ``, `[text](url)`. No raw HTML.

`art:` is the small drawing on the guide's card, in the article header, on the homepage and in the
share image. Kinds: `flow`, `pair`, `bars`, `marks`, `steps`, `big`; the syntax of each is at the top
of `scripts/blog-art.mjs`. Use only names and numbers that appear in the post, and add
`~ Example numbers` when the numbers are illustrative. Without it the category's default is used.
After changing `art`, `title` or `category`, run `npm run build:covers` (share images) and then
`npm run build:blog`.

Media (each on its own line):

- Image: `![Alt text describing the image](/assets/blog/file.svg "Caption shown under it")`.
  Local files go in `public/assets/blog/`; width/height are read automatically. Prefer SVG
  diagrams (light background, Inter/system font, text >= 13px at 1200px wide).
- Screenshots: `public/assets/blog/screens/*.webp`. The repo is public: cover tokens, API secrets,
  test codes, IP addresses, emails and private order links before saving. Caption demo data as such.
- YouTube: `@[youtube](VIDEO_ID "Title (Channel)" YYYY-MM-DD)`. Date optional; when given,
  VideoObject schema is emitted. Verify the ID first:
  `curl "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=VIDEO_ID&format=json"`.
  Embeds load from youtube-nocookie only after a click.

A final section titled exactly `## Frequently asked questions` with `### Question?` headings and
1-3 paragraph answers is turned into FAQPage structured data. Every post must have one (4-6 Qs).

## Voice and structure (owner's house style, from their 2021 articles)

- **Open with the reader's situation and questions.** 2-4 one-line paragraphs, conversational
  ("So where did the other 29 go?"). A light touch like "Ahh, so many questions." is fine once.
- **Then a bold direct answer** that repeats the question: `**What is X?** X is ...` (40-60 words).
- **Key takeaways callout** (`> **Key takeaways**` + `> - ...` lines) near the top.
- **"In this guide you'll find…" + "So, why the wait? Let's begin."** before the first H2.
- **Short paragraphs: 1-3 sentences.** Never three long paragraphs in a row. Lots of white space.
- **Question-style H2s** where natural ("Is X necessary?", "How do you…?").
- **Numbered steps and lists with bold labels:** `1. **Fake an ad click.** Visit…`.
- **Tables** for comparisons, step overviews, timelines and "what you see → what it means".
- **Recommended article boxes:** `> **Recommended article:** [Title](/blog/slug)` (hidden
  automatically until the linked post is live).
- Friendly first person plural ("we see this pattern…"); occasional "honestly", "trust us".
- **Visuals:** aim for 3-5 diagrams/charts/illustrations + 2-4 verified videos per long guide.
- **Sources and further reading** list before the FAQ (the FAQ must be the last section).
- **FAQ heading:** `## Related questions` (or "Frequently asked questions"), with `###` questions.

## SEO rules

- Primary keyword in: H1, first 100 words, one H2, meta description, slug.
- Open with a 40-60 word direct answer/definition right after the H1 (featured-snippet bait),
  then the hook.
- Setup guides: numbered steps. Comparisons: a table.
- 4+ internal links to other Tagioo posts/pages (`/blog/<slug>`, `/pricing`, `/woocommerce`,
  `/shopify`, `/how-it-works`, `/docs`, `/compare`, `/website-tracking-checker`, `/signup`).
  Only link to slugs that exist (see list below).
- 2-4 outbound links to authoritative primary sources (Google developers docs, Meta developer
  docs, TikTok business docs, WebKit blog, W3C/MDN). Only URLs you have verified load.
- US English. Audience: US/international ecommerce owners, marketers and agencies.

## Honesty rules (non-negotiable)

- No invented statistics, case studies, customer names, quotes, reviews or results.
- Third-party numbers must be attributed in the sentence ("Stape's pricing page lists...",
  "according to ...") and linked. If you cannot verify a number, leave it out.
- Never promise more sales, a specific % recovery, perfect accuracy or "100% of events".
  Use conditional language: "can recover events that ad blockers would otherwise drop".
- Server-side tracking does NOT bypass consent. Say so where relevant. Never describe
  "evading" blockers or privacy tools as the goal; frame first-party serving as
  reliability on your own domain, subject to the user's consent choices.
- Competitor facts (pricing, features) must come from their own current public page,
  with "as of October 2026" and a link. Be fair; say what they do well.

## Tagioo product facts (only claim these)

- Managed server-side Google Tag Manager (sGTM) hosting. Each customer gets a dedicated,
  isolated sGTM container (not a shared proxy) with preview/debug mode.
- Custom first-party tracking subdomain (e.g. `track.yourstore.com`) with DNS guidance and
  automatic SSL.
- Setup Assistant generates ready-to-import Web and Server GTM container files: GA4,
  Meta Conversions API, TikTok Events API, Google Ads conversions (Conversion Linker, purchase,
  dynamic remarketing). No GTM expertise required; you import, preview, publish.
- Meta CAPI: server events with hashed match keys, fbp/fbc, and event_id deduplication against
  the browser Pixel (purchase event_id = order ID). Full funnel (ViewContent, AddToCart,
  InitiateCheckout, Purchase) is sent server-side from the first-party endpoint.
- Tagioo for WooCommerce plugin (free on WordPress.org: https://wordpress.org/plugins/tagioo-for-woocommerce/ ,
  installed via Plugins → Add New Plugin; no zip download from the dashboard any more): injects GTM, pushes GA4 ecommerce dataLayer with user data,
  fires a server-side purchase hit to sGTM so purchases are recorded even if the thank-you
  page tag never fires; dedup on transaction_id. Optional Custom Loader serves gtm.js/gtag.js
  from your own domain so browsers/extensions that block googletagmanager.com (e.g. Brave)
  still load your tags.
- Plugin 2.6.0+: "Cookie consent" setting, OFF by default (consent not required, same as 2.5.x).
  Options: built-in Tagioo banner (Accept/Reject, Google Consent Mode v2 default denied, Meta
  cookies only after Accept, [tagioo_cookie_settings] reopen link) or "use my own banner plugin"
  (WP Consent API, CookieYes, Complianz, Cookiebot, OneTrust, US Privacy). With consent on, the
  choice is sent with the backend purchase as `consent_marketing`; Tagioo's Meta/TikTok server
  tags skip "denied". Optional "GTM loading: wait for consent". Late-paid orders (>7 days) are
  sent to Meta with the payment-confirmation time. Backend purchase recovery is a paid-plan feature.
- Setup Assistant business types: Ecommerce, Lead generation (generate_lead / contact / schedule →
  GA4, Meta Lead/Contact/Schedule, TikTok SubmitForm/Contact, Google Ads lead conversion),
  SaaS / Subscription, General.
- Shopify: the Tagioo Server-Side Tracking app on the Shopify App Store
  (https://apps.shopify.com/tagioo-tracking). Creates or links the workspace in Shopify admin,
  one-click Connect to a container, app pixel for the browser funnel plus Shopify's orders/paid
  webhook as a backup for online orders (order ID = transaction_id = event_id). Needs only the Server GTM
  template. Plans billed through Shopify (no Paddle trial). Tagioo no longer offers a manual
  Custom Pixel.
- Dashboard: real-time event counts, Event Logs, Purchase Inspector, "Run tracking test"
  (checks the GA4 server container is published and Meta CAPI credentials work).
- Offline conversion upload; optional first-party cookie lifetime extension.
- Free Website Tracking Checker at `/website-tracking-checker` (scans a public site for tags,
  IDs, consent setup and first-party routing).
- Pricing (USD/month): Free $0 with 15,000 events per 30 days, no card; Starter $30; Pro $50;
  Enterprise $100. Paid plans have a 3-day free trial. Link to `/pricing` for limits.
- Support: hello@tagioo.com.

## Facts that changed lately (checked 2026-12-24)

- Shopify removed the Standard / Enhanced / Maximum data sharing levels for Meta on 2026-11-11.
- Meta Pixel Helper is now called Meta Ads Data Advisor.
- Elevar belongs to Audiense and also appears as "Audiense Online (Elevar)". Buxton bought it in 2024; 2026 was only the move to the Audiense name. Don't write "acquired in 2026".
- Tagioo's purchase gap alert compares today with the 7-day average. Dashboard only, no email, not orders against purchases.
- Tagioo's Shopify app sends the product ID (not the variant ID).
- Since 2026-12-24, Tagioo's Shopify backup purchase leaves out POS orders, drafts completed in Shopify admin and orders Shopify labels as subscription renewals. Still sent: drafts paid by invoice link, first subscription orders, and renewals that look like normal orders. Never write "every paid order" or "all renewals". WooCommerce renewals are not separated.
- Don't put quotation marks inside an image caption: the build stops with "Cannot parse this Markdown line".

## Existing slugs (safe to link)

server-side-tracking-explained, tagioo-server-side-tracking-setup,
woocommerce-purchase-tracking-checklist, meta-capi-deduplication-checklist,
conversion-tracking-discrepancies, server-side-tracking-lead-generation,
server-side-gtm-setup, stape-alternative, woocommerce-server-side-tracking,
meta-capi-woocommerce, meta-conversions-api, ad-blocker-tracking-loss,
server-side-tagging-cost, first-party-tracking, safari-itp-ios-tracking,
tiktok-events-api, ga4-server-side-tracking, shopify-server-side-tracking,
google-ads-server-side-tracking, meta-purchases-not-matching-shopify,
conversions-api-access-token, google-tag-gateway-vs-server-side-tagging, event-match-quality,
ga4-unassigned-traffic, enhanced-conversions-not-working, gtm-server-side-preview,
test-shopify-conversion-tracking,
meta-attribution-settings, attribution-windows-meta-google-tiktok-ga4,
ga4-data-thresholding, ga4-key-events-vs-google-ads-conversions,
utm-parameters-ecommerce, google-ads-duplicate-conversions, missing-gclid,
google-ads-cart-data, google-ads-offline-conversion-import, meta-advanced-matching,
phone-number-format-enhanced-conversions, google-ads-no-recent-conversions,
google-consent-mode-v2-basic-vs-advanced, gtm-tag-not-firing, google-tag-assistant,
gtm-ecommerce-data-layer, ga4-ecommerce-events, server-side-gtm-custom-domain,
server-side-gtm-clients, server-side-gtm-transformations, gtm-container-import-problems,
gtm-container-audit, shopify-facebook-data-sharing, shopify-ga4-setup,
shopify-google-ads-conversion-tracking, shopify-customer-privacy-consent,
shopify-post-purchase-upsell-tracking, shopify-draft-orders-tracking,
subscription-order-tracking, shopify-web-pixels-checkout-tracking,
headless-shopify-tracking, woocommerce-ga4-setup,
woocommerce-google-ads-conversion-tracking, woocommerce-caching-tracking-problems,
meta-pixel-helper-errors, chatgpt-ads-conversion-tracking,
meta-pixel-not-working-shopify, meta-pixel-not-working-woocommerce,
meta-capi-not-working, meta-purchase-value-wrong, meta-catalog-content-id-mismatch,
multiple-meta-pixels, meta-health-wellness-restrictions, tiktok-pixel-not-working,
tiktok-pixel-vs-events-api, tiktok-ttclid-match-quality, stape-vs-elevar,
taggrs-alternative, server-side-tracking-tools, cloudflare-zaraz-vs-server-side-gtm,
self-hosted-server-side-gtm-docker, nextjs-server-side-tracking,
laravel-server-side-tracking, check-server-side-tracking, server-side-tracking-gdpr,
server-side-tracking-cookies, conversions-api-crm, conversions-api-wordpress,
bot-traffic-ga4-ads, server-side-tracking-agency, missing-purchases-thank-you-page,
server-side-tracking-checklist, server-side-tracking-mistakes, server-side-tracking-roi,
first-party-vs-third-party-cookies, cross-device-tracking,
black-friday-tracking-checklist,
meta-capi-google-tag-manager, conversions-api-cost, meta-pixel-vs-conversions-api,
server-side-tagging-vs-tracking, meta-capi-parameters, conversions-api-gateway,
server-side-tracking-consent-mode, cash-on-delivery-conversion-tracking, ga4-duplicate-purchases,
tiktok-events-api-errors, google-ads-conversion-linker, gtm-destination-tags,
ga4-payment-gateway-referrals, ga4-not-tracking-purchases, ga4-not-set,
ga4-direct-traffic, ga4-cross-domain-tracking, ga4-debugview-not-working,
google-ads-primary-vs-secondary-conversions, meta-standard-events,
tagioo-vs-stape-vs-elevar,
best-server-side-tracking-tools-shopify, best-woocommerce-server-side-tracking-tools,
conversion-tracking-dropped-to-zero-checklist, elevar-alternatives,
elevar-pricing-breakdown, facebook-for-woocommerce-plugin-alternative,
fix-shopify-purchase-event-checkout-extensibility,
meta-pixel-firing-no-purchases-ads-manager, meta-same-event-id-error-fix,
migrate-from-elevar-to-tagioo, shopify-native-facebook-app-vs-server-side-capi,
shopify-shop-pay-apple-pay-conversion-tracking, stape-pricing-requests-vs-events,
tagioo-vs-addingwell, tagioo-vs-analyzify, tagioo-vs-conversios, tagioo-vs-littledata,
tagioo-vs-pixelyoursite, tagioo-vs-tracklution,
woocommerce-bank-transfer-conversion-tracking, woocommerce-block-checkout-ga4-tracking,
woocommerce-local-payment-gateways-tracking
