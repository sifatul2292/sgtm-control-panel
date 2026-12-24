---
title: "How Much Does the Conversions API Cost? (2026)"
description: "Meta doesn't charge for the Conversions API. You pay for the server, app or developer that sends the events. See the real cost of all five ways to set it up."
category: Meta
art: marks | + Conversions API = $0 from Meta | + Meta-hosted setup = $0 | - Your own server = monthly bill
keyword: conversions api cost
published: 2027-01-02
updated: 2027-01-02
summary: "The API is free. The thing that sends your events may not be. Compare five routes, from $0 to a developer's invoice."
related: server-side-tagging-cost, meta-conversions-api, conversions-api-access-token
featured: false
---
# How Much Does the Conversions API Cost? (2026)

One agency quotes you $1,500. An app wants $49 a month. A blog post says it's completely free.

They can't all be right. Or can they?

Actually, yes. They're pricing different things.

**How much does the Conversions API cost?** The Conversions API costs nothing from Meta. There's no fee per event and no subscription. What you may pay for is the thing that sends your events: a server, an app, a gateway or a developer. In 2026, that runs from $0 with Meta's own hosted option to a monthly bill for your own setup.

> **Key takeaways**
> - **Meta doesn't charge** for the Conversions API itself.
> - Meta's own hosted option is **the cheapest way to start**, but it only sends website events to Meta.
> - A Gateway on Google Cloud starts at **about $52 a month**, by Meta's own estimate.
> - Hosted server GTM often has a **free tier**, and one server can also feed GA4, TikTok and Google Ads.
> - The hidden cost is **time**: setup, testing and fixing it after a store update.

In this guide, you'll see what each route costs and which one fits your store. We'll also answer *"Is the Conversions API free on Shopify?"* and *"Is it worth paying for?"*

So, why the wait? Let's begin.

## Is the Conversions API free?

Yes, the API is free. Meta wants your data to be better, because better data helps its ads work.

But an API is only a door. Someone still has to carry your events to it. That's the part with a price.

![Five cards compare the routes by monthly cost. Meta-hosted is zero dollars. A store platform's own app is usually zero. A hosted Gateway starts at ten dollars per pixel. Hosted server GTM starts at zero with a free tier. A Gateway on your own Google Cloud is about fifty-two dollars by Meta's estimate.](/assets/blog/conversions-api-cost-routes.svg "Prices checked in December 2026. A developer-built integration isn't shown, because it depends on the quote.")

## What is the Conversions API cost for each route?

| Route | Monthly cost | Setup work | Sends data to |
|---|---|---|---|
| **Meta's hosted option** | $0 | Minutes | Meta only |
| **Your store platform's Meta app** | Usually $0 | Minutes | Meta only |
| **Hosted Conversions API Gateway** | From $10 per Pixel at Stape | Under an hour | Meta only |
| **Gateway on your own Google Cloud** | About $52 by Meta's estimate | A few hours | Meta only |
| **Hosted server GTM** | From $0 with a free tier | An hour or more | Meta, GA4, TikTok, Google Ads |
| **Custom code** | Your own hosting | Days of developer time | Whatever you build |

These prices are as of December 2026. They change, so check the linked pages before you decide.

### Meta's hosted option

