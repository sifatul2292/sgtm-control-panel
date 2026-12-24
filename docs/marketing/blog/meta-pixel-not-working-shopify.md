---
title: "Meta Pixel Not Working on Shopify? Find the Cause in 10 Minutes"
seoTitle: "Meta Pixel Not Working on Shopify? 8 Fixes"
description: "Meta Pixel not working on Shopify? Follow one test order through your store, find the step where it stops, and fix the most common causes one by one."
category: Troubleshooting
art: marks | + Test order = Shows the broken step | - Reinstall everything = Two pixels | - Wait and hope = Lost data
keyword: meta pixel not working shopify
published: 2027-01-15
updated: 2027-01-15
summary: "Before you reinstall everything, send one order through your store and watch where it gets lost."
related: meta-purchases-not-matching-shopify, shopify-facebook-data-sharing, meta-pixel-helper-errors
featured: false
---
# Meta Pixel Not Working on Shopify? Find the Cause in 10 Minutes

Yesterday, Meta showed 14 purchases. Today, zero. Shopify says you sold 12.

Your first thought: remove the pixel, add it again, maybe add it twice for good luck.

Please don't. Ten minutes of looking will save you a week of double purchases.

**Why is my Meta Pixel not working on Shopify?** If your Meta Pixel is not working on Shopify, the usual causes are a disconnected Facebook & Instagram app, the wrong Pixel ID, a cookie banner that never tells Shopify about the consent, or a paused app pixel. Place one test order with Meta's Test events open. The first missing step shows you where to look.

> **Key takeaways**
> - Test with **one order** before you change anything.
> - No events **at all**: connection, Pixel ID or consent.
> - Only the **purchase** is missing: look at the checkout and customer events.
> - Your **ad blocker** can fool you. Test in a clean browser.
> - Never fix it by adding a **second** pixel.

In this guide, you'll follow an order step by step. We'll also answer *"Why does Shopify say 'Connected' when Meta gets nothing?"*

So, why the wait? Let's begin.

## Meta Pixel not working on Shopify: which step fails?

1. Open **Meta Events Manager**, choose your Pixel's dataset, and open **Test events**.
2. Enter your store's address, and open it from there. Use a browser **without an ad blocker**.
3. Accept the cookies.
4. View a product. Add it to the cart. Start the checkout. Place an order.

![Four steps of a test order: page view, add to cart, checkout and purchase. If nothing arrives at all, check the connection, the Pixel ID and consent. If only the purchase is missing, check customer events and the thank-you page.](/assets/blog/meta-pixel-not-working-shopify-steps.svg "Stop at the first step that doesn't show up. That's your problem.")

| What you see | Go to |
|---|---|
| Nothing at all | Causes 1 to 4 |
| Page views, but no add to cart | Cause 5 |
| Everything except the purchase | Causes 6 and 7 |
| Everything works in the test | Cause 8 |

## Nothing arrives at all

### 1. The app lost its connection

The Facebook & Instagram app talks to Meta through somebody's login. That person changed a password, or left the company.

**Fix:** open **Sales channels → Facebook & Instagram**. Look for a message that asks you to reconnect, and follow it with an account that has access to the business and the Pixel.

### 2. You look at the wrong Pixel

Agencies come and go. Pixels stay. Your store may send events to Pixel A, while you stare at Pixel B.

**Fix:** in the app, open **Settings → Share data settings** and compare the Pixel ID with the one in Events Manager. Compare every digit.

### 3. The banner didn't pass on the consent

In regions with a cookie banner, Shopify's pixels wait for permission. Some banner apps close nicely, but forget to tell Shopify.

**Fix:** accept the cookies, open the browser console and type `Shopify.customerPrivacy.currentVisitorConsent()`. Marketing should say `yes`.

> **Recommended article:** [Shopify customer privacy and tracking consent](/blog/shopify-customer-privacy-consent)

### 4. Shopify paused the pixel

App pixels have a data sharing setting. With **Optimized**, which has been the default since January 2026, Shopify can pause a marketing pixel that hasn't sent any useful signals for a while.

**Fix:** open **Settings → Customer events → App pixels** and look at the Facebook & Instagram pixel. If it's offered, choose **Always on**.

