---
title: "Cloudflare Zaraz vs Server-Side GTM: An Honest Comparison"
seoTitle: "Cloudflare Zaraz vs Server-Side GTM Compared"
description: "Cloudflare Zaraz vs server-side GTM: Zaraz is quick, cheap and light, GTM gives more control. Compare price, tools, testing and limits for your store."
category: Comparisons
art: flow | Your website = Sends one event | *Zaraz or GTM = Works on a server | Ad platforms = Get the event
keyword: cloudflare zaraz vs server-side gtm
published: 2027-03-11
updated: 2027-03-11
summary: "A million free events sounds great. Read what happens at one million and one."
related: server-side-tracking-tools, server-side-gtm-setup, server-side-tagging-cost
featured: false
---
# Cloudflare Zaraz vs Server-Side GTM: An Honest Comparison

Your site already uses Cloudflare. One day, you see a menu item called Zaraz.

"Load your marketing tools on our servers. One million events free."

Wait. Isn't that what everyone pays Stape and others for? Should you cancel everything and switch it on?

For some sites, yes. For others, it would be a step back. Here's how to tell.

**What is the difference between Cloudflare Zaraz and server-side GTM?** In the Cloudflare Zaraz vs server-side GTM question, Zaraz is a ready-made tag manager that runs on Cloudflare's network, with fixed tools you switch on. Server-side GTM is an empty container that you host and fill yourself, with full control over each field. Zaraz is quicker and cheaper. GTM is more flexible and works with any host.

> **Key takeaways**
> - Zaraz needs your site to run **through Cloudflare**.
> - It includes **1,000,000 events** a month, then $5 for each further million.
> - If you don't turn on billing and pass the limit, Zaraz is **switched off** until the next cycle.
> - Server-side GTM gives you more control over **each field** and more templates.
> - Normal browser helpers can't see Zaraz's tools. Testing works differently.

In this guide, you'll compare the two for a store. We'll also answer *"Can I use Google Tag Manager with Zaraz?"*

So, why the wait? Let's begin.

*Based on the documentation of Cloudflare and Google, as of December 2026. We make a hosting product for server-side GTM, so keep that in mind.*

## Cloudflare Zaraz vs server-side GTM at a glance

| | Zaraz | Server-side GTM |
|---|---|---|
| **Runs on** | Cloudflare's network | Google Cloud, a host or your own server |
| **Needs** | Your site proxied through Cloudflare | A server and a subdomain |
| **Tools** | A fixed list, plus custom ones | Templates from Google and the community |
| **Price** | 1 million events free, then $5 per million | From $0 to about $200 a month, or your own server |
| **In the browser** | One small script | Usually web GTM or Google's tag, plus the server |
| **Consent** | Built-in tool, supports Google Consent Mode v2 | Your banner plus settings in the container |
| **Testing** | Zaraz's own debug mode | Preview, with every request and answer |
| **Move away** | Build it again | Take your container with you |

![Zaraz: the website sends an event to Cloudflare, which passes it on through ready-made tools. Server-side GTM: the website sends an event to your container, where you decide about each field, and then it goes on to the platforms.](/assets/blog/cloudflare-zaraz-vs-server-side-gtm-paths.svg "The way is similar. The middle is different.")

## What does Zaraz do well?

**It's light.** Instead of five marketing scripts, your page loads one. That can make a slow site noticeably faster.

**It's quick to set up.** If your site already runs through Cloudflare, there's no server, no subdomain and no certificate to think about.

**It's cheap.** Cloudflare counts one event for a page view or a tracked action. [According to its price page](https://developers.cloudflare.com/zaraz/pricing-info/), all features are included in all accounts.

