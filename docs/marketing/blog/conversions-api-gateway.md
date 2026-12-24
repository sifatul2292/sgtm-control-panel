---
title: "Conversions API Gateway vs Server-Side GTM (2026)"
description: "What the Conversions API Gateway does, what it costs, and when server-side GTM is the better choice. Compare both side by side and pick one in a few minutes."
category: Comparisons
art: marks | + Gateway = Meta only, no tags | + Server GTM = every platform | - Both at once = double events
keyword: conversions api gateway
published: 2027-01-06
updated: 2027-01-06
summary: "The Gateway copies your Pixel events to Meta. Server GTM feeds every platform. See which one fits, and when you need neither."
related: conversions-api-cost, meta-capi-google-tag-manager, server-side-gtm-setup
featured: false
---
# Conversions API Gateway vs Server-Side GTM (2026)

Events Manager offers you a Gateway. Your agency wants server-side GTM. Both promise the same thing: better data for your Meta ads.

So which one do you choose? And do you even need either?

Here's the honest answer, without the sales talk.

**What is the Conversions API Gateway?** The Conversions API Gateway is Meta's own software that runs on a cloud server and copies your Pixel's website events to the Conversions API. It needs no code and creates the matching event IDs for you. It only sends data to Meta. Server-side GTM takes more setup, but one server can feed Meta, GA4, TikTok and Google Ads.

> **Key takeaways**
> - The Gateway is **for Meta only** and mirrors what your Pixel sends.
> - Server GTM is **for several platforms** and lets you change the data first.
> - If you only need website events for Meta, **Meta's hosted option** may replace both.
> - The Gateway handles **deduplication** by itself. In GTM, you set it up.
> - Don't run both for the same Pixel without a plan. **You'll send extra copies.**

In this guide, you'll compare both and decide in a few minutes. We'll also answer *"Is the Gateway free?"* and *"Does it work for TikTok?"*

So, why the wait? Let's begin.

## How does the Conversions API Gateway work?

You already have the Meta Pixel. When it fires, it sends its event to Meta as usual. With a Gateway, it also sends the event to your Gateway server, and that server passes it to the Conversions API.

![Two rows. With the Gateway, the Pixel sends events to the Gateway server, which sends them to Meta only. With server-side GTM, the browser sends one event to a server container, which sends it to Meta, GA4, TikTok and Google Ads.](/assets/blog/conversions-api-gateway-vs-gtm.svg "The Gateway is a copy machine for Meta. Server GTM is a sorting office for everyone.")

Meta's [documentation](https://developers.facebook.com/documentation/ads-commerce/gateway-products/conversions-api-gateway) names two parts: one that receives and forwards events, and an admin page where you see connected Pixels, event activity and success rate.

It runs in a cloud account your business owns, on AWS or Google Cloud. Or a partner hosts it for you.

@[youtube](yj4pIsx71zo "Facebook Conversions API gateway tutorial (Analytics Mania)" 2025-09-30)

## How does the Gateway compare with server-side GTM?

| | Conversions API Gateway | Server-side GTM |
|---|---|---|
| **Sends data to** | Meta | Meta, GA4, TikTok, Google Ads and more |
| **Starts from** | Your Pixel's events | Any event you send to it |
| **Backend orders** | Not its job. It relays browser events | Yes, your store can send them |
| **Change data first** | Very little | Yes |
| **Event IDs** | Created for you | You set them, or a template does |
| **Skills needed** | A cloud account, or a partner | GTM knowledge, or ready-made templates |
| **Updates** | Automatic, with your approval | You update tags and container |
| **Cost** | Cloud bill or partner fee | Cloud bill or hosting plan, often with a free tier |

## When is the Gateway the better choice?

- **Meta is your only ad platform.**
- **Your Pixel is already correct.** Every event fires, with the right values.
- **Nobody on your team knows GTM,** and you don't want to learn it.
- **You manage many Pixels.** One Gateway supports several Pixels and domains.

