---
title: "TikTok Pixel Not Working? Causes and Fixes for Stores"
description: "TikTok Pixel not working? Use Pixel Helper and Test Events to find the step that fails, then fix the code, cookies, event names, consent or double setup."
category: TikTok
art: marks | + Pixel Helper = Checks the browser | + Test Events = Checks TikTok | - Waiting = Fixes nothing
keyword: tiktok pixel not working
published: 2027-03-05
updated: 2027-03-05
summary: "TikTok got 40,000 views from your video and zero events from your store. One of them is lying."
related: tiktok-events-api, tiktok-events-api-errors, tiktok-pixel-vs-events-api
featured: false
---
# TikTok Pixel Not Working? Causes and Fixes for Stores

Your video took off. The comments are great. Your store is busy.

And TikTok Events Manager says: "No activity yet."

Either 40,000 people are imaginary, or your Pixel isn't talking. Let's find out which.

**Why is my TikTok Pixel not working?** If your TikTok Pixel is not working, it's usually missing from the page, connected with the wrong Pixel ID, blocked by consent or an ad blocker, or installed twice. Open your store with TikTok Pixel Helper, then place a test order with Test Events open. The first tool checks your browser, the second shows what TikTok received.

> **Key takeaways**
> - **Pixel Helper** checks the browser. **Test Events** checks TikTok's side.
> - New events can take **some minutes up to a day** to show in reports.
> - Turn on **first-party cookies** in the Pixel's settings.
> - Event names must be spelled **exactly** as TikTok expects them.
> - App **and** Tag Manager **and** theme code is two too many.

In this guide, you'll go through the checks in the right order. We'll also answer *"Why can't I find my Pixel when I create a campaign?"*

So, why the wait? Let's begin.

## TikTok Pixel not working: where do you start?

1. Install **TikTok Pixel Helper** in Chrome.
2. Turn off your ad blocker, and open your store.
3. Accept the cookies.
4. Click the extension. Is your Pixel ID there?
5. View a product, add it to the cart, and place a test order. Watch the events.

![Decision path. If Pixel Helper finds no Pixel, check the code, the ID, consent and the cache. If it finds the Pixel but Test Events stays empty, check the Pixel ID and the ad blocker. If both work, wait for the reports to update.](/assets/blog/tiktok-pixel-not-working-path.svg "Two tools, three answers.")

## Pixel Helper finds nothing

### 1. The code isn't on the page

TikTok says to place the code as early as possible, ideally inside the `<head>` of your page.

**Fix:** look at the page source for `analytics.tiktok.com`. On Shopify and WooCommerce, use the official app or plugin instead of pasting code.

### 2. Consent or a cache holds it back

A banner that never releases the Pixel, or a speed plugin that delays it, looks exactly like a missing Pixel.

**Fix:** accept the cookies, scroll, and look again. If it appears now, check those two settings.

### 3. Tag Manager isn't on this page

TikTok's help mentions this one: the Pixel is in your Tag Manager container, but the container isn't on your landing page.

**Fix:** check your landing pages one by one, especially those from a page builder.

## Pixel Helper shows an error