## Some events arrive

### 5. Your theme skips a step

A quick-buy button, a cart drawer from an app, or a landing page builder may add products without telling Shopify's event system.

**Fix:** test the normal product page and the special button one after the other. If only the special one fails, ask that app's support about "customer events" or "web pixels".

### 6. Old tracking code died

If your purchase came from code in "Additional scripts" or on the old thank-you page, it no longer runs as it used to. Shopify made that box view-only and moved tracking to pixels.

**Fix:** use the app or a custom pixel for the purchase. Don't try to bring the old box back.

> **Recommended article:** [Shopify web pixels explained](/blog/shopify-web-pixels-checkout-tracking)

### 7. The order had no browser

Phone orders, draft orders that you marked as paid, subscription renewals and point of sale orders never open your thank-you page. The Pixel can't see them.

**Fix:** none needed. Leave them out when you compare Shopify with Meta.

## The test works, but the numbers are low

### 8. Nothing is broken

Real visitors use ad blockers, refuse cookies and close pages early. Your test did none of that.

Also, **Events Manager** and **Ads Manager** answer different questions. Events Manager shows all purchases that arrived. Ads Manager shows only those that Meta connects with an ad.

Server events help with the first kind of loss. Since November 2026, the Facebook & Instagram app sends them automatically for new connections. Older stores may still be on a setting without them.

> **Recommended article:** [Shopify Facebook data sharing: what changed](/blog/shopify-facebook-data-sharing)

## Why does Shopify say "Connected" when Meta gets nothing?

"Connected" means that the pixel is **switched on**. It doesn't mean that events arrive.

It's like a phone with a full battery and no signal. Always check the other end: **Test events** in Meta.

## What shouldn't you do?

- **Don't paste the Pixel into your theme** while the app is connected. Every page view and add to cart then counts twice.
- **Don't install a second pixel app** "to be safe".
- **Don't delete the Pixel.** You'd lose its history and your audiences.
- **Don't change your campaigns** on the same day. You won't know which change helped.

## How long until it works again?

Test events show a fixed Pixel within seconds. The normal Events Manager view can lag behind a little.

Ads Manager needs longer. Sales from the broken days won't come back on their own, because the Pixel never saw them.

Write down the dates. When someone asks in March why February looked so bad, you'll have the answer.

## How do you set this up with Tagioo?

Tagioo isn't a repair kit for a disconnected app. Fix that first, it's free.

It helps if you keep losing events because the browser is your only source. The [Tagioo app for Shopify](/shopify) sends the event to your own tracking domain, and your server passes it on to Meta.

1. Install the app and import the container files.
2. Disconnect the Pixel in the Facebook & Instagram app, so only one tool sends purchases.
3. Place a test order.
4. Look at the same order in **Event Logs** and in Meta's **Test events**.

Next time something stops, the log shows whether the event left your store. That's half of the search done. You can try it on the [Free plan](/pricing).

## Sources and further reading

- [Shopify Help Center: Meta pixel](https://help.shopify.com/en/manual/promoting-marketing/analyze-marketing/meta-pixel): connect or change the Pixel
- [Shopify Help Center: App pixels](https://help.shopify.com/en/manual/promoting-marketing/pixels/app-pixels): status, privacy and data sharing
- [Meta for Developers: Data Advisor](https://developers.facebook.com/docs/meta-pixel/support/pixel-helper): checking the Pixel in your browser

## Related questions

### How do I know if my Meta Pixel works on Shopify?

Open Test events in Events Manager and go through your store. Each step should appear within seconds.

### Why does the Pixel work on some pages only?

Landing page apps and custom storefronts may not load Shopify's pixels. Test those pages one by one.

### Can an ad blocker hide my own events?

Yes. It's the most common reason why owners think that the Pixel is broken.

### Do I need the Pixel code in my theme?

No. The Facebook & Instagram app adds it for you. Remove old code from the theme.

### Why do I see purchases twice?

Two tools send them, or the browser and server copies have different event IDs.

### Will I lose data if I switch to a new Pixel?

The new one starts from zero. Keep the old one whenever you can.
