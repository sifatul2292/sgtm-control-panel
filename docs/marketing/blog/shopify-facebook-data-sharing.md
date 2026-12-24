---
title: "Shopify Facebook Data Sharing: What Changed in November 2026"
seoTitle: "Shopify Facebook Data Sharing: The 2026 Change"
description: "Shopify Facebook data sharing no longer has Standard, Enhanced or Maximum. See what your store sends now, who is stuck on the old setting and how to check."
category: Ecommerce
art: marks | - Standard = Pixel only, still possible | - Maximum = Option removed | + Connect a Pixel = Pixel and server
keyword: shopify facebook data sharing
published: 2027-02-12
updated: 2027-02-12
summary: "Most guides still tell you to choose Maximum. You can't find it, because it's gone."
related: meta-purchases-not-matching-shopify, shopify-server-side-tracking, meta-conversions-api
featured: false
---
# Shopify Facebook Data Sharing: What Changed in November 2026

You follow a guide. It says: open the Facebook & Instagram app, go to data sharing, choose **Maximum**.

You open the app. You look twice. There's no Maximum.

You didn't miss it. Shopify took it away, and most guides haven't noticed yet.

**What is Shopify Facebook data sharing?** Shopify Facebook data sharing is what the Facebook & Instagram app sends from your store to Meta. Since November 11, 2026, you can't choose Standard, Enhanced or Maximum. Connecting a Meta Pixel turns on both the Pixel and the Conversions API, unless your store still has an old Standard or "off" setting.

> **Key takeaways**
> - The three levels are **gone** since November 11, 2026.
> - New connections send events from the **browser and Shopify's servers**.
> - Stores that were on **Standard** or **off** stay that way. No server events.
> - Reconnecting your Pixel **doesn't reset** an old Standard setting.
> - Check Events Manager. Meta doesn't show the old level's name there.

In this guide, you'll find out which group your store is in. We'll also answer *"Can I get server events without reinstalling the app?"*

So, why the wait? Let's begin.

## What changed in Shopify Facebook data sharing?

