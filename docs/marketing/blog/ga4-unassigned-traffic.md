---
title: "Unassigned Traffic in GA4: Why It Happens and How to Fix It (2026)"
seoTitle: "GA4 Unassigned Traffic: Causes and Fixes (2026)"
description: "GA4 unassigned traffic has two very different causes. Run a 2-minute check to find yours, then fix your UTM tags, tag order or server-side setup."
category: Google
art: marks | - klaviyo / campaign = Unassigned | + klaviyo / email = Email
keyword: ga4 unassigned traffic
published: 2026-12-28
updated: 2026-12-28
summary: "Bad UTM names or broken sessions? A 2-minute check tells you which one you have, and what to fix."
related: ga4-server-side-tracking, conversion-tracking-discrepancies, google-tag-gateway-vs-server-side-tagging
featured: false
---
# Unassigned Traffic in GA4: Why It Happens and How to Fix It (2026)

You open the Traffic acquisition report. Organic Search, Direct, Paid Social... and then a big row called **Unassigned**.

Some of your sales are sitting in it. Which campaign brought them? GA4 won't say.

And if it grew right after you moved to server-side tracking, you're probably wondering what you broke.

**What is GA4 unassigned traffic?** GA4 unassigned traffic is any visit that doesn't fit a channel rule. That happens for one of two reasons. Either GA4 knows the source but your UTM names match no rule, or GA4 doesn't know the source at all because the session information is missing.

Those two problems look the same in the report. The fixes have nothing in common, so find out which one you have first.

> **Key takeaways**
> - Look at **Session source / medium** for the Unassigned row. That one view tells you the cause.
> - A real source and medium means a **naming problem**. Fix your UTM tags.
> - **(not set)** means a **session problem**. Fix your tag order, duplicate setups or backend events.
> - Never send GA4 events for the same property **both directly and through your server**.
> - Fixes work from today on. **Old data stays as it is.**

In this guide, you'll run a 2-minute check, then follow the fix for your result. We'll also answer *"Is some unassigned traffic normal?"* and *"Why did it start after server-side tracking?"*

So, why the wait? Let's begin.

## Which kind of GA4 unassigned traffic do you have?

1. **Open Reports → Acquisition → Traffic acquisition.**
2. **Click the plus sign** next to the first column and add **Session source / medium**.
3. **Search for "Unassigned".**
4. **Read the source / medium** next to it.

![Diagram with two rows. If the Unassigned row shows a source and medium such as klaviyo / campaign, no channel rule fits, and you fix the UTM tags. If it shows not set, the session start or its IDs are missing, and you fix the tags: one setup, the right order and a real session ID.](/assets/blog/ga4-unassigned-traffic-diagnosis.svg "Same label in the report, two different problems.")