That second point matters more than people think. The Gateway copies your Pixel. If the Pixel sends the wrong value, now two systems send the wrong value.

## When is server-side GTM the better choice?

- You also use **Google Ads, GA4 or TikTok**.
- You need orders that the **browser never reported**, such as a closed tab after payment.
- You want to **decide what each platform gets**, for example removing a field before it goes to Meta.
- You want **one place** to check when numbers look wrong.

> **Recommended article:** [Meta CAPI with Google Tag Manager](/blog/meta-capi-google-tag-manager)

## Do you need either one?

Maybe not. At the top of the same page, Meta says that if you only need to send website events to Meta, its hosted Conversions API can do it without anything for you to host or maintain. You turn it on in Events Manager.

That removes the main reason small stores used a Gateway. A Gateway still makes sense if you want the server in your own cloud account.

![Decision path. Question one: do you only use Meta ads? If no, use server-side GTM. If yes, question two: do you need orders the browser misses? If yes, use server-side GTM. If no, question three: must the server be in your own cloud? If yes, use the Gateway. If no, use the Meta-hosted option.](/assets/blog/conversions-api-gateway-decision.svg "Three questions, one answer.")

## What does the Conversions API Gateway cost?

Meta doesn't charge for the software. You pay for the server:

- **Your own Google Cloud:** about $52 a month, by [Meta's estimate](https://developers.facebook.com/documentation/ads-commerce/gateway-products/gateway-gcp/architecture), before data transfer.
- **Hosted by a partner:** as of December 2026, [Stape](https://stape.io/price-gateway) lists $10 a month per Pixel.

For the other routes, see [what the Conversions API costs](/blog/conversions-api-cost).

## Can you use the Gateway and server GTM together?

You can, but ask why first.

Both would send your Purchase to Meta. The Gateway uses the ID it created. Your GTM tag uses the ID you chose. If those two differ, Meta sees two sales.

If you switch from one to the other:

1. Set up the new route and test it with a test event code.
2. Turn the old route off.
3. Place a real order and check that Events Manager shows one browser event and one server event.
4. Watch your Purchase count for a few days.

> **Recommended article:** [Meta CAPI deduplication checklist](/blog/meta-capi-deduplication-checklist)

## How do you set this up with Tagioo?

Tagioo is the server GTM route, without the server work. You get a container on your own subdomain, and the setup guide creates the tags for Meta, GA4, TikTok and Google Ads.

Event IDs are already matched between the browser and the server. Purchases can also come from your store's backend through the [Shopify app](/shopify) or, on paid plans, the [WooCommerce plugin](/woocommerce).

If you only need Meta, try Meta's free option first. When you add a second platform, the [Free plan](/pricing) is a good place to test.

## Sources and further reading

- [Meta: Conversions API Gateway](https://developers.facebook.com/documentation/ads-commerce/gateway-products/conversions-api-gateway): how it works, and Meta's hosted alternative
- [Meta: Gateway on Google Cloud](https://developers.facebook.com/documentation/ads-commerce/gateway-products/gateway-gcp/architecture): parts and estimated cost
- [Google: Introduction to server-side tagging](https://developers.google.com/tag-platform/tag-manager/server-side/intro): how a server container works

## Related questions

### Is the Conversions API Gateway free?

The software is free. The server it runs on isn't, unless a partner includes it in a plan you already pay for.

### Does the Conversions API Gateway work with TikTok or Google?

No. It sends events to Meta. For several platforms, use server-side GTM.

### Do I still need the Meta Pixel with the Gateway?

Yes. The Gateway gets its events from the Pixel. Without the Pixel, it has nothing to send.

### Does the Gateway track purchases that the browser misses?

It relays events that reach it from the browser. If the thank-you page never loads, no event starts. For those orders you need a source in your store's backend.

### What is Signals Gateway?

It's another Meta product in the same family. It lets you set up data pipelines with different sources and destinations, and it also runs in your own cloud account.