These come from [TikTok's list](https://ads.tiktok.com/help/article/tiktok-pixel-helper-2.0):

| Message | What to do |
|---|---|
| **Pixel code is not installed in header** | Move the code up into the `<head>` |
| **Pixel ID could not be found** | Copy the ID again from Events Manager |
| **First-party cookies not found** | Turn them on in the Pixel's settings |
| **Event name is not supported** | Use TikTok's spelling, such as `AddToCart` |
| **Email format is wrong** | Lowercase, no spaces |
| **Phone number format is wrong** | Use `+` and the country code: `+14155550123` |
| **Missing email or phone for the payment event** | Pass the customer's details with the purchase, if you may |

### The purchase event has two names

Older setups use `CompletePayment`. Newer ones use `Purchase`. Look at the name in your **Events Manager**, and use the same one in the browser and on your server.

If the browser says one name and the server says the other, TikTok can't merge the two copies.

## The browser is fine, but Events Manager is empty

- **Wrong account.** Compare the Pixel ID with the one in the ads account that you're looking at.
- **Ad blocker.** Pixel Helper may show the event, while a blocker stops the request.
- **Too early.** TikTok writes that the event count can need up to 10 minutes to update.
- **No real action.** For a purchase, place a real order. A click on the button isn't enough.
- **Server events rejected.** If you use the Events API, look at TikTok's answer.

> **Recommended article:** [TikTok Events API errors and what they mean](/blog/tiktok-events-api-errors)

## Everything is counted twice

You installed TikTok's Shopify app. Then an agency added the Pixel in Tag Manager. Both are right. Together they're wrong.

**Fix:** choose one browser source and remove the other. If you also send server events, use the same `event_id` in both copies.

TikTok's rule: copies with the same event name and the same event ID are merged or removed for up to 48 hours after the first one. Without the shared ID, both can count.

> **Recommended article:** [TikTok Pixel vs Events API](/blog/tiktok-pixel-vs-events-api)

## Why can't you find your Pixel when you create a campaign?

Three common reasons:

1. **You have no access.** The Pixel belongs to a business center, and your account wasn't added.
2. **No event yet.** TikTok wants to see at least one event of the kind that you want to optimize for.
3. **It's too fresh.** According to TikTok, a new event can need up to two hours before you can use it in a campaign.

So: trigger the event once, get a coffee, get a second coffee, try again.

## Your numbers are lower than your sales

If the test order works, your Pixel works. The rest is normal life:

- People watch on TikTok and buy later on another device.
- The in-app browser and the normal browser don't share cookies.
- Visitors refuse cookies.
- TikTok counts only sales within your attribution window.

> **Recommended article:** [Attribution windows compared](/blog/attribution-windows-meta-google-tiktok-ga4)

## How do you set this up with Tagioo?

With Tagioo, your store sends one event to your own tracking domain. Your server container sends it on to TikTok's Events API.

1. Enter your TikTok **Pixel code** and **access token** in the setup guide.
2. Import the web and server container files.
3. Turn off the Pixel in TikTok's own app, so there's one browser source.
4. Place a test order and look at **Test Events**.

**Important if you set up Tagioo before December 19, 2026:** our older TikTok template sent a field that TikTok refused, so server events were rejected. Download the container files again and import them. New setups aren't affected.

![TikTok Events Manager Test Events screen showing a purchase event that arrived from a server.](/assets/blog/screens/tiktok-test-events-purchase.webp "A test purchase in TikTok's Test Events.")

You can test your store on the [Free plan](/pricing).

## Sources and further reading

- [TikTok Business Help: Pixel Helper](https://ads.tiktok.com/help/article/tiktok-pixel-helper-2.0): error messages and fixes
- [TikTok Business Help: Troubleshoot Pixel visibility](https://ads.tiktok.com/help/article/how-to-troubleshoot-pixel-visibility-in-tiktok-ads-manager): when you can't find your Pixel
- [TikTok Business Help: Event deduplication](https://ads.tiktok.com/help/article/event-deduplication): event ID and time limits

## Related questions

### How long does the TikTok Pixel take to work?

Test Events reacts within seconds. The normal overview can take minutes, and reports up to a day.

### Do I need the Pixel if I use the Events API?

TikTok recommends both. The Pixel adds the click and browser information.

### Why does my TikTok Pixel work on desktop but not in the app?

The browser inside TikTok can behave differently and may show your banner again. Test with a real click from a phone.

### Can I have two TikTok Pixels?

Yes, but most stores need one. Two of them make reports harder to read.

### Is the Shopify TikTok app enough?

For many stores, yes. Look for something else if you want one setup for all platforms or more control over the data.

### What does "No activity" mean?

TikTok hasn't received an event for this Pixel. Start with Pixel Helper.
