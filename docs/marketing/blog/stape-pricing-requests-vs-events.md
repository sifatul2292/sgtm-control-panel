---
title: "Stape Pricing Explained (2027): Requests vs Events"
seoTitle: "Stape Pricing 2027: Requests vs Events Explained"
description: "Stape pricing counts requests, not events. See every plan, what a request is, what happens at 110% of your limit and how to estimate your own number."
category: Comparisons
art: pair | One page view = 2 events | On the server = 4 requests | Same visit
keyword: stape pricing
published: 2027-01-01
updated: 2027-01-01
summary: "GA4 says 200,000 events. Your server says something else. Which number do you pay for?"
related: stape-alternative, server-side-tagging-cost, tagioo-vs-stape-vs-elevar
featured: false
---
# Stape Pricing Explained (2027): Requests vs Events

GA4 shows 200,000 events a month. Stape's Pro plan includes 500,000 requests. Plenty of room, right?

Then an email arrives: you're close to your limit.

What happened? Nothing broke. You compared two different things.

**How does Stape pricing work?** Stape pricing is based on requests, which are the hits your server container receives in a month. As of December 2026, Free includes up to 10,000 requests, Pro costs $20 for 500,000, Business $100 for 5 million and Enterprise $200 for 20 million. One page view can create more than one request, so your GA4 event count isn't your request count.

*Disclosure: Tagioo publishes this article and also hosts server containers. Stape is a trademark of its owner, and we're not affiliated.*

> **Key takeaways**
> - **Requests and events are not the same.** Loading a script can be a request, but it's never a GA4 event.
> - At **110%** of a Pro plan, Stape pauses the container until you upgrade or the next billing cycle starts.
> - The **Free** plan doesn't reset. Once you reach the limit, you need a paid plan.
> - **Auto-upgrade** prevents the pause, but it raises the bill.
> - The only reliable number is **your own**: measure one normal week.

In this guide, you'll learn to estimate your plan. We'll also answer *"Is Stape more expensive than tools that count events?"*

So, why the wait? Let's begin.

## What are the Stape pricing plans?

