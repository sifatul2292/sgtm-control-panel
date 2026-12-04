# First 5 reviews: outreach playbook (2026-12)

Goal: 5 honest reviews on the Shopify App Store and 5 on WordPress.org by mid-January 2027.
Both stores have 0 reviews today, which hurts store search ranking and install conversion.

## Rules (both stores)

- Ask for an **honest** review. Never "5 stars please".
- No incentives of any kind: no discount, free month, credit or gift for reviewing. Both stores ban it
  and can remove the listing.
- Don't ask only happy customers through a filter, and don't write reviews for anyone.
- One ask plus at most one reminder per person.

## Who to ask (in this order)

1. Customers whose dashboard shows at least 1 tracked purchase in the last 30 days (Owner panel →
   Customers). They have seen it work.
2. Founding-offer customers you set up personally.
3. Installs that connected a container but have 0 purchases: **don't ask for a review yet**. Offer
   setup help first (template C), then ask once a purchase is tracked.

The panel now also asks automatically: customers on Shopify or WooCommerce with at least 1 tracked
purchase in 30 days see a "Leave a review" card on their dashboard (dismissible, "Later" = 7 days).

## Review links

- Shopify: https://apps.shopify.com/tagioo-tracking#modal-show=ReviewListingModal
  (the merchant must be logged in to the store that has the app installed)
- WordPress.org: https://wordpress.org/support/plugin/tagioo-for-woocommerce/reviews/#new-post
  (needs a free WordPress.org account)

## Template A: Shopify merchant

Subject: Quick favour for Tagioo?

> Hi {first name},
>
> Tagioo has tracked {N} purchases on {store} in the last 30 days, sending them server-side to
> {Meta / GA4}. Thanks for being one of our first stores.
>
> We're new on the Shopify App Store and have no reviews yet. Would you leave an honest review?
> It takes about a minute: {Shopify review link}
>
> If anything isn't working as you expected, just reply here first and we'll fix it.
>
> The Tagioo team

## Template B: WooCommerce store

Subject: Quick favour for Tagioo?

> Hi {first name},
>
> The Tagioo plugin has tracked {N} orders on {store} in the last 30 days, sent server-side to
> {Meta / GA4}. Thanks for trying it so early.
>
> The plugin is new on WordPress.org and has no reviews yet. Would you leave an honest one? It
> takes about a minute (you need a free WordPress.org login): {WordPress.org review link}
>
> If something isn't right, reply here first and we'll sort it out.
>
> The Tagioo team

## Template C: installed but not tracking yet (no review ask)

Subject: Need a hand finishing Tagioo setup?

> Hi {first name},
>
> We saw you installed Tagioo on {store}, but no purchases have come through yet. Usually that's one
> missing step (tracking domain DNS or the Meta access token).
>
> Want us to finish it with you? A free 15-minute call, or reply with a screenshot of your Setup
> page and we'll tell you what's missing.
>
> The Tagioo team

## Reminder (once, 5–7 days later, only if no review)

> Hi {first name}, just bumping this in case it got buried: {review link}. No worries if not.

## Tracking

Record in a sheet: store, platform, date asked, reminder date, reviewed (y/n), rating, any issue
raised. PostHog event `review_prompt` (action = shown / clicked / later / dismissed, platform)
shows how the in-panel card performs.
