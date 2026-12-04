# Conversion review: /founding and homepage (2026-12-05)

Goal: turn a Shopify / WooCommerce store owner who runs Meta, Google or TikTok ads into a paid
founding customer ($3 first month, free setup).

## What already works

- Offer is clear and repeated: $3 first month, free setup, first 25 stores.
- Before/after animation makes the "missing sales" problem visible.
- Real panel screenshots, trust bar and promise cards answer "is this a real product?".
- One primary action everywhere: "Claim my $3 first month" -> signup with Pro preselected.

## Biggest gaps (in priority order)

1. **No proof from real stores.** We have no customers yet, so there are no testimonials, logos or
   numbers. This is the main trust gap. Fix it with the first founding stores:
   - Ask every founding store for a before/after screenshot (Meta purchases vs store orders, day 7).
   - Add a "Founding stores" strip as soon as 3 agree, even with first names and store type only.
   - Until then, lean on verifiable proof: App Store / WordPress.org listings, real panel, setup video.

2. **Hero talks about the product, not the money.** Store owners feel the problem as "Meta shows
   half my sales" and "ROAS dropped". Suggested hero test:
   - H1: "Meta says you made 6 sales. Shopify says 10. Fix the gap."
   - Sub: "Tagioo sends every purchase to Meta, Google and TikTok from your own server, so your ads
     learn from all your sales, not half of them. First 25 stores: $3 first month, free setup."

3. **No reason to believe the result before paying.** Add a no-risk line near every CTA:
   - "If you don't see more purchases in Meta Events Manager within 14 days, we refund your $3."
     (Only if you're willing to honour it. It costs $3 and removes most of the risk.)

4. **The free tracking checker isn't used here.** /website-tracking-checker is a perfect low-commitment
   step for visitors not ready to pay. Add a secondary CTA under the pain section:
   "Not sure your tracking is losing sales? Check your store's tracking for free." (added)

5. **Setup fear is under-answered.** Many owners have broken a theme or paid a freelancer before.
   Already covered in the pain section; also add a line to the install section:
   "No theme edits. Remove the app and everything is gone." (Confirm the uninstall behaviour first.)

6. **Pricing anchors are missing.** Owners compare against Stape + a freelancer, or an agency.
   Add a small comparison under the plans:
   "DIY server-side GTM: Google Cloud from about $40-120/month plus a freelancer for setup.
   Tagioo Pro: $3 first month, then $50, setup included." (Check current Google Cloud prices
   before publishing exact numbers.)

7. **Too many CTAs compete in the hero.** Hero has 2 buttons, 3 step pills, 3 chips and a ticket.
   Test removing "Compare plans" from the hero and the step pills (they're repeated lower down).

8. **The countdown is per-visitor and restarts.** It's an urgency lever, but if a visitor notices
   it reset it costs trust. Pair it with real scarcity you track: "11 of 25 spots left", updated by
   hand in content/marketing.json. Real scarcity converts better than a timer alone.

## Copy edits (small, worth doing)

- "Better data in. Better ad results out." -> "Your ads can only learn from the sales they see."
- "Install the app. Connect. Done." keep, but add the time to the heading: "Set up in 10 minutes."
- Final CTA: add the refund/no-risk line under the buttons (see gap 3).
- FAQ: add "Will this slow my store down?" and "What happens if I cancel?" (both common objections).
- FAQ: add "Do I still need the Meta Pixel?" (yes, Tagioo deduplicates browser + server).

## Homepage (landing.html)

- Headline "Your store records the sale. Does your tracking?" is good. Keep it.
- The sub "Browser pixels can miss purchase events" is soft. Use a number-led line instead:
  "Ad blockers, Safari and iOS can hide 20-40% of purchases from Meta and Google." Only publish a
  range you can source (link a study or our own founding-store data).
- Add the founding offer banner (same component as /founding) to the homepage while spots remain.
- "Start for free" is the only hero CTA; add "See the $3 founding offer" as the secondary button.

## Measurement

- Track in PostHog: banner click, hero CTA click, plan button click, signup start, checkout reached,
  Calendly booked. Without this we can't tell which change helped.

## Pain points used on the page ("Sound familiar?" section)

Researched 2026-12-05 from Shopify Community, WordPress.org support forums, Google Ads API forum and
freelancer listings. Reddit could not be fetched by the research tool, so media-buyer voice from
r/FacebookAds and r/PPC is still missing (worth reading by hand).

Top 6 by frequency and intensity:
1. Meta under-reports purchases vs the store ("half my sales missing") -> ROAS looks broken.
   community.shopify.com/t/anyone-else-seeing-missing-conversions-in-ads-manager/579010
2. Double counting / dedup failures (one store: 325 Meta purchases vs 190 orders).
   community.shopify.com/t/meta-has-2-3x-times-purchases-shopify-data-in-meta-is-wrong-and-i-need-help-to-fix-it/404737
3. Tracking silently breaks after checkout/app/payment-gateway changes; first symptom is CPA rising.
   community.shopify.com/t/672772 ; wordpress.org/support/topic/most-of-purchase-conversions-are-not-counted-by-my-ads/
4. iOS / ad blockers / consent signal loss -> "campaigns learning incorrectly".
   community.shopify.com/t/217797/24
5. Not knowing if the gap is normal or broken; support teams blame each other.
   community.shopify.com/t/why-do-shopify-orders-and-meta-purchase-events-never-match-exactly/645132
6. Fixes too technical or expensive (theme code, sGTM on Cloud Run ~$45+/server/month,
   Elevar ~$200-950/month, Upwork "tracking cleanup" gigs).

Customer vocabulary worth reusing: "Meta shows half my sales", "ROAS looks terrible even though
sales are coming in", "pixel shows connected but...", "2-3x purchases", "only browser events
showing", "did I make a sale or no?" (TikTok), "campaigns learning incorrectly", "how can it just
stop working", "Shopify is the source of truth", "event match quality is low even on Maximum".

Objections to answer on the page / FAQ:
- "Not worth it for a small store" -> the $3 month lets them test on their own data.
- "Server-side is oversold" -> show their own before/after in Events Manager after 7 days.
- "Meta will never match Shopify 1:1" -> agree in copy; promise a smaller gap, not a perfect match.
- "Adding server events will double count" -> event-ID dedup (already on page).
- Distrust of app promotion -> real panel, listings, free checker, no-risk refund.

Next ideas from the research:
- FAQ "Is a gap between Meta and my store normal?" (answer: some gap is normal, 20%+ usually isn't).
- TikTok-specific line: "TikTok says 142 conversions, my store says 0" -> CompletePayment from the
  server with the real order value.
- WooCommerce: external payment gateways losing the Purchase event -> server-side order hit fixes it.