From [Stape's pricing page](https://stape.io/price), checked on December 24, 2026:

| Plan | Paid monthly | Billed yearly, per month | Requests a month |
|---|---|---|---|
| **Free** | $0 | $0 | 10,000 |
| **Pro** | $20 | $17 | 500,000 |
| **Business** | $100 | $83 | 5,000,000 |
| **Enterprise** | $200 | $167 | 20,000,000 |
| **Custom** | On request | On request | On request |

That's a fair price for hosting. Pro is one of the cheapest paid plans on the market.

Two things aren't in the price: somebody has to build your tags, and Stape's own setup service [starts at $1,100](https://stape.io/care).

## What is a request, and what is an event?

- **A request** is one call that arrives at your server. The browser asks for something or sends something.
- **An event** is one thing a visitor did: viewed a page, added to cart, bought.

Now follow one visitor for ten seconds:

![One page view, counted in two ways What can reach your server when a visitor opens one product page. The browser loads gtm.js: Request? Yes, if your server delivers it, GA4 event? No. The browser loads gtag.js: Request? Yes, if your server delivers it, GA4 event? No. page_view and view_item: Request? One or two, depending on batching, GA4 event? Two. A Meta or TikTok data hit: Request? Yes, if it goes to the server on its own, GA4 event? No. Total in this example: Request? 4 requests, GA4 event? 2 events.](/assets/blog/stape-pricing-requests-vs-events-visit.svg "Same visitor, same page, two different meters.")

It can also go the other way. GA4 sometimes packs **several events into one request**. That's why nobody can give you a fixed factor.

## Is it true that Stape counts eight times more than GA4?

You'll find this number in a review. In October 2026, one shop wrote about [Stape's Shopify app](https://apps.shopify.com/server-gtm/reviews) that it counted around eight times as many events as GA4.

That's one shop, not an average. We wouldn't build a budget on it.

But the reasons behind such a gap are real:

- **Scripts** delivered by your own server.
- **Bots**, which GA4 filters out of its reports and your server still has to answer.
- **Visitors without consent.** GA4 may not show them, but a request can still arrive.
- **Extra data tags** that send their own hits.
- **Preview sessions** and uptime checks.

## What happens when you reach the limit?

This is the part to read twice. Stape explains it on a [help page](https://stape.io/helpdesk/documentation/request-limits-and-pause-logic):

![What happens when a Stape container is over its limit? The rule depends on the plan. Free: When At the limit, What Stape does Disables the container, How it starts again Only with a paid plan. Pro: When At 110%, What Stape does Pauses at once, How it starts again Upgrade, or the next billing cycle. Business and Enterprise: When At 110%, What Stape does 30 days of grace, one time only, How it starts again Upgrade, or the next billing cycle.](/assets/blog/stape-pricing-requests-vs-events-limit.svg "A pause during a sale is the expensive kind.")

Paused means that the server stops processing. Your shop keeps selling, but the purchases don't reach Meta or GA4 through the server.

**Turn on auto-upgrade** before a sale. Stape then moves you to the next plan instead of pausing. From Pro, that's a step from $20 to $100, so check your usage first.

## How do you estimate your requests?

Don't use a formula from the internet. Measure.

1. Start on a small plan, on your real shop, for **seven normal days**.
2. Read the number of requests in the Stape dashboard.
3. Multiply by **4.3** for a month.
4. Add **30%** for sales, bots and new tags.
5. Compare with your GA4 events for the same week. Now you know **your own** factor.

An example: 60,000 requests in a week are about 258,000 a month. With 30% on top, you're at 335,000. Pro is enough.

**Already close to the limit?** Look for tags that send data twice, uptime checks that call the server every minute, and scripts that don't have to come from your server.

Leon Korteweg shows how the cost comes together when you host it yourself. The video is from 2024, so check the prices again:

@[youtube](wGXkMRXEQ2g "How much does server-side Google Tag Manager cost? (Leon Korteweg)" 2024-10-18)

> **Recommended article:** [How much does server-side tagging cost?](/blog/server-side-tagging-cost)

## Is Stape more expensive than tools that count events?

Often it isn't. As of December 2026, 500,000 requests cost $20 at Stape and 500,000 events cost $30 at Tagioo.

It depends on your factor:

| Your requests per event | 200,000 GA4 events are | Stape plan |
|---|---|---|
| 1 | 200,000 requests | Pro, $20 |
| 2 | 400,000 requests | Pro, $20 |
| 3 | 600,000 requests | Business, $100 |
| 5 | 1,000,000 requests | Business, $100 |

With a factor of 1 or 2, Stape is cheaper. From about 3, this shop needs Business. That's the whole secret.

And there's a second question: who builds the tags? If you can do it, Stape is a strong and cheap choice. If you have to hire someone, that person costs more than either plan.

> **Recommended article:** [Best Stape alternatives](/blog/stape-alternative)

## How do you set this up with Tagioo?

We count **events**: a page view, an add to cart, a purchase. You find the monthly number in GA4 under **Reports → Engagement → Events**, so you can choose a plan before you start.

- **Free:** 15,000 events in 30 days. At the limit, tracking pauses until the 30 days are over or you upgrade.
- **Starter:** $30 for 500,000 events.
- **Pro:** $50 for 2 million events and three shops.
- **Enterprise:** $100 for 5 million events and five shops.

You get ready-made container files for GA4, Meta, TikTok and Google Ads, for [Shopify](https://apps.shopify.com/tagioo-tracking) and [WooCommerce](https://wordpress.org/plugins/tagioo-for-woocommerce/). Paid plans include a free setup call.

**Where Stape is better:** more add-ons, more platforms, a lower entry price, and combined billing for agencies. Our [three-way comparison](/blog/tagioo-vs-stape-vs-elevar) shows both sides, and here are [our plans](/pricing).

## Sources and further reading

- [Stape pricing](https://stape.io/price): plans and limits
- [Stape: request limits and pause logic](https://stape.io/helpdesk/documentation/request-limits-and-pause-logic): what happens at 110%
- [Stape on the Shopify App Store](https://apps.shopify.com/server-gtm/reviews): the review we mention
- [Google: server-side tagging](https://developers.google.com/tag-platform/tag-manager/server-side): how a server container receives requests

## Related questions

### Is Stape free?

There's a free plan with up to 10,000 requests. It's good for testing. When you reach the limit, the container is disabled, and the limit doesn't reset.

### How many page views are 500,000 requests?

It depends on your tags. If one page view creates two requests, that's 250,000 page views. If it creates four, 125,000.

### Do bots count as requests?

A bot that reaches your server creates a request. Stape offers bot detection as an add-on.

### Does a purchase cost more than a page view?

No. Each request counts the same, whatever is in it.

### Can I lower my requests without losing data?

Yes. Remove duplicate tags first, then uptime checks and old tests. Keep purchases and checkout steps.

### Should I choose the yearly price?

Only when you know your number. Pay monthly for the first two months, then decide.