This is how it works now, according to [Shopify's data sharing page](https://help.shopify.com/en/manual/promoting-marketing/analyze-marketing/meta-data-sharing):

| Your setting before November 11, 2026 | What your store sends now |
|---|---|
| **Maximum** or **Enhanced** | Pixel and Conversions API, as before |
| **Standard** | Pixel only. No server events |
| **Turned off** | Your old choice still applies. No Conversions API events |
| **No saved setting, or a new install** | Pixel and Conversions API once you connect a Pixel |

![Two paths. A store that was on Standard or off before November 11, 2026 keeps that choice and sends no Conversions API events. A store that was on Enhanced or Maximum, or connects a Pixel for the first time, sends events through the Pixel and the Conversions API.](/assets/blog/shopify-facebook-data-sharing-paths.svg "The second row is easy to miss: an old Standard choice stays active.")

The change is good news for new stores. They get server events without knowing what the Conversions API is.

The stores that chose Standard years ago got the short straw. They can't switch in the app anymore, because there's no switch.

## Which group is my store in?

Don't look for the answer in Shopify. Look at what Meta receives.

1. Open **Meta Events Manager** and select your dataset.
2. Open **Overview** and click the **Purchase** event.
3. Open the event details.
4. Look for server activity, or "Conversions API", next to the browser activity.

**You see browser and server?** You're fine.

**You see only browser?** You're probably on an old Standard setting. Place one test order before you decide. A quiet store may simply have no recent purchase.

**You see only server?** The app may be fine, but your browser Pixel is blocked or not loading. Test in a clean browser.

> **Recommended article:** [Meta purchases not matching Shopify: how to find the gap](/blog/meta-purchases-not-matching-shopify)

## How do I get from Standard to server events?

You have two ways.

### Way 1: reinstall the Facebook & Instagram channel

Shopify's own instructions are clear, and a little painful:

1. Remove the **Facebook & Instagram** sales channel.
2. Install it again and complete the setup.
3. Connect your dataset.

**Before you do this**, know that reinstalling can affect your Facebook Shop, Instagram Shopping and product catalog. Shopify says so on the same page.

So don't do it on a Friday. And write down first which Pixel, catalog, business portfolio and ad account are connected. A screenshot of each settings page is enough.

### Way 2: send the server events with another tool

You can leave the channel as it is for your catalog and shops, and let a server-side tracking app send your purchases to Meta.

Then only **one** tool should own the Purchase event. If the channel's Pixel and your new tool both send it with different event IDs, Meta counts the sale twice.

> **Recommended article:** [Meta CAPI deduplication checklist](/blog/meta-capi-deduplication-checklist)

## What does the app send to Meta?

Shopify lists these events for the Pixel:

- **PageView**, when someone opens a page
- **ViewContent**, for a product
- **Search**
- **AddToCart**
- **InitiateCheckout**
- **AddPaymentInfo**
- **Purchase**, when someone completes a purchase and views the thank-you page

With the Conversions API, Shopify also shares customer details, so that Meta can match the sale to a person: name, location, email address and phone number, plus what they did in your store.

**The purchase value** is the order's total price. Shopify describes it as the sum of all items, including duties, taxes and discounts. So Meta's revenue can be higher than the net sales in your Shopify report.

## Is the built-in app enough?

For many stores, yes. Let's be fair about it.

| Your situation | Built-in app | Server-side tracking |
|---|---|---|
| You only advertise on Meta | Usually enough | Optional |
| You also use Google Ads, TikTok or GA4 | Covers only Meta | One setup for all of them |
| You want to see what was sent | Limited | You can read each event |
| You want to choose which data leaves your store | Not possible in the app | You decide per platform |
| You want no extra cost | Free | Usually a monthly fee |

If you spend a small budget on Meta only, connect your Pixel, check that server events arrive, and go sell something.

## What about privacy?

More data goes to Meta than before for some stores. That comes with homework:

- **Tell your customers.** Update your privacy policy. Shopify asks you to do this too.
- **Ask for consent** where the law requires it.
- **Check your regions** under **Settings → Customer privacy**.

This isn't legal advice. If you sell in the EU or the UK, let someone who knows the rules look at it.

> **Recommended article:** [Shopify customer privacy and tracking consent](/blog/shopify-customer-privacy-consent)

## How do you set this up with Tagioo?

If you want Way 2, the [Tagioo app for Shopify](/shopify) sends your purchases to Meta, Google, TikTok and GA4 from one place.

1. Install the app and connect your store.
2. Import the container files and add your Pixel ID and access token.
3. In the Facebook & Instagram channel, disconnect the Pixel under **Share data settings**. Keep the channel for your catalog and shops.
4. Place a test order. Look for **one** Purchase, received from browser and server.

The browser copy and the server copy carry the same order ID, so Meta can merge them. On paid plans, the order also comes from Shopify's backend when the browser copy is missing.

You can test it with your own store on the [Free plan](/pricing).

## Sources and further reading

- [Shopify Help Center: Data sharing in Facebook and Instagram by Meta](https://help.shopify.com/en/manual/promoting-marketing/analyze-marketing/meta-data-sharing): the change of November 11, 2026 and what is sent
- [Shopify Help Center: Meta pixel](https://help.shopify.com/en/manual/promoting-marketing/analyze-marketing/meta-pixel): how to connect or change a Pixel
- [Meta for Developers: Conversions API](https://developers.facebook.com/docs/marketing-api/conversions-api): how server events work

## Related questions

### Where is the Maximum data sharing option in Shopify?

It no longer exists. Shopify removed Standard, Enhanced and Maximum on November 11, 2026.

### I had Maximum. Do I need to do anything?

No. Shopify says that stores on Enhanced or Maximum continue to use both the Pixel and the Conversions API.

### Can I get server events without reinstalling the app?

Not through the Facebook & Instagram channel if an old Standard setting is active. A separate server-side tracking tool can send them.

### Does reconnecting my Pixel help?

No. Shopify says that connecting or reconnecting a dataset doesn't override a saved Standard or turned-off setting.

### Do ad blockers stop the server events?

A browser ad blocker can stop the Pixel. It can't stop messages between Shopify's server and Meta's server.

### Will I see more purchases in Meta after the change?

You may see more, because some sales that the browser missed now arrive from the server. There's no fixed number, and it depends on your visitors.