**It has the common tools.** The [list](https://developers.cloudflare.com/zaraz/reference/supported-tools/) includes GA4, Google Ads, Facebook Pixel, TikTok, Pinterest, LinkedIn, Snapchat, Reddit and more.

## Where does Zaraz reach its limits?

**The switch at one million.** Without paid billing, you get emails at 50%, 80% and 90%. After the limit, Zaraz is disabled until the next billing cycle. Imagine that on Black Friday. Turn on billing, or watch the counter.

**Your site must run through Cloudflare.** Many hosted shops, Shopify for example, already have their own setup in front of your store. Check whether Zaraz can work there before you plan with it.

**Orders come from the browser.** For ecommerce, your page calls `zaraz.ecommerce()`. If the customer never sees the thank-you page, your shop's backend has to send the order in another way.

**Less to look into.** Zaraz's tools run on the server, so Tag Assistant or Meta's browser helper can't see them. You need Zaraz's debug mode and the platforms' own test tools.

**Fewer knobs.** Want to change one field for one platform under one condition? In GTM, that's normal work. In Zaraz, it depends on the tool.

## What does server-side GTM do better?

- **Control:** you see each request, and you can change, remove or add fields.
- **Templates:** many ad platforms and developers publish them.
- **Backend orders:** your shop's server can send orders to the container.
- **Knowledge:** thousands of guides, courses and freelancers.
- **Freedom:** you can move the container from one host to the next.

The price for all this is work. An empty container does nothing, and [hosting costs money](/blog/server-side-tagging-cost).

> **Recommended article:** [Server-side GTM setup, step by step](/blog/server-side-gtm-setup)

## Which one should you choose?

| Your website | Better choice |
|---|---|
| Blog or company site behind Cloudflare | Zaraz |
| Small shop with own code behind Cloudflare | Zaraz, if its tools are enough |
| Shopify | The free apps, or server-side GTM |
| WooCommerce with ads on several platforms | Server-side GTM |
| Shop with orders by phone, cash on delivery or subscriptions | Server-side GTM |
| "My site is slow because of ten scripts" | Zaraz, and delete half of the scripts |

## Can you use Google Tag Manager with Zaraz?

You can load GTM through Zaraz. Cloudflare itself [advises against it](https://developers.cloudflare.com/zaraz/faq/): the tools inside GTM still run in the browser, so you lose the speed, and Zaraz's privacy settings don't reach them.

Cloudflare also has a separate product for Google's tags, **Google tag gateway**. It loads them from your own domain. That's a third thing, with its own purpose.

> **Recommended article:** [Google tag gateway vs server-side tagging](/blog/google-tag-gateway-vs-server-side-tagging)

## How do you test Zaraz on a shop?

1. Turn on **E-commerce tracking** in Zaraz's settings and in each tool.
2. Add the calls for product view, cart and purchase to your shop's pages.
3. Remove the old pixels and scripts. Otherwise you count twice.
4. Use Zaraz's **debug mode** and place a test order.
5. Check the order in GA4's DebugView and in Meta's Test events.
6. Compare a week of orders with your shop.

If step 6 shows a clear gap, look at who's missing. Refused consent and closed pages happen with every tool.

## How do you set this up with Tagioo?

Tagioo is hosting for server-side GTM with finished templates. So it's an alternative to Zaraz, not an addition.

- Your **DNS** can stay with Cloudflare. You only add a record for your tracking subdomain.
- Your store sends one event to it. The container sends it on to GA4, Meta, TikTok and Google Ads.
- On paid plans, Shopify and WooCommerce also send the paid order from the backend.

If Zaraz has all the tools you need and your numbers fit, keep it. It's a good product, and it costs less than ours. If you miss control or backend orders, [try the Free plan](/pricing).

## Sources and further reading

- [Cloudflare: Zaraz pricing](https://developers.cloudflare.com/zaraz/pricing-info/): free events, price and what happens at the limit
- [Cloudflare: Supported tools](https://developers.cloudflare.com/zaraz/reference/supported-tools/): the current list
- [Cloudflare: E-commerce](https://developers.cloudflare.com/zaraz/web-api/ecommerce/): how a shop sends orders
- [Google: Server-side tagging](https://developers.google.com/tag-platform/tag-manager/server-side/intro): how the container works

## Related questions

### Is Cloudflare Zaraz free?

Up to 1,000,000 events a month. After that, it costs $5 for each further million, if you've turned on billing.

### Is Zaraz a real server-side solution?

Yes, in large part. Its tools run on Cloudflare's network. A small script in the browser starts the events.

### Does Zaraz get around ad blockers?

It loads fewer known tracking scripts, so less gets blocked. It isn't invisible, and it doesn't replace consent.

### Does Zaraz work without Cloudflare DNS?

Your domain has to run through Cloudflare's proxy. Look at Cloudflare's current setup guide for exceptions.

### Does Zaraz support Meta's Conversions API?

Its Facebook tool sends events from the server. Check in Meta's Test events which source is shown for you.

### Can I export my Zaraz setup?

You can save the configuration, but no other tool can run it. With GTM, you can switch hosts.