Meta can now run the Conversions API for you. Its [Gateway documentation](https://developers.facebook.com/documentation/ads-commerce/gateway-products/conversions-api-gateway) says that if you have a Pixel and only send website events to Meta, you can turn it on in Events Manager without hosting or maintaining anything.

For a small store that only advertises on Meta, start here. Really. Don't pay for more until you need more.

### The Conversions API Gateway

The Gateway is Meta's software running on a cloud server. Meta says the only cost is the cloud resource or the partner's fee.

On your own Google Cloud, [Meta estimates](https://developers.facebook.com/documentation/ads-commerce/gateway-products/gateway-gcp/architecture) $46.60 for processing and $5 for memory each month. That's about $52 before data transfer.

A partner can be cheaper. As of December 2026, [Stape lists its hosted Gateway](https://stape.io/price-gateway) at $10 a month per Pixel, or $8 with yearly billing.

@[youtube](yj4pIsx71zo "Facebook Conversions API gateway tutorial (Analytics Mania)" 2025-09-30)

### Server-side Google Tag Manager

Here you rent or run a server that receives your store's events once and passes them to many places.

Hosted plans often start free. As of December 2026, [Stape's free plan](https://stape.io/price) covers 10,000 requests a month, and [Tagioo's Free plan](/pricing) covers 15,000 events every 30 days.

You pay when you grow. Our [server-side tagging cost guide](/blog/server-side-tagging-cost) compares providers and shows how to estimate your event volume.

### A developer or agency

Custom work has no standard price, so I won't invent one. Ask for these four things in the quote:

- Which events are included, and from where: browser, server or both.
- How they prevent double counting.
- Who fixes it when your checkout changes.
- Whether **you** own the access token and the containers.

## What are the hidden costs?

- **Fixing it later.** A theme change or a new checkout app can break events. Someone has to notice.
- **Paying twice.** Many stores keep an old Meta plugin next to the new setup. You pay for both, and get duplicate purchases as a bonus.
- **Bots.** On a plan that counts events, junk traffic uses your allowance.
- **Bad data.** The most expensive one. If purchases count twice, your ads look twice as good as they are.

> **Recommended article:** [Meta CAPI deduplication checklist](/blog/meta-capi-deduplication-checklist)

## Which option should you choose?

![Decision guide. If you only advertise on Meta and only need website events, use Meta's hosted option. If you also use Google Ads, GA4 or TikTok, use hosted server GTM. If you need orders from a CRM, phone or shop, use server GTM or custom code.](/assets/blog/conversions-api-cost-choose.svg "Choose by where your data must go, not by the lowest price.")

Ask yourself three questions:

1. **Do you only advertise on Meta?** Use Meta's hosted option or your platform's app.
2. **Do you also use Google Ads, GA4 or TikTok?** One server container can feed them all, so you pay once.
3. **Do you have orders that never touch your thank-you page?** Phone orders, bank transfers and failed redirects need a backend source.

## Is the Conversions API worth paying for?

It depends on what you lose today. Do this quick check first:

1. Pick a closed week. Count paid orders in your store.
2. Count Purchase events in Events Manager for the same days.
3. Compare the two.

If they're close, a paid setup won't change much. If Meta receives far fewer, a server route may recover some of the missing events. It can't recover visitors who refused consent, and nobody can promise you a fixed percentage.

> **Recommended article:** [Meta purchases not matching Shopify](/blog/meta-purchases-not-matching-shopify)

## How do you set this up with Tagioo?

Tagioo hosts your server container on your own subdomain and generates the tags for Meta, GA4, TikTok and Google Ads.

- **Free:** $0, 15,000 events every 30 days, no card.
- **Starter:** $30 a month.
- **Pro:** $50 a month.
- **Enterprise:** $100 a month.

Start on Free, place a test order, and only upgrade when your traffic needs it. The [pricing page](/pricing) lists every limit.

## Sources and further reading

- [Meta: Conversions API Gateway](https://developers.facebook.com/documentation/ads-commerce/gateway-products/conversions-api-gateway): what it costs and Meta's hosted alternative
- [Meta: Gateway on Google Cloud](https://developers.facebook.com/documentation/ads-commerce/gateway-products/gateway-gcp/architecture): the monthly estimate
- [Stape: Gateway pricing](https://stape.io/price-gateway): hosted price per Pixel

## Related questions

### Does Meta charge per event?

No. Meta doesn't bill you for events sent through the Conversions API. A hosting provider may count events or requests in its own plan.

### Is the Conversions API free on Shopify?

Shopify's own Facebook & Instagram app sends Conversions API events once you connect your Pixel, without a separate fee. Paid apps charge for extra destinations, support or backend order events.

### Is the Conversions API free on WooCommerce?

The API is free, and free plugins exist. Check what the free version includes, because some keep server events or purchase recovery for paid plans.

### Is the Gateway cheaper than server-side GTM?

For Meta alone, it can be. If you also send data to Google or TikTok, one server container usually makes more sense than paying for a separate tool for each platform.

### Can I set up the Conversions API without a developer?

Yes. Meta's hosted option, platform apps and hosted server GTM with ready-made templates don't need code. You need a developer for custom sources, such as your own order system.