| What you see | What it means | Go to |
|---|---|---|
| `klaviyo / campaign`, `partner / influencer` | GA4 has the source, but no rule fits | [Fix your UTM tags](#how-do-you-fix-unassigned-traffic-from-utm-tags) |
| `(not set)` | The session has no source | [Fix your sessions](#how-do-you-fix-not-set-sessions) |
| Only today and yesterday look bad | GA4 may still be processing | Wait two days, then look again |

## How do you fix unassigned traffic from UTM tags?

GA4 sorts visits with fixed rules, mostly by **medium**. You can't change those rules, so your links have to follow them.

Here are the ones stores need most, from Google's [channel definitions](https://support.google.com/analytics/answer/9756891):

| You want | Use this medium | Example |
|---|---|---|
| **Paid Social** | `cpc`, `ppc`, or anything starting with `paid` | `facebook / paid_social` |
| **Email** | `email` | `klaviyo / email` |
| **SMS** | `sms` | `klaviyo / sms` |
| **Affiliates** | `affiliate` | `partnername / affiliate` |
| **Organic Social** | `social` | `instagram / social` |
| **Referral** | `referral`, `app` or `link` | `partnername / referral` |

A few traps we see often:

- **`campaign`, `promo` or `newsletter` as the medium.** They sound right, but no rule knows them.
- **`facebook / ads`.** This one is sneaky. It doesn't go to Unassigned. It lands in **Organic Social**, because the source is a social site and the medium isn't a paid one. Your ads then look free.
- **Mixing styles.** Keep one shared sheet with your allowed names, so everyone tags the same way.

For Meta ads, set the parameters once in the ad's tracking section: `utm_source=facebook&utm_medium=paid_social&utm_campaign={{campaign.name}}`.

Analytics Mania explains the report side well:

@[youtube](xeh7SRGCR0o "Unassigned in Google Analytics 4 (Analytics Mania)" 2023-07-25)

## How do you fix (not set) sessions?

Now GA4 has a visit without a proper beginning. Google's [tagging guide](https://support.google.com/analytics/answer/14847402) names the usual causes.

### Cause 1: Events fire before the Google tag

The Google tag must run first. If a purchase or custom event fires before it, that event can't be tied to the session.

**Fix:** in your web GTM container, set the Google tag to fire on **Initialization - All Pages**. Your events should fire later.

### Cause 2: You run two GA4 setups at once

This is the big one after moving to server-side tracking.

Your new setup sends events through your server. But an old plugin, theme snippet or app still sends events for the same property straight to Google. If your server also manages its own visitor ID, one shopper turns into two people with two half sessions.

**Fix:** keep only one. Google's advice is clear: don't run a server-side and a separate browser setup for the same property on the same page.

To check, open your store in Chrome, then open Developer tools → Network and filter by `collect`. Every GA4 request should go to **your** tracking subdomain. Any that go to `google-analytics.com` come from the old setup.

### Cause 3: Backend events without the shopper's real session

Some purchases are sent by your store's backend, not the browser. They're useful, because they arrive even if the thank-you page never loads.

But GA4 can only connect them to a visit if they carry the shopper's real client ID and session ID. Google's [Measurement Protocol docs](https://developers.google.com/analytics/devguides/collection/protocol/ga4/sending-events) warn against making up a session ID on your server, because it starts a separate, server-only session with no source.

**Fix:** save the client ID and session ID when the shopper checks out, and send them with the order. Where that isn't possible, expect those few orders to show without a source.

### Cause 4: Your domain changes on the way

If shoppers move between two domains, such as a store and a separate checkout, the visit can restart halfway.

**Fix:** set up cross-domain measurement in your GA4 data stream settings. Never set client or session IDs by hand to work around it.

> **Recommended article:** [GA4 server-side tracking setup](/blog/ga4-server-side-tracking)

## How do you check your server-side setup?

Open Preview in your GTM **server** container, then visit your store. Look at the order of events on the left.

![GTM server preview. The left side lists collect requests with page_view, view_item, begin_checkout, add_shipping_info, add_payment_info, page_view and purchase. The right side shows the Event Data tab, claimed by the GA4 client, with private values covered.](/assets/blog/screens/server-preview-event-data.webp "A healthy visit on our own test store: page_view comes first, purchase comes last, and one GA4 client claims them all.")

Check three things:

1. **`page_view` comes first,** before any other event.
2. **The same `client_id`** shows on the first event and on the purchase.
3. **`page_location`** shows the page the shopper was really on.

The third one caught us once. Our events didn't send the page address clearly, so GA4 thought every visit happened on the homepage. If your landing page report shows only `/`, look there.

## Is some unassigned traffic normal?

Yes. A small share is part of life in GA4. Look for changes, not zero.

- **Small and steady:** leave it alone.
- **Jumped on one day:** something changed. Check what you launched that day.
- **Grows with every campaign:** it's your UTM names.
- **Appeared after a tracking change:** you likely have two setups running.

Traffic can also land in **Direct** when the source gets lost. So if Unassigned drops but Direct grows by the same amount, you moved the problem. You didn't fix it.

## How do you set this up with Tagioo?

Tagioo gives your store one GA4 path: browser to your own subdomain, then to Google.

![Tagioo Event Logs listing incoming PageView, ViewContent, AddToCart and BeginCheckout requests with time, status 200, GA4 client and request address.](/assets/home-panel-event-logs.webp "Event Logs show every request that reaches your server container, in order. Demo data.")

1. **Import the ready-made files.** The Google tag, page address and page title are already set up.
2. **Turn off old GA4 plugins and snippets,** so only one setup is left.
3. **Watch Event Logs** while you click through your store. You'll see each event arrive in order.

Want to see which tags are on your pages first? Run the free [Website Tracking Checker](/website-tracking-checker), then follow our [setup guide](/blog/tagioo-server-side-tracking-setup). The [Free plan](/pricing) is enough to start.

## Sources and further reading

- [Google: Tagging best practices to avoid unassigned and (not set)](https://support.google.com/analytics/answer/14847402)
- [Google: Default channel definitions](https://support.google.com/analytics/answer/9756891)
- [Google: Measurement Protocol, sending events](https://developers.google.com/analytics/devguides/collection/protocol/ga4/sending-events)

## Related questions

### Can I fix unassigned traffic in old reports?

No. New UTM names and tag fixes only change new visits. You can add a custom channel group to sort old traffic into better-named channels, as long as the source and medium were recorded.

### What is the difference between Unassigned and Direct?

Direct means GA4 found no source and treats the visit as someone typing your address. Unassigned means no channel rule matched the information GA4 has.

### Why did unassigned traffic start after server-side tracking?

Most often, an old browser setup still sends events for the same GA4 property. Remove it, so every event goes through your server.

### Does (not set) mean my tracking is broken?

Not always. A few rows are normal. A large or sudden share means sessions are starting without the right information.

### Do UTM tags matter for Google Ads?

With auto-tagging on, Google Ads adds its own click ID, so you don't need UTM tags for GA4 to recognize those visits.
