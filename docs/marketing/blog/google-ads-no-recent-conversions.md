---
title: "Google Ads Shows No Recent Conversions? Fix It"
description: "Google Ads says no recent conversions or awaiting conversions? Learn what each status means, when it's harmless, and how to test your tag in ten minutes."
category: Troubleshooting
art: marks | + Awaiting = maybe just quiet | - Misconfigured = the tag is broken | + One test = you know for sure
keyword: no recent conversions
published: 2027-01-27
updated: 2027-01-27
summary: "Is your tag broken, or did nobody buy? Those need very different fixes. One test tells you which it is."
related: missing-gclid, enhanced-conversions-not-working, google-ads-duplicate-conversions
featured: false
---
# Google Ads Shows No Recent Conversions? Fix It

You check Google Ads on Monday morning. Next to your purchase conversion, there's a gray label: **No recent conversions**.

Your stomach drops. You had orders this weekend. Didn't you?

Before you delete the tag and start over, find out what the label really says. Sometimes everything works and Google just had nothing to count.

**What does "No recent conversions" mean in Google Ads?** No recent conversions means Google Ads hasn't recorded a conversion for that action in the last seven days. It doesn't prove that the tag is broken. Maybe nobody bought after clicking an ad. Newer accounts may show **Awaiting conversions** instead. If you did have sales from ads, test the tag with Tag Assistant.

> **Key takeaways**
> - The label is about the **last seven days**, not about your tag's health.
> - Google Ads only counts sales **after an ad click**. Orders from email or search don't count.
> - **Misconfigured** is the serious one. It means recording has stopped.
> - A test with **Tag Assistant** takes ten minutes and gives a clear answer.
> - After a successful test, the status can need about **30 minutes** to update.

In this guide, you'll read your status, test the tag and fix the usual causes. We'll also answer *"Why does my own test order not show up?"*

So, why the wait? Let's begin.

## What does each status mean?

Google is changing these labels, so you may see old or new ones. This table brings them together:

| New label | Older label | Meaning | Worry? |
|---|---|---|---|
| **Active** | Recording conversions | It works | No |
| **Awaiting conversions** | No recent conversions, Unverified | Nothing counted in the last 7 days | Test it |
| **Needs attention** | Needs attention | It records, but something needs fixing | Yes, soon |
| **Misconfigured** | Tag inactive, Inactive | Recording has stopped | **Yes, today** |
| **Removed** | Removed | Someone deleted the action | Check who |

You'll find [Google's current list here](https://support.google.com/google-ads/troubleshooter/13455130). Hover over the label in your account to see details.

## When is "no recent conversions" harmless?

- You created the action **less than 48 hours ago**.
- Your campaigns are **paused**, or the budget ran out.
- You get **few clicks**. With 30 clicks and a 2% conversion rate, zero sales in a week is quite likely.
- All your orders came from **email, search or social**, and not from Google Ads.

So ask first: did anyone buy after clicking a Google ad? Look at orders with a `gclid` in the landing page address. Shopify shows it in the order's conversion details. Some WooCommerce tools store it too.

No such orders? Your tag may be fine.

## How do you test it in ten minutes?

1. In Google Ads, open **Goals**, then **Conversions**, then **Summary**.
2. Hover over the status and click **Troubleshoot**. Tag Assistant opens.
3. Enter your store's address and connect.
4. Place a test order.
5. On the thank-you page, look for your conversion action.
6. Close Tag Assistant and wait about 30 minutes. Then reload the summary page.

![Decision path. If Tag Assistant shows the conversion with value and ID, the tag works and you need ad traffic or a click ID. If it shows the page but no conversion, fix the trigger or label. If it can't connect to the page, the tag isn't installed there.](/assets/blog/google-ads-no-recent-conversions-path.svg "Three possible results, three different fixes.")

## How do you fix the usual causes?

### The tag doesn't fire on the thank-you page

Your checkout changed, and the trigger still waits for the old address. Use a **purchase event** as the trigger, not a page address. Events survive a redesign.

### The label is wrong

Each conversion action has an ID and a label. If you made a new action and kept the old label in your tag, the sales go to the old one. Copy both again from **Tag setup**.

### The GCLID is missing

The tag fires, but Google can't connect the sale to a click. Check auto-tagging and your redirects.

> **Recommended article:** [Missing GCLID: why it disappears](/blog/missing-gclid)

### Consent blocks it

If a visitor says no, the tag stays quiet or sends less. That's right. But check that a **yes** really unlocks the tag. A broken banner can block everyone.

### You look at the wrong column

If the action is **secondary**, it shows under **All conversions**, not under Conversions.

> **Recommended article:** [Primary vs secondary conversions](/blog/google-ads-primary-vs-secondary-conversions)

### Someone deleted or replaced a tag

Look at the date of the last conversion. Then open Tag Manager, **Versions**, and see what was published around that day.

## Why doesn't your own test order show up?

Because you didn't click an ad. Google Ads counts a sale only if it belongs to an ad click.

Please don't click your own ads to test. You pay for it, and Google may treat it as invalid.

Trust Tag Assistant instead. It checks that the tag fires and sends the right data. That's what you need to know.

## How do you notice it earlier next time?

- Put one check in your calendar every Monday: orders in your store, conversions in Google Ads, purchases in GA4.
- Create an automated rule or alert in Google Ads for zero conversions in a day, if you normally have some.
- After **every** theme, checkout or plugin update, place one test order.

> **Recommended article:** [GA4 not tracking purchases](/blog/ga4-not-tracking-purchases)

## How do you set this up with Tagioo?

With Tagioo, the Google Ads conversion leaves from your server container. If the label says no recent conversions, check in this order:

1. **Purchase Inspector:** did the order arrive?
2. **Server preview:** did the Google Ads tag fire?
3. **Setup details:** do the conversion ID and label match your Google Ads action?

If the order arrived and the tag fired, look at the click ID. You can test all of this on the [Free plan](/pricing), with [WooCommerce](/woocommerce) or [Shopify](/shopify).

## Sources and further reading

- [Google Ads Help: Troubleshoot conversion tracking status](https://support.google.com/google-ads/troubleshooter/13455130): the current status labels
- [Google Ads Help: Use Tag Assistant for inactive conversions](https://support.google.com/google-ads/answer/10989978): the test, step by step

## Related questions

### How long does it take for a conversion to show in Google Ads?

Often a few hours, sometimes up to a day or more. Imported conversions from GA4 usually take longer.

### Is "Unverified" an error?

No. On a new action, it means Google hasn't seen the tag yet. It should change after a test or the first sale.

### Why does GA4 show purchases but Google Ads doesn't?

GA4 counts purchases from all sources. Google Ads only counts those after a Google ad. Also check that the GA4 event was imported.

### Should I delete the conversion action and make a new one?

Not as a first step. You lose its history, and bidding starts from zero. Fix the tag instead.

### Can a paused campaign still get conversions?

Yes. Someone can click today, and buy next week while the campaign is paused.
